"""Rate limiting med fasta tidsfönster, lagrat i Postgres (auth.rate_limits).

Postgres räcker för den här trafiken och fungerar med flera app-instanser.
Byt till Redis om det blir en flaskhals (se docs/DECISIONS.md D-021).
"""

import asyncio
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.requests import Request

from ..config import Settings, get_settings


@dataclass(frozen=True)
class Limit:
    name: str
    max: int
    window_seconds: int


# Gränser per IP-adress och per (hashad) e-postadress.
MAGIC_LINK_PER_IP = Limit("ml-ip", 10, 3600)
MAGIC_LINK_PER_EMAIL = Limit("ml-email", 5, 3600)
VERIFY_PER_IP = Limit("verify-ip", 20, 900)
VERIFY_FAILURES_PER_IP = Limit("verify-fail-ip", 1_000_000, 900)  # räknare för inbromsning
PASSKEY_PER_IP = Limit("pk-ip", 30, 900)
MUTATION_PER_USER = Limit("mut-user", 300, 300)


def client_ip(request: Request, settings: Settings) -> str:
    if settings.trusted_ip_header:
        value = request.headers.get(settings.trusted_ip_header)
        if value:
            return value.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


async def hit(session: AsyncSession, limit: Limit, subject: str) -> int:
    """Räknar upp och returnerar antalet träffar i nuvarande fönster."""
    now = datetime.now(UTC).timestamp()
    window = datetime.fromtimestamp(now - now % limit.window_seconds, UTC)
    result = await session.execute(
        text(
            """
            insert into auth.rate_limits (key, window_start, count) values (:key, :window, 1)
            on conflict (key, window_start) do update set count = auth.rate_limits.count + 1
            returning count
            """
        ),
        {"key": f"{limit.name}:{subject}"[:128], "window": window},
    )
    return int(result.scalar_one())


async def allowed(session: AsyncSession, limit: Limit, subject: str) -> bool:
    return await hit(session, limit, subject) <= limit.max * get_settings().rate_limit_multiplier


async def slow_down(failures: int) -> None:
    """Exponentiell inbromsning efter misslyckade försök: 0,2 s, 0,4 s … max 5 s."""
    if failures > 3:
        await asyncio.sleep(min(0.2 * 2 ** (failures - 4), 5.0))
