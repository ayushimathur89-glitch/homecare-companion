import uuid
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session

from app.api.deps import check_home
from app.core.db import get_db
from app.core.security import get_current_user
from app.models import Profile, Reminder
from app.repositories import reminder_repo
from app.schemas import CompleteResult, ReminderCreate, ReminderOut, ReminderStatus, ReminderUpdate, SnoozeIn
from app.services.catalog import RECURRENCE_MONTHS
from app.services.dates import add_months

router = APIRouter(tags=["reminders"])

STATUS_ALIASES = {"pending": "upcoming", "done": "completed"}


def _is_active(r: Reminder) -> bool:
    return r.status in ("upcoming", "postponed")


def _active_or_409(r: Reminder) -> None:
    if not _is_active(r):
        raise HTTPException(status_code=409, detail="This reminder is no longer active")


@router.get("/reminders", response_model=List[ReminderOut])
def list_reminders(
    status: Optional[ReminderStatus] = None,
    home_id: Optional[uuid.UUID] = None,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    where = []
    if status:
        norm = STATUS_ALIASES.get(status, status)
        if norm == "upcoming":
            where.append(Reminder.status.in_(["upcoming", "postponed"]))
        else:
            where.append(Reminder.status == norm)
    if home_id:
        where.append(Reminder.home_id == home_id)
    return reminder_repo.list_for_user(db, user.id, *where, order_by=Reminder.due_date, limit=limit, offset=offset)


@router.post("/reminders", response_model=ReminderOut, status_code=201)
def create_reminder(body: ReminderCreate, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    check_home(db, body.home_id, user)
    r = reminder_repo.create_for_user(
        db,
        user.id,
        home_id=body.home_id,
        category=body.category,
        title=body.title,
        description=body.description,
        due_date=body.due_date,
        recurrence=body.recurrence,
        status="upcoming",
        source="user",
    )
    db.commit()
    return r


@router.put("/reminders/{reminder_id}", response_model=ReminderOut)
def update_reminder(reminder_id: uuid.UUID, body: ReminderUpdate, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    check_home(db, body.home_id, user)
    r = reminder_repo.update_for_user(
        db,
        user.id,
        reminder_id,
        home_id=body.home_id,
        category=body.category,
        title=body.title,
        description=body.description,
        due_date=body.due_date,
        recurrence=body.recurrence,
    )
    db.commit()
    return r


@router.post("/reminders/{reminder_id}/complete", response_model=CompleteResult)
def complete_reminder(reminder_id: uuid.UUID, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    r = reminder_repo.get_or_404(db, user.id, reminder_id)
    _active_or_409(r)
    r.status = "completed"
    r.completed_at = datetime.now(timezone.utc)
    nxt = None
    months = RECURRENCE_MONTHS.get(r.recurrence, 0)
    if months:
        base = max(r.due_date, r.completed_at.date())
        nxt = reminder_repo.create_for_user(
            db,
            user.id,
            home_id=r.home_id,
            category=r.category,
            title=r.title,
            description=r.description,
            due_date=add_months(base, months),
            recurrence=r.recurrence,
            status="upcoming",
            source=r.source,
            is_demo=r.is_demo,
        )
    db.commit()
    return {"completed": r, "next": nxt}


@router.post("/reminders/{reminder_id}/snooze", response_model=ReminderOut)
def snooze_reminder(reminder_id: uuid.UUID, body: SnoozeIn, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    r = reminder_repo.get_or_404(db, user.id, reminder_id)
    _active_or_409(r)
    today = datetime.now(timezone.utc).date()
    r.due_date = max(r.due_date, today) + timedelta(days=body.days)
    r.status = "postponed"
    db.commit()
    return r


@router.post("/reminders/{reminder_id}/dismiss", response_model=ReminderOut)
def dismiss_reminder(reminder_id: uuid.UUID, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    r = reminder_repo.get_or_404(db, user.id, reminder_id)
    _active_or_409(r)
    r.status = "dismissed"
    db.commit()
    return r


@router.post("/reminders/{reminder_id}/reopen", response_model=ReminderOut)
def reopen_reminder(reminder_id: uuid.UUID, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    r = reminder_repo.get_or_404(db, user.id, reminder_id)
    r.status = "upcoming"
    r.completed_at = None
    db.commit()
    return r


@router.delete("/reminders/{reminder_id}", status_code=204)
def delete_reminder(reminder_id: uuid.UUID, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    reminder_repo.delete_for_user(db, user.id, reminder_id)
    db.commit()
    return Response(status_code=204)
