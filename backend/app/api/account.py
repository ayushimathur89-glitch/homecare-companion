from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import delete, func, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app import __version__
from app.core.config import get_settings
from app.core.db import get_db
from app.core.security import get_current_user
from app.models import (
    AIActivityLog,
    Appliance,
    Home,
    MaintenanceSuggestion,
    Profile,
    Reminder,
    ServiceBrief,
    ServiceRecord,
)
from app.schemas import (
    AssetOut,
    DashboardOut,
    HomeOut,
    MetaOut,
    PrepBriefOut,
    ProfileOut,
    ProfileUpdate,
    ReminderOut,
    ServiceOut,
    SuggestionOut,
)
from app.services import demo
from app.services.catalog import CATEGORIES, HOME_TYPES, PROVIDER_TYPES, RECURRENCE_MONTHS, label_for
from app.services.dates import add_months
from app.services.notifications import EmailUnavailable, send_test_email

router = APIRouter()


@router.get("/health", tags=["meta"])
def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        raise HTTPException(status_code=503, detail="Database unavailable")
    return {"status": "ok", "database": "connected"}


@router.get("/meta", response_model=MetaOut, tags=["meta"])
def meta():
    s = get_settings()
    return {
        "version": __version__,
        "ai_enabled": s.ai_enabled,
        "ai_model": s.openai_model if s.ai_enabled else None,
        "email_enabled": s.email_enabled,
        "categories": [
            {k: c[k] for k in ("key", "label", "group", "interval_months", "interval_note")} for c in CATEGORIES
        ],
        "provider_types": PROVIDER_TYPES,
        "recurrences": RECURRENCE_MONTHS,
        "home_types": HOME_TYPES,
    }


@router.get("/me", response_model=ProfileOut, tags=["account"])
def me(user: Profile = Depends(get_current_user)):
    return user


@router.patch("/me", response_model=ProfileOut, tags=["account"])
def update_me(body: ProfileUpdate, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    data = body.model_dump(exclude_unset=True)
    if "display_name" in data and "full_name" not in data:
        data["full_name"] = data.pop("display_name")
    else:
        data.pop("display_name", None)
    for k, v in data.items():
        setattr(user, k, v)
    db.commit()
    return user


@router.post("/me/test-email", tags=["account"])
def test_email(user: Profile = Depends(get_current_user)):
    try:
        send_test_email(user)
    except EmailUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    return {"status": "sent"}


@router.get("/me/export", tags=["account"])
def export_data(db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    def rows(model, schema):
        return [
            schema.model_validate(r).model_dump(mode="json")
            for r in db.scalars(select(model).where(model.user_id == user.id))
        ]

    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "profile": ProfileOut.model_validate(user).model_dump(mode="json"),
        "homes": rows(Home, HomeOut),
        "appliances": rows(Appliance, AssetOut),
        "services": rows(ServiceRecord, ServiceOut),
        "reminders": rows(Reminder, ReminderOut),
        "suggestions": rows(MaintenanceSuggestion, SuggestionOut),
        "prep_briefs": rows(ServiceBrief, PrepBriefOut),
    }


@router.delete("/me/data", status_code=204, tags=["account"])
def delete_all_data(db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    for model in (
        Reminder,
        MaintenanceSuggestion,
        ServiceBrief,
        ServiceRecord,
        Appliance,
        Home,
        AIActivityLog,
    ):
        db.execute(delete(model).where(model.user_id == user.id))
    user.onboarded = False
    db.commit()
    return Response(status_code=204)


@router.post("/demo", status_code=201, tags=["demo"])
def load_demo(db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    if demo.has_demo(db, user):
        raise HTTPException(status_code=409, detail="Demo data is already loaded")
    demo.seed(db, user)
    return {"status": "loaded"}


@router.delete("/demo", status_code=204, tags=["demo"])
def clear_demo(db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    demo.clear(db, user)
    return Response(status_code=204)


@router.get("/dashboard", response_model=DashboardOut, tags=["dashboard"])
def dashboard(db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    today = date.today()
    uid = user.id

    def count(model, *where):
        return db.scalar(select(func.count()).select_from(model).where(model.user_id == uid, *where)) or 0

    pending = list(
        db.scalars(
            select(Reminder)
            .where(Reminder.user_id == uid, Reminder.status.in_(["upcoming", "postponed"]))
            .order_by(Reminder.due_date)
        )
    )
    overdue = [r for r in pending if r.due_date < today]
    upcoming = [r for r in pending if r.due_date >= today][:5]

    recent = db.scalars(
        select(ServiceRecord)
        .where(ServiceRecord.user_id == uid)
        .order_by(ServiceRecord.service_date.desc().nullslast(), ServiceRecord.created_at.desc())
        .limit(5)
    ).all()
    suggestions = db.scalars(
        select(MaintenanceSuggestion)
        .where(MaintenanceSuggestion.user_id == uid, MaintenanceSuggestion.status == "suggested")
        .order_by(MaintenanceSuggestion.created_at.desc())
        .limit(3)
    ).all()

    since = add_months(today, -12)
    year_services = db.scalars(
        select(ServiceRecord).where(
            ServiceRecord.user_id == uid,
            ServiceRecord.service_date.is_not(None),
            ServiceRecord.service_date >= since,
        )
    ).all()
    spend = sum((s.cost or Decimal(0) for s in year_services), Decimal(0))
    by_cat = defaultdict(lambda: {"count": 0, "spend": Decimal(0)})
    for s in year_services:
        by_cat[s.category]["count"] += 1
        by_cat[s.category]["spend"] += s.cost or Decimal(0)
    breakdown = sorted(
        [{"category": k, "label": label_for(k), "count": v["count"], "spend": float(v["spend"])} for k, v in by_cat.items()],
        key=lambda x: -x["count"],
    )

    return {
        "profile": user,
        "counts": {
            "homes": count(Home),
            "assets": count(Appliance),
            "services": count(ServiceRecord),
            "pending_reminders": len(pending),
            "due_30_days": len([r for r in pending if r.due_date <= today + timedelta(days=30)]),
            "briefs": count(ServiceBrief),
        },
        "spend_last_12_months": spend,
        "overdue": overdue,
        "upcoming": upcoming,
        "recent_services": recent,
        "suggestions": suggestions,
        "category_breakdown": breakdown,
        "has_demo_data": demo.has_demo(db, user),
    }
