"""Extensible notification channel interface.

In the first MVP, HomeCare Companion does not send automatic email or push
notifications — all reminders are surfaced in-app with clear due dates.
Future channels (email, web push) can implement ``NotificationChannel`` and
be registered without changing reminder business logic.
"""

from typing import Protocol

from app.models import Profile, Reminder


class NotificationChannel(Protocol):
    name: str

    def send_reminder(self, user: Profile, reminder: Reminder) -> None:
        ...


class InAppNotificationChannel:
    """Default MVP channel: reminders are displayed in-app via Dashboard & Reminders."""

    name = "in_app"

    def send_reminder(self, user: Profile, reminder: Reminder) -> None:
        # Intentionally a no-op; in-app queries surface upcoming/due-soon/overdue items.
        return None
