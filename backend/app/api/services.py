import uuid
from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import extract, or_, select
from sqlalchemy.orm import Session

from app.api.deps import check_asset, check_home
from app.core.db import get_db
from app.core.security import get_current_user
from app.models import Profile, ServiceRecord
from app.repositories import reminder_repo, service_repo
from app.schemas import ServiceCreate, ServiceCreateResult, ServiceOut, ServiceUpdate
from app.services.catalog import CATEGORY_MAP, label_for, recurrence_for_interval
from app.services.dates import add_months

router = APIRouter(tags=["services"])


def _service_fields(body: ServiceCreate) -> dict:
    return {
        "home_id": body.home_id,
        "appliance_id": body.appliance_id,
        "category": body.category,
        "title": body.title,
        "service_date": body.service_date,
        "approximate_date_text": body.approximate_date_text,
        "description": body.description,
        "work_completed": body.work_completed,
        "provider_type": body.provider_type,
        "provider_name": body.provider_name,
        "provider_notes": body.provider_notes,
        "warranty_information": body.warranty_information,
        "warranty_until": body.warranty_until,
        "cost": body.cost,
        "currency": body.currency,
        "rating": body.rating,
        "source_type": body.source_type,
    }


@router.get("/services", response_model=List[ServiceOut])
def list_services(
    home_id: Optional[uuid.UUID] = None,
    category: Optional[str] = None,
    provider_type: Optional[str] = None,
    year: Optional[int] = Query(None, ge=1900, le=2100),
    q: Optional[str] = Query(None, max_length=100),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    stmt = select(ServiceRecord).where(ServiceRecord.user_id == user.id)
    if home_id:
        stmt = stmt.where(ServiceRecord.home_id == home_id)
    if category:
        stmt = stmt.where(ServiceRecord.category == category)
    if provider_type:
        stmt = stmt.where(ServiceRecord.provider_type == provider_type)
    if year:
        stmt = stmt.where(extract("year", ServiceRecord.service_date) == year)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                ServiceRecord.title.ilike(like),
                ServiceRecord.description.ilike(like),
                ServiceRecord.provider_notes.ilike(like),
                ServiceRecord.provider_name.ilike(like),
            )
        )
    return db.scalars(
        stmt.order_by(ServiceRecord.service_date.desc().nullslast(), ServiceRecord.created_at.desc())
        .offset(offset)
        .limit(limit)
    ).all()


@router.post("/services", response_model=ServiceCreateResult, status_code=201)
def create_service(body: ServiceCreate, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    check_home(db, body.home_id, user)
    check_asset(db, body.appliance_id, user, body.home_id)
    record = service_repo.create_for_user(db, user.id, **_service_fields(body))

    reminder = None
    if body.create_reminder:
        interval = CATEGORY_MAP[body.category]["interval_months"]
        base_date = body.service_date or date.today()
        due = body.reminder_due_date or add_months(base_date, interval or 12)
        reminder = reminder_repo.create_for_user(
            db,
            user.id,
            home_id=body.home_id,
            service_record_id=record.id,
            category=body.category,
            title=f"Next {label_for(body.category).lower()}",
            due_date=due,
            recurrence=recurrence_for_interval(interval),
            status="upcoming",
            source="service",
        )
    db.commit()
    return {"service": record, "reminder": reminder}


@router.get("/services/{service_id}", response_model=ServiceOut)
def get_service(service_id: uuid.UUID, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    return service_repo.get_or_404(db, user.id, service_id)


@router.put("/services/{service_id}", response_model=ServiceOut)
def update_service(service_id: uuid.UUID, body: ServiceUpdate, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    check_home(db, body.home_id, user)
    check_asset(db, body.appliance_id, user, body.home_id)
    record = service_repo.update_for_user(db, user.id, service_id, **_service_fields(body))
    db.commit()
    return record


@router.delete("/services/{service_id}", status_code=204)
def delete_service(service_id: uuid.UUID, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    service_repo.delete_for_user(db, user.id, service_id)
    db.commit()
    return Response(status_code=204)
