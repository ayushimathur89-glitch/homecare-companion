"""Maintenance suggestions: transparent rule engine + optional AI enrichment.

Distinguishes three evidence types:
1. ``user_records`` — grounded in logged services or appliances
2. ``general_guidance`` — widely accepted seasonal/household guidance
3. ``requires_confirmation`` — items where key history is missing and user confirmation is needed
Generates at most 5 suggestions at a time.
"""

import json
import uuid
from datetime import date, timedelta
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import Appliance, Home, Profile, Reminder, ServiceRecord
from app.services import ai_client
from app.services.catalog import CATEGORY_KEYS, CATEGORY_MAP, PROVIDER_TYPES, label_for
from app.services.dates import add_months, fmt

PRIORITY_ORDER = {"high": 0, "medium": 1, "low": 2}
VALID_BASIS = {"user_records", "general_guidance", "requires_confirmation"}

SEASONAL: List[Tuple[List[int], str, str, str, int]] = [
    ([2, 3, 4], "ac_service", "Pre-summer AC check",
     "Servicing ACs before peak summer is a common way to avoid breakdowns when demand for technicians is highest.", 4),
    ([5, 6], "water_tank_cleaning", "Pre-monsoon water tank cleaning",
     "Tanks are often cleaned before the monsoon, when water contamination risk rises.", 5),
    ([5, 6, 7], "pest_control", "Monsoon pest protection",
     "Humidity during the monsoon tends to increase pest activity; many households schedule a treatment around this time.", 3),
    ([9, 10], "painting", "Post-monsoon seepage check",
     "After the monsoon is a good time to check walls and ceilings for damp patches before they spread.", 12),
    ([9, 10, 11], "home_cleaning", "Festive-season deep clean",
     "Many households plan a deep clean ahead of the festive season.", 5),
    ([11, 12, 1], "geyser", "Winter geyser & water heater check",
     "Water heaters see heavy use in winter; a yearly descaling and thermostat check by a qualified technician catches faults early.", 10),
]


def _context(db: Session, user: Profile):
    homes = list(db.scalars(select(Home).where(Home.user_id == user.id)))
    appliances = list(db.scalars(select(Appliance).where(Appliance.user_id == user.id)))
    services = list(
        db.scalars(
            select(ServiceRecord)
            .where(ServiceRecord.user_id == user.id)
            .order_by(ServiceRecord.service_date.desc().nullslast(), ServiceRecord.created_at.desc())
        )
    )
    reminders = list(
        db.scalars(
            select(Reminder).where(Reminder.user_id == user.id, Reminder.status.in_(["upcoming", "postponed"]))
        )
    )
    return homes, appliances, services, reminders


def _key(home_id: Optional[uuid.UUID], category: str) -> Tuple[Optional[str], str]:
    return (str(home_id) if home_id else None, category)


def rule_suggestions(db: Session, user: Profile, today: Optional[date] = None) -> List[Dict[str, Any]]:
    today = today or date.today()
    homes, appliances, services, reminders = _context(db, user)
    home_names = {str(h.id): h.name for h in homes}

    pending = {_key(r.home_id, r.category) for r in reminders}
    pending_cats = {r.category for r in reminders}
    latest: Dict[Tuple[Optional[str], str], ServiceRecord] = {}
    latest_any: Dict[str, ServiceRecord] = {}
    for s in services:
        if s.service_date is None:
            continue
        latest.setdefault(_key(s.home_id, s.category), s)
        latest_any.setdefault(s.category, s)

    # If the user has provided neither a home profile, appliances, nor any service records,
    # there is insufficient information to recommend services responsibly.
    if not homes and not appliances and not services and not user.home_type:
        return []

    out: List[Dict[str, Any]] = []
    seen = set()

    def add(
        home_id,
        category,
        title,
        reason,
        when,
        priority,
        evidence_basis="general_guidance",
        supporting_information="",
        recommended_next_step="Consider setting a reminder",
        confidence_label="medium",
        appliance_id=None,
        related_service_id=None,
    ):
        k = _key(home_id, category)
        if k in seen or k in pending:
            return
        seen.add(k)
        out.append(
            {
                "home_id": home_id,
                "appliance_id": appliance_id,
                "related_service_id": related_service_id,
                "category": category,
                "title": title,
                "description": reason,
                "reason": reason,
                "suggested_timing": f"Around {fmt(max(when, today))}",
                "suggested_date": max(when, today),
                "priority": priority,
                "evidence_basis": evidence_basis,
                "supporting_information": supporting_information,
                "recommended_next_step": recommended_next_step,
                "confidence_label": confidence_label,
            }
        )

    # 1. Evidence-based: only consider previous service dates when the customer provided them.
    for (home_key, category), svc in latest.items():
        interval = CATEGORY_MAP.get(category, {}).get("interval_months")
        if not interval or svc.service_date is None:
            continue
        due = add_months(svc.service_date, interval)
        if due > today + timedelta(days=60):
            continue
        provider = svc.provider_name or PROVIDER_TYPES.get(svc.provider_type, "a provider")
        where = f" at {home_names[home_key]}" if home_key and len(homes) > 1 else ""
        approaching = due <= today
        reason = (
            f"You recorded a {label_for(category).lower()}{where} on {fmt(svc.service_date)} ({provider}). "
            f"Households often check this again after ~{interval} months, so you may want to consider whether "
            "another visit is helpful"
            + (f" around {fmt(due)}." if not approaching else " soon.")
            + " "
            + CATEGORY_MAP[category]["interval_note"]
        ).strip()
        next_step = (
            "Schedule an inspection with a qualified professional or set a reminder"
            if category in ("electrical", "geyser")
            else "Set a reminder if needed, or dismiss if not relevant"
        )
        add(
            svc.home_id,
            category,
            f"Consider checking {label_for(category).lower()}",
            reason,
            due,
            "medium" if approaching else "low",
            evidence_basis="user_records",
            supporting_information=f"Last recorded service: {svc.title} on {fmt(svc.service_date)}",
            recommended_next_step=next_step,
            confidence_label="high",
            appliance_id=svc.appliance_id,
            related_service_id=svc.id,
        )

    # 2. Appliances with a known installation_date and no service history -> requires_confirmation.
    # Do NOT recommend a service when both installation_date and service history are missing.
    for a in appliances:
        interval = CATEGORY_MAP.get(a.appliance_type, {}).get("interval_months")
        if not interval or _key(a.home_id, a.appliance_type) in latest or not a.installation_date:
            continue
        name = " ".join(x for x in [a.brand, a.name] if x)
        add(
            a.home_id,
            a.appliance_type,
            f"Confirm service history for {name}",
            f"Your {name} was installed on {fmt(a.installation_date)}, and no service is logged yet. "
            "If it has already been serviced, adding that date keeps future planning accurate.",
            today + timedelta(days=14),
            "low",
            evidence_basis="requires_confirmation",
            supporting_information=f"Tracked appliance '{name}' installed on {fmt(a.installation_date)}.",
            recommended_next_step="Log last service if already done, or set a reminder",
            confidence_label="low",
            appliance_id=a.id,
        )

    # 3. Seasonal general guidance (only when the user has a home profile or appliances).
    if homes or appliances or user.home_type:
        has_ac = any(a.appliance_type == "ac_service" for a in appliances) or "ac_service" in latest_any
        for months, category, title, rationale, lookback in SEASONAL:
            if today.month not in months or category in pending_cats:
                continue
            if category == "ac_service" and not has_ac:
                continue
            last = latest_any.get(category)
            if last and last.service_date and last.service_date >= add_months(today, -lookback):
                continue
            add(
                None,
                category,
                title,
                rationale,
                today + timedelta(days=21),
                "low",
                evidence_basis="general_guidance",
                supporting_information="General seasonal household maintenance guidance.",
                recommended_next_step="Set a reminder if relevant to your home",
                confidence_label="low",
            )

    out.sort(key=lambda s: (PRIORITY_ORDER[s["priority"]], s["suggested_date"]))
    return out[:5]


SUGGESTION_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["suggestions"],
    "properties": {
        "suggestions": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": [
                    "category", "title", "reason", "suggested_timing", "suggested_date",
                    "priority", "home_id", "evidence_basis", "supporting_information",
                    "confidence_label", "recommended_next_step",
                ],
                "properties": {
                    "category": {"type": "string", "enum": CATEGORY_KEYS},
                    "title": {"type": "string"},
                    "reason": {"type": "string"},
                    "suggested_timing": {"type": "string"},
                    "suggested_date": {"type": "string", "description": "YYYY-MM-DD"},
                    "priority": {"type": "string", "enum": ["low", "medium", "high"]},
                    "home_id": {"type": ["string", "null"]},
                    "evidence_basis": {"type": "string", "enum": ["user_records", "general_guidance", "requires_confirmation"]},
                    "supporting_information": {"type": "string"},
                    "confidence_label": {"type": "string", "enum": ["high", "medium", "low"]},
                    "recommended_next_step": {"type": "string"},
                },
            },
        }
    },
}


def ai_suggestions(db: Session, user: Profile, today: Optional[date] = None) -> List[Dict[str, Any]]:
    today = today or date.today()
    homes, appliances, services, reminders = _context(db, user)
    baseline = rule_suggestions(db, user, today)
    ctx = {
        "today": today.isoformat(),
        "user_city": user.city,
        "home_type": user.home_type,
        "configuration": user.configuration,
        "preferences": user.preferences,
        "homes": [
            {"id": str(h.id), "name": h.name, "type": h.home_type, "city": h.city, "bedrooms": h.bedrooms,
             "bathrooms": h.bathrooms, "year_built": h.year_built}
            for h in homes
        ],
        "appliances": [
            {"home_id": str(a.home_id) if a.home_id else None, "category": a.appliance_type, "name": a.name,
             "brand": a.brand,
             "installation_date": a.installation_date.isoformat() if a.installation_date else None,
             "warranty_until": a.warranty_until.isoformat() if a.warranty_until else None}
            for a in appliances
        ],
        "service_history": [
            {"home_id": str(s.home_id) if s.home_id else None, "category": s.category, "title": s.title,
             "date": s.service_date.isoformat() if s.service_date else s.approximate_date_text,
             "provider": PROVIDER_TYPES.get(s.provider_type),
             "notes": (s.provider_notes or s.description or "")[:200]}
            for s in services[:40]
        ],
        "pending_reminders": [{"category": r.category, "title": r.title, "due": r.due_date.isoformat()} for r in reminders],
        "rule_based_baseline": [{**b, "suggested_date": b["suggested_date"].isoformat(),
                                  "home_id": str(b["home_id"]) if b["home_id"] else None,
                                  "appliance_id": str(b["appliance_id"]) if b["appliance_id"] else None,
                                  "related_service_id": str(b["related_service_id"]) if b["related_service_id"] else None} for b in baseline],
    }
    prompt = (
        "Using ONLY the household data below, propose at most 5 practical maintenance suggestions for the next ~3 months. "
        "Distinguish evidence_basis carefully: 'user_records' (backed by logged services), 'general_guidance' (general "
        "seasonal practice), or 'requires_confirmation' (missing history). Never claim an appliance is faulty or overdue "
        "without evidence, never invent manufacturer intervals, and recommend a qualified professional for electrical, gas, "
        "or safety-sensitive tasks. Do NOT suggest anything already covered by a pending reminder.\n\n"
        f"DATA:\n{json.dumps(ctx, default=str)}"
    )
    data = ai_client.call_json(db, user, "maintenance_planner", prompt, "maintenance_suggestions", SUGGESTION_SCHEMA)

    valid_home_ids = {str(h.id): h.id for h in homes}
    pending = {r.category for r in reminders}
    results: List[Dict[str, Any]] = []
    for item in data.get("suggestions", [])[:5]:
        try:
            category = item["category"]
            if category not in CATEGORY_MAP or category in pending:
                continue
            when = date.fromisoformat(item["suggested_date"])
            reason = str(item["reason"]).strip()[:1500]
            basis = item.get("evidence_basis")
            if basis not in VALID_BASIS:
                basis = "general_guidance"
            conf = item.get("confidence_label")
            if conf not in ("high", "medium", "low"):
                conf = "medium"
            results.append(
                {
                    "home_id": valid_home_ids.get(item.get("home_id") or ""),
                    "appliance_id": None,
                    "related_service_id": None,
                    "category": category,
                    "title": str(item["title"]).strip()[:200],
                    "description": reason,
                    "reason": reason,
                    "suggested_timing": str(item.get("suggested_timing") or f"Around {fmt(max(when, today))}")[:120],
                    "suggested_date": max(when, today),
                    "priority": item["priority"] if item["priority"] in PRIORITY_ORDER else "medium",
                    "evidence_basis": basis,
                    "supporting_information": str(item.get("supporting_information") or "").strip()[:500] or None,
                    "recommended_next_step": str(item.get("recommended_next_step") or "Review and set a reminder if needed").strip()[:240],
                    "confidence_label": conf,
                }
            )
        except (KeyError, ValueError, TypeError):
            continue
    return results[:5]


def generate(db: Session, user: Profile) -> Tuple[List[Dict[str, Any]], str, Optional[str]]:
    settings = get_settings()
    if settings.ai_enabled:
        try:
            items = ai_suggestions(db, user)
            if items:
                return items[:5], "ai", None
            return rule_suggestions(db, user), "rules", "AI returned no usable suggestions; showing rule-based guidance."
        except ai_client.AIRateLimited as exc:
            return rule_suggestions(db, user), "rules", str(exc)
        except ai_client.AIUnavailable:
            return rule_suggestions(db, user), "rules", "AI is temporarily unavailable; showing rule-based guidance."
    return rule_suggestions(db, user), "rules", None
