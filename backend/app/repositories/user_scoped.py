"""User-scoped repository layer.

Every query, update and delete requires ``user_id`` (derived exclusively from
the validated Supabase auth token, never from request payloads).
"""

import uuid
from typing import Any, Generic, List, Optional, Type, TypeVar

from fastapi import HTTPException
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import (
    Appliance,
    Home,
    MaintenanceSuggestion,
    Reminder,
    ServiceBrief,
    ServiceRecord,
)

T = TypeVar("T")


class UserScopedRepository(Generic[T]):
    def __init__(self, model: Type[T], label: str) -> None:
        self.model = model
        self.label = label

    def list_for_user(
        self,
        db: Session,
        user_id: uuid.UUID,
        *where: Any,
        order_by: Any = None,
        limit: Optional[int] = None,
        offset: int = 0,
    ) -> List[T]:
        stmt = select(self.model).where(self.model.user_id == user_id, *where)  # type: ignore[attr-defined]
        if order_by is not None:
            stmt = stmt.order_by(order_by)
        if offset:
            stmt = stmt.offset(offset)
        if limit is not None:
            stmt = stmt.limit(limit)
        return list(db.scalars(stmt).all())

    def get_for_user(self, db: Session, user_id: uuid.UUID, obj_id: uuid.UUID) -> Optional[T]:
        return db.scalar(
            select(self.model).where(self.model.id == obj_id, self.model.user_id == user_id)  # type: ignore[attr-defined]
        )

    def get_or_404(self, db: Session, user_id: uuid.UUID, obj_id: uuid.UUID) -> T:
        obj = self.get_for_user(db, user_id, obj_id)
        if obj is None:
            raise HTTPException(status_code=404, detail=f"{self.label} not found")
        return obj

    def create_for_user(self, db: Session, user_id: uuid.UUID, **fields: Any) -> T:
        fields.pop("user_id", None)  # never allow caller to override user_id
        obj = self.model(user_id=user_id, **fields)
        db.add(obj)
        db.flush()
        return obj

    def update_for_user(self, db: Session, user_id: uuid.UUID, obj_id: uuid.UUID, **fields: Any) -> T:
        obj = self.get_or_404(db, user_id, obj_id)
        fields.pop("user_id", None)
        fields.pop("id", None)
        for k, v in fields.items():
            setattr(obj, k, v)
        db.flush()
        return obj

    def delete_for_user(self, db: Session, user_id: uuid.UUID, obj_id: uuid.UUID) -> None:
        obj = self.get_or_404(db, user_id, obj_id)
        db.delete(obj)
        db.flush()

    def delete_all_for_user(self, db: Session, user_id: uuid.UUID) -> int:
        res = db.execute(delete(self.model).where(self.model.user_id == user_id))  # type: ignore[attr-defined]
        return res.rowcount or 0


home_repo = UserScopedRepository(Home, "Home")
appliance_repo = UserScopedRepository(Appliance, "Appliance")
service_repo = UserScopedRepository(ServiceRecord, "Service")
suggestion_repo = UserScopedRepository(MaintenanceSuggestion, "Suggestion")
reminder_repo = UserScopedRepository(Reminder, "Reminder")
brief_repo = UserScopedRepository(ServiceBrief, "Brief")
