"""Utskick av påminnelser (D-039).

Körs som en egen process: python -m lugnare_api.reminders. Varje minut skickas mejl till
dem som har slagit på påminnelser och vars tid har passerat i dag. Bara den senaste
timmen räknas, så att den som slår på påminnelser kl. 15 med tiden 09 inte får ett mejl
direkt. last_sent_on gör att ingen får mer än ett mejl per dag, även om flera processer
körs samtidigt (FOR UPDATE SKIP LOCKED).
"""

import asyncio
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import and_, or_, select

from .audit import audit
from .config import get_settings
from .db import auth_tx
from .logging import configure_logging, log
from .mail import Mailer, SmtpMailer, reminder_email
from .models import Reminder, User

WINDOW = timedelta(hours=1)


async def send_due(mailer: Mailer, now: datetime | None = None) -> int:
    settings = get_settings()
    local = (now or datetime.now(ZoneInfo(settings.timezone))).astimezone(ZoneInfo(settings.timezone))
    today = local.date()
    window_start = (local - WINDOW).time()
    in_window = (
        and_(Reminder.send_time <= local.time(), Reminder.send_time > window_start)
        if window_start < local.time()
        # Fönstret går över midnatt.
        else or_(Reminder.send_time <= local.time(), Reminder.send_time > window_start)
    )
    sent = 0
    async with auth_tx() as db:
        rows = (
            await db.execute(
                select(Reminder, User.email)
                .join(User, User.id == Reminder.user_id)
                .where(
                    Reminder.enabled,
                    in_window,
                    or_(Reminder.last_sent_on.is_(None), Reminder.last_sent_on < today),
                )
                .with_for_update(of=Reminder, skip_locked=True)
            )
        ).all()
        subject, body = reminder_email(f"{settings.public_url}/hem")
        for reminder, email in rows:
            try:
                await mailer.send(email, subject, body)
            except Exception as exc:  # noqa: BLE001 – ett misslyckat mejl ska inte stoppa resten
                log.error("reminders.send_failed", error_type=type(exc).__name__)
                continue
            reminder.last_sent_on = today
            await audit(db, "reminders.sent", reminder.user_id)
            sent += 1
    return sent


async def run_forever() -> None:
    settings = get_settings()
    configure_logging(json=settings.app_env != "development")
    mailer = SmtpMailer(settings)
    log.info("reminders.started")
    while True:
        try:
            sent = await send_due(mailer)
            if sent:
                log.info("reminders.sent", count=sent)
        except Exception as exc:  # noqa: BLE001 – processen ska leva vidare efter ett databasfel
            log.error("reminders.failed", error_type=type(exc).__name__)
        await asyncio.sleep(60)


if __name__ == "__main__":
    asyncio.run(run_forever())
