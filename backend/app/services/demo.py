"""Clearly labelled demo data. Every row is flagged ``is_demo`` and named 'Demo'."""

from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import Appliance, Home, Profile, Reminder, ServiceRecord
from app.services.dates import add_months

DEMO_NOTE = "Demo data — illustrative only, not a real service."


def has_demo(db: Session, user: Profile) -> bool:
    return db.scalar(select(Home.id).where(Home.user_id == user.id, Home.is_demo.is_(True)).limit(1)) is not None


def seed(db: Session, user: Profile) -> None:
    t = date.today()
    home = Home(
        user_id=user.id,
        name="Demo · Sample 2BHK apartment",
        home_type="apartment",
        city="Bengaluru",
        bedrooms=2,
        bathrooms=2,
        year_built=2016,
        notes=DEMO_NOTE,
        is_demo=True,
    )
    db.add(home)
    db.flush()

    ac = Appliance(
        user_id=user.id,
        home_id=home.id,
        appliance_type="ac_service",
        name="Living room split AC",
        brand="Sample Brand",
        model="1.5 ton inverter",
        installation_date=add_months(t, -40),
        notes=DEMO_NOTE,
        is_demo=True,
    )
    ro = Appliance(
        user_id=user.id,
        home_id=home.id,
        appliance_type="water_purifier",
        name="Kitchen RO purifier",
        brand="Sample Brand",
        installation_date=add_months(t, -26),
        notes=DEMO_NOTE,
        is_demo=True,
    )
    wm = Appliance(
        user_id=user.id,
        home_id=home.id,
        appliance_type="appliance_repair",
        name="Front-load washing machine",
        brand="Sample Brand",
        installation_date=add_months(t, -18),
        warranty_until=add_months(t, 6),
        notes=DEMO_NOTE,
        is_demo=True,
    )
    db.add_all([ac, ro, wm])
    db.flush()

    def svc(months_ago, category, title, provider_type, cost, rating, appliance=None, warranty_days=None, notes=""):
        d = add_months(t, -months_ago)
        full_notes = f"{DEMO_NOTE} {notes}".strip()
        return ServiceRecord(
            user_id=user.id,
            home_id=home.id,
            appliance_id=appliance.id if appliance else None,
            category=category,
            title=f"[Demo] {title}",
            service_date=d,
            description=full_notes,
            work_completed=title,
            provider_type=provider_type,
            provider_name="Demo provider",
            provider_notes=full_notes,
            cost=Decimal(cost),
            rating=rating,
            warranty_until=(d + timedelta(days=warranty_days)) if warranty_days else None,
            source_type="manual",
            is_demo=True,
        )

    services = [
        svc(7, "ac_service", "AC jet service", "urban_company", "599", 5, ac, 30, "Technician advised gas check next visit."),
        svc(5, "water_purifier", "RO filter replacement", "brand_service", "1450", 4, ro, 90, "Sediment and carbon filters replaced."),
        svc(4, "pest_control", "General pest control", "local_provider", "1200", 3, None, 60, "Cockroach gel treatment in kitchen."),
        svc(11, "home_cleaning", "Full home deep cleaning", "urban_company", "3999", 5),
        svc(2, "plumbing", "Kitchen sink leak fixed", "local_provider", "350", 4, None, None, "Replaced waste coupling."),
        svc(1, "bathroom_cleaning", "Bathroom deep cleaning (2)", "urban_company", "999", 4),
    ]
    db.add_all(services)
    db.flush()

    db.add_all([
        Reminder(
            user_id=user.id,
            home_id=home.id,
            service_record_id=services[0].id,
            category="ac_service",
            title="[Demo] AC service",
            due_date=add_months(services[0].service_date, 6),
            recurrence="half_yearly",
            status="upcoming",
            description=DEMO_NOTE,
            is_demo=True,
        ),
        Reminder(
            user_id=user.id,
            home_id=home.id,
            service_record_id=services[1].id,
            category="water_purifier",
            title="[Demo] RO filter check",
            due_date=add_months(services[1].service_date, 6),
            recurrence="half_yearly",
            status="upcoming",
            description=DEMO_NOTE,
            is_demo=True,
        ),
        Reminder(
            user_id=user.id,
            home_id=home.id,
            service_record_id=services[5].id,
            category="bathroom_cleaning",
            title="[Demo] Bathroom deep cleaning",
            due_date=add_months(services[5].service_date, 3),
            recurrence="quarterly",
            status="upcoming",
            description=DEMO_NOTE,
            is_demo=True,
        ),
    ])
    db.commit()


def clear(db: Session, user: Profile) -> None:
    for model in (Reminder, ServiceRecord, Appliance, Home):
        db.execute(delete(model).where(model.user_id == user.id, model.is_demo.is_(True)))
    db.commit()
