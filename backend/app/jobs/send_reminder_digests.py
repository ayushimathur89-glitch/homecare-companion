"""Daily reminder digest job (run via Render Cron Job or local CLI)."""

import logging

from app.core.config import get_settings
from app.core.db import SessionLocal
from app.services.notifications import run_daily_digests

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
log = logging.getLogger("homecare.digest_job")


def main() -> None:
    settings = get_settings()
    if not settings.email_enabled:
        log.info("RESEND_API_KEY not configured; skipping email digests.")
        return
    with SessionLocal() as db:
        count = run_daily_digests(db)
    log.info("Sent %d daily reminder digest email(s).", count)


if __name__ == "__main__":
    main()
