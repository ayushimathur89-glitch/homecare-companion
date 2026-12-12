"""Thin, guarded wrapper around the OpenAI Chat Completions API.

* Server-side only; the API key is never stored in the database or sent to the browser.
* Structured outputs (JSON schema, strict) — results are re-validated by callers.
* Per-user daily request cap and audit logging via ``ai_activity_logs`` (no tokens/secrets logged).
"""

import json
import logging
from datetime import datetime, timedelta, timezone
from typing import Any, Dict

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import AIActivityLog, Profile

log = logging.getLogger(__name__)

GUARDRAILS = (
    "You are HomeCare Companion, a careful, explainable home-maintenance planning assistant for households. "
    "Rules: (1) Ground every statement strictly in customer-provided data and widely accepted maintenance practice; "
    "never invent missing details, past services, prices, quotes, or manufacturer-recommended intervals. "
    "(2) Never turn an approximate date into an exact date; leave exact dates null when approximate. "
    "(3) Distinguish clearly between customer records, general maintenance guidance, and items requiring customer confirmation. "
    "(4) Never claim an appliance is faulty or overdue without evidence, and never claim a professional has verified anything. "
    "(5) Do not make medical, electrical, gas, structural, or safety-critical DIY recommendations; always recommend a "
    "qualified professional for safety-sensitive tasks. "
    "(6) Never claim to book, schedule, contact, or message any provider, and never mention discounts, coupons, or subscriptions."
)


class AIUnavailable(Exception):
    pass


class AIRateLimited(Exception):
    pass


def usage_today(db: Session, user: Profile) -> int:
    start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    return (
        db.scalar(
            select(func.count())
            .select_from(AIActivityLog)
            .where(AIActivityLog.user_id == user.id, AIActivityLog.created_at >= start)
        )
        or 0
    )


def usage_last_minute(db: Session, user: Profile) -> int:
    since = datetime.now(timezone.utc) - timedelta(minutes=1)
    return (
        db.scalar(
            select(func.count())
            .select_from(AIActivityLog)
            .where(AIActivityLog.user_id == user.id, AIActivityLog.created_at >= since)
        )
        or 0
    )


def call_json(
    db: Session,
    user: Profile,
    feature: str,
    prompt: str,
    schema_name: str,
    schema: Dict[str, Any],
    max_tokens: int = 1400,
) -> Dict[str, Any]:
    settings = get_settings()
    if not settings.ai_enabled:
        raise AIUnavailable("AI is not configured on this server.")
    if usage_last_minute(db, user) >= 10:
        raise AIRateLimited("Too many AI requests in a short time. Please wait a minute and try again.")
    if usage_today(db, user) >= settings.ai_daily_request_limit:
        db.add(
            AIActivityLog(
                user_id=user.id,
                feature_name=feature,
                model_name=settings.openai_model,
                input_summary=prompt[:200],
                output_summary="Daily request limit reached",
                status="rate_limited",
            )
        )
        db.commit()
        raise AIRateLimited("Daily AI limit reached. Rule-based guidance is still available.")

    from openai import OpenAI  # imported lazily so the app runs without the key

    client = OpenAI(api_key=settings.openai_api_key, timeout=30.0, max_retries=2)
    activity = AIActivityLog(
        user_id=user.id,
        feature_name=feature,
        model_name=settings.openai_model,
        input_summary=prompt[:200],
        status="error",
    )
    try:
        resp = client.chat.completions.create(
            model=settings.openai_model,
            messages=[{"role": "system", "content": GUARDRAILS}, {"role": "user", "content": prompt}],
            response_format={
                "type": "json_schema",
                "json_schema": {"name": schema_name, "strict": True, "schema": schema},
            },
            temperature=0.3,
            max_tokens=max_tokens,
        )
        if resp.usage:
            activity.prompt_tokens = resp.usage.prompt_tokens or 0
            activity.completion_tokens = resp.usage.completion_tokens or 0
        content = resp.choices[0].message.content or "{}"
        data = json.loads(content)
        activity.status = "success"
        activity.output_summary = f"Structured response keys: {', '.join(list(data.keys())[:5])}"[:500]
        return data
    except Exception as exc:
        log.warning("OpenAI call failed for feature=%s: %s", feature, exc)
        activity.output_summary = "AI call failed; fell back to rules"
        raise AIUnavailable("The AI service is temporarily unavailable.") from exc
    finally:
        db.add(activity)
        db.commit()
