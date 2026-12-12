"""AI & rule-based service extraction, need interpretation, and service brief generation."""

import json
import re
from datetime import date
from decimal import Decimal, InvalidOperation
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import Appliance, Home, Profile, ServiceRecord
from app.services import ai_client
from app.services.catalog import CATEGORY_KEYS, CATEGORY_MAP, PROVIDER_TYPES, label_for

KEYWORDS: List[Tuple[str, List[str]]] = [
    ("ac_service", ["ac", "air condition", "aircon", "cooling", "split", "inverter ac"]),
    ("water_purifier", ["ro", "purifier", "water filter", "tds", "aquaguard", "kent"]),
    ("geyser", ["geyser", "water heater", "boiler"]),
    ("pest_control", ["pest", "cockroach", "termite", "ants", "bed bug", "rodent", "rat", "mosquito"]),
    ("plumbing", ["leak", "tap", "pipe", "drain", "flush", "plumb", "clog", "blocked", "faucet"]),
    ("electrical", ["switch", "socket", "wiring", "mcb", "fan", "light", "electric", "spark", "short circuit"]),
    ("water_tank_cleaning", ["tank"]),
    ("bathroom_cleaning", ["bathroom", "toilet", "washroom"]),
    ("kitchen_cleaning", ["kitchen", "chimney"]),
    ("sofa_carpet_cleaning", ["sofa", "carpet", "upholstery", "mattress"]),
    ("home_cleaning", ["deep clean", "cleaning", "dust"]),
    ("painting", ["paint", "seepage", "damp", "waterproof", "wall"]),
    ("carpentry", ["door", "hinge", "drawer", "wardrobe", "furniture", "carpenter", "bed frame"]),
    ("appliance_repair", ["washing machine", "fridge", "refrigerator", "microwave", "oven", "dishwasher"]),
]

URGENT_WORDS = ["spark", "smoke", "burning", "gas smell", "smell of gas", "flood", "shock", "short circuit", "fire"]
SOON_WORDS = [
    "leak", "drip", "not working", "not cooling", "not heating", "stopped",
    "broken", "no water", "overflow", "noise", "tripping", "blocked", "clogged",
]

SAFETY_NOTE = (
    "If you notice sparks, smoke, a burning or gas smell, or water near electrical points, switch off the mains "
    "supply if it is safe to do so, keep people away, and contact local emergency services or a qualified professional."
)


def guess_category(text: str) -> str:
    t = f" {text.lower()} "
    for cat, words in KEYWORDS:
        for w in words:
            if re.search(rf"\b{re.escape(w)}\b", t):
                return cat
    return "other"


def guess_urgency(text: str) -> str:
    t = text.lower()
    if any(w in t for w in URGENT_WORDS):
        return "urgent"
    if any(w in t for w in SOON_WORDS):
        return "soon"
    return "routine"


def history_facts(
    db: Session,
    user: Profile,
    category: str,
    home: Optional[Home],
    appliance: Optional[Appliance],
    include_history: bool = True,
) -> Dict[str, Any]:
    """Deterministic facts pulled from the user's own records (never AI-generated)."""
    records: List[ServiceRecord] = []
    if include_history:
        q = select(ServiceRecord).where(ServiceRecord.user_id == user.id, ServiceRecord.category == category)
        if home is not None:
            q = q.where(ServiceRecord.home_id == home.id)
        records = list(
            db.scalars(
                q.order_by(ServiceRecord.service_date.desc().nullslast(), ServiceRecord.created_at.desc()).limit(3)
            )
        )

    today = date.today()
    facts: Dict[str, Any] = {
        "previous_services": [
            {
                "date": r.service_date.isoformat() if r.service_date else (r.approximate_date_text or "unknown"),
                "title": r.title,
                "provider": r.provider_name or PROVIDER_TYPES.get(r.provider_type, "Other"),
                "cost": float(r.cost) if r.cost is not None else None,
                "currency": r.currency,
                "rating": r.rating,
                "warranty_active": bool(r.warranty_until and r.warranty_until >= today),
                "warranty_until": r.warranty_until.isoformat() if r.warranty_until else None,
                "notes": r.provider_notes or r.description,
            }
            for r in records
        ],
        "home": None,
        "appliance": None,
    }
    if home is not None:
        facts["home"] = {
            "name": home.name, "type": home.home_type, "city": home.city,
            "bedrooms": home.bedrooms, "bathrooms": home.bathrooms,
        }
    if appliance is not None:
        facts["appliance"] = {
            "name": appliance.name, "brand": appliance.brand, "model": appliance.model,
            "installed_on": appliance.installation_date.isoformat() if appliance.installation_date else None,
            "warranty_until": appliance.warranty_until.isoformat() if appliance.warranty_until else None,
            "warranty_active": bool(appliance.warranty_until and appliance.warranty_until >= today),
        }
    return facts


# ------------------------------------------------------------------ Feature 3: Need Interpretation
NEED_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["likely_category", "clarified_problem", "missing_information", "safety_considerations"],
    "properties": {
        "likely_category": {"type": "string", "enum": CATEGORY_KEYS},
        "clarified_problem": {"type": "string"},
        "missing_information": {"type": "array", "items": {"type": "string"}},
        "safety_considerations": {"type": "array", "items": {"type": "string"}},
    },
}


def interpret_need(db: Session, user: Profile, requirement: str) -> Dict[str, Any]:
    cat = guess_category(requirement)
    urgency = guess_urgency(requirement)
    settings = get_settings()

    if settings.ai_enabled:
        prompt = (
            "Interpret the homeowner's service requirement without diagnosing the appliance or inventing facts. "
            "Identify likely_category, restate clarified_problem concisely, list useful missing_information (e.g. "
            "appliance brand/model, duration of issue, warranty status), and list safety_considerations if electrical, "
            "gas, or urgent hazards are mentioned (recommending a qualified professional).\n\n"
            f"REQUIREMENT: {requirement}"
        )
        try:
            data = ai_client.call_json(db, user, "need_interpretation", prompt, "need_interpretation", NEED_SCHEMA, max_tokens=500)
            return {
                "likely_category": data.get("likely_category") if data.get("likely_category") in CATEGORY_MAP else cat,
                "clarified_problem": str(data.get("clarified_problem") or requirement).strip()[:500],
                "missing_information": _clean_list(data.get("missing_information"), 6),
                "safety_considerations": _clean_list(data.get("safety_considerations"), 4),
                "source": "ai",
            }
        except (ai_client.AIUnavailable, ai_client.AIRateLimited):
            pass

    missing = ["Appliance brand and model (if applicable)", "How long the issue has been occurring", "Whether any warranty is active"]
    safety = [SAFETY_NOTE] if urgency == "urgent" or cat in ("electrical", "geyser") else []
    return {
        "likely_category": cat,
        "clarified_problem": requirement.strip()[:500],
        "missing_information": missing,
        "safety_considerations": safety,
        "source": "rules",
    }


# ------------------------------------------------------------------ Feature 4: Service Brief
def _rule_brief(problem: str, category: str, facts: Dict[str, Any]) -> Dict[str, Any]:
    cat = CATEGORY_MAP[category]
    urgency = guess_urgency(problem)
    share = ["Stated requirement: " + problem.strip()[:300]]
    if facts["appliance"]:
        a = facts["appliance"]
        share.append("Appliance: " + ", ".join(x for x in [a["brand"], a["name"], a["model"]] if x))
        if a["warranty_active"]:
            share.append(f"Manufacturer warranty appears active until {a['warranty_until']} — confirm coverage before paid repairs.")
    for p in facts["previous_services"][:1]:
        share.append(
            f"Last {cat['label'].lower()} on {p['date']} by {p['provider']}"
            + (f" — notes: {p['notes']}" if p["notes"] else "")
        )
        if p["warranty_active"]:
            share.append(f"Previous service warranty may still be valid until {p['warranty_until']}.")

    considerations = [
        "Confirm scope of work and total pricing directly with your chosen provider before work begins.",
        "No professional has verified the issue yet; avoid assumptions until an on-site inspection is done.",
    ]
    safety = [SAFETY_NOTE] if urgency == "urgent" or category in ("electrical", "geyser") else []
    summary = (
        f"A preparation brief for {cat['label'].lower()}. "
        + ("Relevant history from your vault is included below. " if facts["previous_services"] else "")
        + "Use the questions and confirmation details with any provider you choose."
    )
    return {
        "category": category,
        "title": f"Prepare for {cat['label'].lower()}",
        "urgency": urgency,
        "summary": summary,
        "checklist": list(cat["prep_checklist"]),
        "questions_to_ask": list(cat["questions"]),
        "info_to_share": share,
        "important_considerations": considerations,
        "safety_notes": safety,
        "diy_checks": [],
    }


BRIEF_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": [
        "category", "title", "urgency", "summary", "checklist",
        "questions_to_ask", "info_to_share", "important_considerations", "safety_notes", "diy_checks",
    ],
    "properties": {
        "category": {"type": "string", "enum": CATEGORY_KEYS},
        "title": {"type": "string"},
        "urgency": {"type": "string", "enum": ["routine", "soon", "urgent"]},
        "summary": {"type": "string"},
        "checklist": {"type": "array", "items": {"type": "string"}},
        "questions_to_ask": {"type": "array", "items": {"type": "string"}},
        "info_to_share": {"type": "array", "items": {"type": "string"}},
        "important_considerations": {"type": "array", "items": {"type": "string"}},
        "safety_notes": {"type": "array", "items": {"type": "string"}},
        "diy_checks": {"type": "array", "items": {"type": "string"}},
    },
}


def _clean_list(items: Any, limit: int = 8) -> List[str]:
    if not isinstance(items, list):
        return []
    return [str(i).strip()[:300] for i in items if str(i).strip()][:limit]


def build_brief(
    db: Session,
    user: Profile,
    problem: str,
    category: Optional[str],
    home: Optional[Home],
    appliance: Optional[Appliance],
    include_history: bool = True,
) -> Tuple[Dict[str, Any], str, Optional[str], Optional[str]]:
    settings = get_settings()
    category = category or (appliance.appliance_type if appliance else None) or guess_category(problem)
    facts = history_facts(db, user, category, home, appliance, include_history=include_history)
    notice: Optional[str] = None

    if settings.ai_enabled:
        prompt = (
            "Create a concise, provider-neutral preparation brief for an upcoming home service visit. "
            "Personalise it ONLY with the facts provided. Never generate fake quotations, prices, or claim a professional "
            "has verified anything. Include: checklist (3–6 items), questions_to_ask (3–6 items), info_to_share "
            "(details to confirm before proceeding), important_considerations (2–4 items), and safety_notes if applicable.\n\n"
            f"Suggested category: {category} ({label_for(category)})\n"
            f"Problem described by user: {problem}\n"
            f"Facts from user's records: {json.dumps(facts, default=str)}"
        )
        try:
            data = ai_client.call_json(db, user, "service_brief", prompt, "service_prep_brief", BRIEF_SCHEMA)
            brief = {
                "category": data.get("category") if data.get("category") in CATEGORY_MAP else category,
                "title": str(data.get("title") or f"Prepare for {label_for(category).lower()}").strip()[:200],
                "urgency": data.get("urgency") if data.get("urgency") in ("routine", "soon", "urgent") else guess_urgency(problem),
                "summary": str(data.get("summary") or "").strip()[:1200],
                "checklist": _clean_list(data.get("checklist")),
                "questions_to_ask": _clean_list(data.get("questions_to_ask")),
                "info_to_share": _clean_list(data.get("info_to_share")),
                "important_considerations": _clean_list(data.get("important_considerations"), 5),
                "safety_notes": _clean_list(data.get("safety_notes"), 4),
                "diy_checks": _clean_list(data.get("diy_checks"), 3),
            }
            if guess_urgency(problem) == "urgent" and SAFETY_NOTE not in brief["safety_notes"]:
                brief["safety_notes"].insert(0, SAFETY_NOTE)
                brief["urgency"] = "urgent"
            if brief["summary"] and brief["checklist"]:
                brief["history"] = facts
                return brief, "ai", settings.openai_model, None
            notice = "AI response was incomplete; showing rule-based brief."
        except ai_client.AIRateLimited as exc:
            notice = str(exc)
        except ai_client.AIUnavailable:
            notice = "AI is temporarily unavailable; showing rule-based brief."

    brief = _rule_brief(problem, category, facts)
    brief["history"] = facts
    return brief, "rules", None, notice


# ------------------------------------------------------------------ Feature 1: Natural Language Service Extraction
PARSE_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": [
        "category", "title", "service_date", "approximate_date_text",
        "work_completed", "provider_type", "provider_name",
        "warranty_information", "cost", "notes", "missing_information",
    ],
    "properties": {
        "category": {"type": "string", "enum": CATEGORY_KEYS},
        "title": {"type": "string"},
        "service_date": {"type": ["string", "null"], "description": "YYYY-MM-DD ONLY if exact date is known; null if approximate"},
        "approximate_date_text": {"type": ["string", "null"], "description": "e.g. 'April, year unknown' when date is approximate"},
        "work_completed": {"type": ["string", "null"]},
        "provider_type": {"type": "string", "enum": list(PROVIDER_TYPES.keys())},
        "provider_name": {"type": ["string", "null"]},
        "warranty_information": {"type": ["string", "null"]},
        "cost": {"type": ["number", "null"]},
        "notes": {"type": ["string", "null"]},
        "missing_information": {"type": "array", "items": {"type": "string"}},
    },
}


def parse_service_text(db: Session, user: Profile, text: str) -> Dict[str, Any]:
    today = date.today()
    prompt = (
        f"Today is {today.isoformat()} ({today.strftime('%A')}). Extract a completed household service record from the "
        "user's note. STRICT RULES: (1) Never invent missing details; use null when unknown. (2) NEVER turn an "
        "approximate date (like 'around April' or 'last summer') into an exact YYYY-MM-DD date — put it in "
        "approximate_date_text (e.g. 'April, year unknown') and set service_date to null. (3) List missing details "
        "(e.g. 'Exact date', 'Parts replaced', 'Warranty status', 'Provider name') in missing_information.\n\n"
        f"NOTE: {text}"
    )
    data = ai_client.call_json(db, user, "service_extraction", prompt, "parsed_service", PARSE_SCHEMA, max_tokens=500)
    out: Dict[str, Any] = {
        "category": data.get("category") if data.get("category") in CATEGORY_MAP else guess_category(text),
        "title": str(data.get("title") or "").strip()[:200] or label_for(guess_category(text)),
        "service_date": None,
        "approximate_date_text": (data.get("approximate_date_text") or None),
        "work_completed": (data.get("work_completed") or None),
        "provider_type": data.get("provider_type") if data.get("provider_type") in PROVIDER_TYPES else "other",
        "provider_name": (data.get("provider_name") or None),
        "warranty_information": (data.get("warranty_information") or None),
        "cost": None,
        "notes": (data.get("notes") or None),
        "missing_information": _clean_list(data.get("missing_information"), 8),
    }
    try:
        if data.get("service_date"):
            d = date.fromisoformat(data["service_date"])
            out["service_date"] = d if d <= today else None
    except ValueError:
        pass
    try:
        if data.get("cost") is not None and float(data["cost"]) >= 0:
            out["cost"] = Decimal(str(data["cost"])).quantize(Decimal("0.01"))
    except (InvalidOperation, ValueError, TypeError):
        pass
    return out
