import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.api.deps import check_home
from app.core.db import get_db
from app.core.security import get_current_user
from app.models import Appliance, Home, Profile
from app.repositories import appliance_repo, home_repo
from app.schemas import AssetCreate, AssetOut, AssetUpdate, HomeCreate, HomeOut, HomeUpdate

router = APIRouter(tags=["homes"])


@router.get("/homes", response_model=List[HomeOut])
def list_homes(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    return home_repo.list_for_user(db, user.id, order_by=Home.created_at, limit=limit, offset=offset)


@router.post("/homes", response_model=HomeOut, status_code=201)
def create_home(body: HomeCreate, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    home = home_repo.create_for_user(db, user.id, **body.model_dump())
    db.commit()
    return home


@router.put("/homes/{home_id}", response_model=HomeOut)
def update_home(home_id: uuid.UUID, body: HomeUpdate, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    home = home_repo.update_for_user(db, user.id, home_id, **body.model_dump())
    db.commit()
    return home


@router.delete("/homes/{home_id}", status_code=204)
def delete_home(home_id: uuid.UUID, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    home_repo.delete_for_user(db, user.id, home_id)
    db.commit()
    return Response(status_code=204)


def _appliance_fields(body: AssetCreate) -> dict:
    return {
        "home_id": body.home_id,
        "appliance_type": body.appliance_type,
        "name": body.name,
        "brand": body.brand,
        "model": body.model,
        "installation_date": body.installation_date,
        "warranty_until": body.warranty_until,
        "notes": body.notes,
    }


@router.get("/assets", response_model=List[AssetOut])
def list_assets(
    home_id: Optional[uuid.UUID] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    user: Profile = Depends(get_current_user),
):
    where = (Appliance.home_id == home_id,) if home_id else ()
    return appliance_repo.list_for_user(db, user.id, *where, order_by=Appliance.created_at, limit=limit, offset=offset)


@router.post("/assets", response_model=AssetOut, status_code=201)
def create_asset(body: AssetCreate, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    check_home(db, body.home_id, user)
    asset = appliance_repo.create_for_user(db, user.id, **_appliance_fields(body))
    db.commit()
    return asset


@router.put("/assets/{asset_id}", response_model=AssetOut)
def update_asset(asset_id: uuid.UUID, body: AssetUpdate, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    check_home(db, body.home_id, user)
    asset = appliance_repo.update_for_user(db, user.id, asset_id, **_appliance_fields(body))
    db.commit()
    return asset


@router.delete("/assets/{asset_id}", status_code=204)
def delete_asset(asset_id: uuid.UUID, db: Session = Depends(get_db), user: Profile = Depends(get_current_user)):
    appliance_repo.delete_for_user(db, user.id, asset_id)
    db.commit()
    return Response(status_code=204)
