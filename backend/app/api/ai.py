import uuid
from datetime import date, timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.api.deps import check_asset, check_home
from app.core.config import get_settings
from app.core.db import get_db
from app.core.security import get_current_user
from app.models import MaintenanceSuggestion, Profile, ServiceBrief
from app.repositories import brief_repo, reminder_repo, suggestion_repo
from app.schemas import (
    AcceptSuggestionIn,
    GenerateResult,
    NeedInterpretationIn,
    NeedInterpretationOut,
    ParsedService,
    ParseServiceIn,
    PrepBriefCreate,
    PrepBriefDraftOut,
    PrepBriefOut,
    PrepBriefSave,
    PrepBriefUpdate,
    ReminderOut,
    SuggestionOut,
)
from app.services import ai_client, insights, prep
from app.services.catalog import CATEGORY_MAP, RECURRENCE_MONTHS, recurrence_for_interval

router = APIRouter(tags=["ai"])

SUGGESTION_STATUS_ALIAS = {"new": "suggested"}


# ----------------------------------------------------------- suggestions
@router.get("/suggestions", response_model=List[SuggestionOut])
def list_suggestions(
    status: Optional[str] = "suggested",
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    where = []
    if status:
        norm = SUGGESTION_STATUS_ALIAS.get(status, status)
        where.append(MaintenanceSuggestion.status == norm)
    return suggestion_repo.list_for_user(
        db, user.id, *where, order_by=MaintenanceSuggestion.created_at.desc(), limit=limit, offset=offset
    )


@router.post("/suggestions/generate", response_model=GenerateResult)
def generate_suggestions(db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    items, source, notice = insights.generate(db, user)
    db.execute(
        delete(MaintenanceSuggestion).where(
            MaintenanceSuggestion.user_id == user.id,
            MaintenanceSuggestion.status == "suggested",
        )
    )
    model = get_settings().openai_model if source == "ai" else None
    rows = [
        suggestion_repo.create_for_user(db, user.id, source=source, model=model, status="suggested", **item)
        for item in items
    ]
    db.commit()
    return {"suggestions": rows, "source": source, "notice": notice}


@router.post("/suggestions/{suggestion_id}/accept", response_model=ReminderOut)
def accept_suggestion(
    suggestion_id: uuid.UUID,
    body: AcceptSuggestionIn,
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    s = suggestion_repo.get_or_404(db, user.id, suggestion_id)
    if s.status != "suggested":
        raise HTTPException(status_code=409, detail="Suggestion already handled")
    recurrence = body.recurrence or recurrence_for_interval(CATEGORY_MAP[s.category]["interval_months"])
    if recurrence not in RECURRENCE_MONTHS:
        raise HTTPException(status_code=422, detail="Unknown recurrence")
    r = reminder_repo.create_for_user(
        db,
        user.id,
        home_id=s.home_id,
        suggestion_id=s.id,
        category=s.category,
        title=(body.title.strip() if body.title else s.title),
        description=(body.description.strip() if body.description is not None else s.reason),
        due_date=body.due_date or s.suggested_date or (date.today() + timedelta(days=14)),
        recurrence=recurrence,
        status="upcoming",
        source="suggestion",
    )
    s.status = "accepted"
    db.commit()
    return r


@router.post("/suggestions/{suggestion_id}/dismiss", response_model=SuggestionOut)
def dismiss_suggestion(suggestion_id: uuid.UUID, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    s = suggestion_repo.get_or_404(db, user.id, suggestion_id)
    s.status = "dismissed"
    db.commit()
    return s


@router.delete("/suggestions/{suggestion_id}", status_code=204)
def delete_suggestion(suggestion_id: uuid.UUID, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    suggestion_repo.delete_for_user(db, user.id, suggestion_id)
    db.commit()
    return Response(status_code=204)


# ----------------------------------------------------------- service briefs
@router.get("/prep-briefs", response_model=List[PrepBriefOut])
def list_briefs(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    return brief_repo.list_for_user(
        db, user.id, order_by=ServiceBrief.created_at.desc(), limit=limit, offset=offset
    )


@router.post("/prep-briefs/generate", response_model=PrepBriefDraftOut)
def generate_brief_draft(body: PrepBriefCreate, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    """Generates a structured provider-neutral brief draft without saving it yet."""
    home = check_home(db, body.home_id, user)
    asset = check_asset(db, body.asset_id, user, body.home_id)
    brief, source, model, notice = prep.build_brief(
        db, user, body.problem_description, body.category, home, asset, include_history=body.include_history
    )
    prev_list = brief.get("history", {}).get("previous_services", [])
    prev_text = "; ".join(f"{p['title']} ({p['date']}, {p['provider']})" for p in prev_list) or None
    return {
        "home_id": home.id if home else None,
        "asset_id": asset.id if asset else None,
        "category": brief["category"],
        "title": brief["title"],
        "requirement": body.problem_description.strip(),
        "previous_work": prev_text,
        "questions_to_ask": brief.get("questions_to_ask", []),
        "information_to_confirm": brief.get("info_to_share", []),
        "urgency": brief["urgency"],
        "summary": brief["summary"],
        "content": {
            k: brief[k]
            for k in (
                "checklist",
                "questions_to_ask",
                "info_to_share",
                "important_considerations",
                "safety_notes",
                "diy_checks",
                "history",
            )
            if k in brief
        },
        "source": source,
        "model": model,
        "notice": notice,
    }


@router.post("/prep-briefs/save", response_model=PrepBriefOut, status_code=201)
def save_brief(body: PrepBriefSave, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    home = check_home(db, body.home_id, user)
    asset = check_asset(db, body.asset_id, user, body.home_id)
    content = dict(body.content)
    content["questions_to_ask"] = body.questions_to_ask
    content["info_to_share"] = body.information_to_confirm
    row = brief_repo.create_for_user(
        db,
        user.id,
        home_id=home.id if home else None,
        appliance_id=asset.id if asset else None,
        category=body.category,
        title=body.title,
        requirement=body.requirement,
        previous_work=body.previous_work,
        questions_to_ask=body.questions_to_ask,
        information_to_confirm=body.information_to_confirm,
        urgency=body.urgency,
        summary=body.summary,
        content=content,
        source=body.source,
        model=body.model,
    )
    db.commit()
    return row


@router.post("/prep-briefs", response_model=PrepBriefOut, status_code=201)
def create_brief(body: PrepBriefCreate, response: Response, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    home = check_home(db, body.home_id, user)
    asset = check_asset(db, body.asset_id, user, body.home_id)
    brief, source, model, notice = prep.build_brief(
        db, user, body.problem_description, body.category, home, asset, include_history=body.include_history
    )
    prev_list = brief.get("history", {}).get("previous_services", [])
    prev_text = "; ".join(f"{p['title']} ({p['date']}, {p['provider']})" for p in prev_list) or None
    row = brief_repo.create_for_user(
        db,
        user.id,
        home_id=home.id if home else None,
        appliance_id=asset.id if asset else None,
        category=brief["category"],
        title=brief["title"],
        requirement=body.problem_description.strip(),
        previous_work=prev_text,
        questions_to_ask=brief.get("questions_to_ask", []),
        information_to_confirm=brief.get("info_to_share", []),
        urgency=brief["urgency"],
        summary=brief["summary"],
        content={
            k: brief[k]
            for k in (
                "checklist",
                "questions_to_ask",
                "info_to_share",
                "important_considerations",
                "safety_notes",
                "diy_checks",
                "history",
            )
            if k in brief
        },
        source=source,
        model=model,
    )
    db.commit()
    if notice:
        response.headers["X-HomeCare-Notice"] = notice
    return row


@router.get("/prep-briefs/{brief_id}", response_model=PrepBriefOut)
def get_brief(brief_id: uuid.UUID, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    return brief_repo.get_or_404(db, user.id, brief_id)


@router.put("/prep-briefs/{brief_id}", response_model=PrepBriefOut)
def update_brief(brief_id: uuid.UUID, body: PrepBriefUpdate, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    existing = brief_repo.get_or_404(db, user.id, brief_id)
    content = dict(existing.content or {})
    content["questions_to_ask"] = body.questions_to_ask
    content["info_to_share"] = body.information_to_confirm
    row = brief_repo.update_for_user(
        db,
        user.id,
        brief_id,
        title=body.title,
        summary=body.summary,
        questions_to_ask=body.questions_to_ask,
        information_to_confirm=body.information_to_confirm,
        content=content,
    )
    db.commit()
    return row


@router.delete("/prep-briefs/{brief_id}", status_code=204)
def delete_brief(brief_id: uuid.UUID, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    brief_repo.delete_for_user(db, user.id, brief_id)
    db.commit()
    return Response(status_code=204)


# ----------------------------------------------------------- quick capture
@router.post("/assistant/parse-service", response_model=ParsedService)
def parse_service(body: ParseServiceIn, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    try:
        return prep.parse_service_text(db, user, body.text)
    except ai_client.AIRateLimited as exc:
        raise HTTPException(status_code=429, detail=str(exc))
    except ai_client.AIUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc))


@router.post("/assistant/interpret-need", response_model=NeedInterpretationOut)
def interpret_need(body: NeedInterpretationIn, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    return prep.interpret_need(db, user, body.requirement)
