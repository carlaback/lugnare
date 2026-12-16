"""Utskick av e-post. Mejl innehåller aldrig hälsouppgifter, bara neutral text."""

from email.message import EmailMessage
from typing import Protocol

import aiosmtplib

from .config import Settings


class Mailer(Protocol):
    async def send(self, to: str, subject: str, body: str) -> None: ...


class SmtpMailer:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    async def send(self, to: str, subject: str, body: str) -> None:
        msg = EmailMessage()
        msg["From"] = self.settings.mail_from
        msg["To"] = to
        msg["Subject"] = subject
        msg.set_content(body)
        s = self.settings
        username, password = smtp_credentials(s)
        await aiosmtplib.send(
            msg,
            hostname=s.smtp_host,
            port=s.smtp_port,
            start_tls=s.smtp_tls,
            username=username,
            password=password,
            timeout=10,
        )


def smtp_credentials(s: Settings) -> tuple[str | None, str | None]:
    """Inloggning mot SMTP bara om både användare och lösenord finns.
    Tomma värden i .env räknas som saknade (lokalt Mailpit kräver ingen inloggning)."""
    password = s.smtp_password.get_secret_value() if s.smtp_password else ""
    if s.smtp_user and password:
        return s.smtp_user, password
    return None, None


def magic_link_email(link: str, ttl_minutes: int) -> tuple[str, str]:
    subject = "Din inloggningslänk till Lugnare"
    body = (
        "Hej!\n\n"
        "Klicka på länken för att logga in i Lugnare:\n\n"
        f"{link}\n\n"
        f"Länken fungerar en gång och i {ttl_minutes} minuter.\n\n"
        "Om du inte bad om att logga in kan du strunta i det här mejlet. "
        "Ingen kan logga in utan länken.\n\n"
        "Lugnare\n"
    )
    return subject, body


def reminder_email(home_url: str) -> tuple[str, str]:
    """Påminnelsen (D-039). Neutral text: inget om hälsa, mående, program eller övningar,
    eftersom mejl kan läsas av andra och visas på låsskärmen."""
    subject = "Dags för din stund i Lugnare"
    body = (
        "Hej!\n\n"
        "Dags för din stund i Lugnare.\n\n"
        f"{home_url}\n\n"
        "Du får det här mejlet för att du har slagit på påminnelser. "
        "Du stänger av dem under Konto i appen.\n\n"
        "Lugnare\n"
    )
    return subject, body
