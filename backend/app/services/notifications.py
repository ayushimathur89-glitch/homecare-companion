"""Extensible notification channels for HomeCare Companion.

Supports:
* ``InAppNotificationChannel`` — default in-app reminders (Dashboard & Reminders)
* ``ResendEmailChannel`` — opt-in email nudges via Resend (only when the user opts in)
"""

import html
import logging
from datetime import date
from typing import List, Protocol

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import Profile, Reminder

log = logging.getLogger(__name__)


class EmailUnavailable(Exception):
    pass


class NotificationChannel(Protocol):
    name: str

    def send_reminder(self, user: Profile, reminder: Reminder) -> None:
        ...


class InAppNotificationChannel:
    """Default channel: reminders are displayed in-app via Dashboard & Reminders."""

    name = "in_app"

    def send_reminder(self, user: Profile, reminder: Reminder) -> None:
        return None


def send_email_via_resend(to_email: str, subject: str, html_body: str, text_body: str) -> None:
    settings = get_settings()
    if not settings.email_enabled:
        raise EmailUnavailable("Email notifications are not configured on this server (RESEND_API_KEY missing).")

    try:
        resp = httpx.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {settings.resend_api_key}", "Content-Type": "application/json"},
            json={"from": settings.email_from, "to": [to_email], "subject": subject, "html": html_body, "text": text_body},
            timeout=15.0,
        )
        if resp.status_code >= 400:
            log.warning("Resend API error status=%s", resp.status_code)
            raise EmailUnavailable("Could not send email via Resend. Check RESEND_API_KEY and EMAIL_FROM.")
    except httpx.HTTPError as exc:
        log.warning("Resend HTTP error: %s", exc)
        raise EmailUnavailable("Email service is temporarily unreachable.") from exc


def send_test_email(user: Profile) -> None:
    if not user.email:
        raise EmailUnavailable("Your account does not have an email address.")
    name = html.escape(user.full_name or "there")
    subject = "HomeCare Companion — Test Reminder Nudge"
    html_body = (
        f"<p>Hi {name},</p>"
        "<p>Your <strong>HomeCare Companion</strong> email reminder nudges are working.</p>"
        "<p>When enabled, you'll receive at most one calm daily summary when reminders are overdue or due today.</p>"
    )
    text_body = (
        f"Hi {user.full_name or 'there'},\n\n"
        "Your HomeCare Companion email reminder nudges are working.\n"
        "When enabled, you'll receive at most one calm daily summary when reminders are overdue or due today.\n"
    )
    send_email_via_resend(user.email, subject, html_body, text_body)


class ResendEmailChannel:
    name = "resend_email"

    def send_reminder(self, user: Profile, reminder: Reminder) -> None:
        if not user.email or not user.email_nudges_enabled:
            return
        send_digest_items(user, [reminder])


def send_digest_items(user: Profile, reminders: List[Reminder]) -> bool:
    if not user.email or not user.email_nudges_enabled or not reminders:
        return False
    today = date.today()
    lines_html = []
    lines_text = []
    for r in reminders[:10]:
        tag = "Overdue" if r.due_date < today else "Due today"
        lines_html.append(
            f"<li><strong>{html.escape(r.title)}</strong> — {tag} ({r.due_date.isoformat()})</li>"
        )
        lines_text.append(f"- {r.title} — {tag} ({r.due_date.isoformat()})")

    name = html.escape(user.full_name or "there")
    subject = f"HomeCare Companion — {len(reminders)} maintenance reminder{'s' if len(reminders) > 1 else ''}"
    html_body = (
        f"<p>Hi {name},</p>"
        "<p>Here are your household maintenance reminders that are due today or overdue:</p>"
        f"<ul>{''.join(lines_html)}</ul>"
        "<p>Open HomeCare Companion to mark them done or postpone them.</p>"
    )
    text_body = (
        f"Hi {user.full_name or 'there'},\n\n"
        "Here are your household maintenance reminders that are due today or overdue:\n"
        + "\n".join(lines_text)
        + "\n\nOpen HomeCare Companion to mark them done or postpone them.\n"
    )
    send_email_via_resend(user.email, subject, html_body, text_body)
    return True


def run_daily_digests(db: Session) -> int:
    """Sends one daily digest email per opted-in user with overdue or due-today reminders."""
    today = date.today()
    users = list(db.scalars(select(Profile).where(Profile.email_nudges_enabled.is_(True), Profile.email.is_not(None))))
    sent_count = 0
    for user in users:
        due = list(
            db.scalars(
                select(Reminder)
                .where(
                    Reminder.user_id == user.id,
                    Reminder.status.in_(["upcoming", "postponed"]),
                    Reminder.due_date <= today,
                )
                .order_by(Reminder.due_date)
            )
        )
        if due and send_digest_items(user, due):
            sent_count += 1
    return sent_count
