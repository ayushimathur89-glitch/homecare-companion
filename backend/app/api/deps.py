"""Owner-scoping helpers backed by the user-scoped repository layer."""

import uuid
from typing import Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models import Appliance, Home, Profile
from app.repositories import appliance_repo, home_repo


def check_home(db: Session, home_id: Optional[uuid.UUID], user: Profile) -> Optional[Home]:
    return home_repo.get_or_404(db, user.id, home_id) if home_id else None


def check_asset(
    db: Session, asset_id: Optional[uuid.UUID], user: Profile, home_id: Optional[uuid.UUID] = None
) -> Optional[Appliance]:
    if not asset_id:
        return None
    appliance = appliance_repo.get_or_404(db, user.id, asset_id)
    if home_id and appliance.home_id and appliance.home_id != home_id:
        raise HTTPException(status_code=422, detail="Appliance does not belong to the selected home")
    return appliance
