"""Strukturerad loggning i JSON. Personuppgifter och hälsodata loggas aldrig:
nycklar i DENY tas bort innan något skrivs, och IP-adresser loggas inte."""

import logging
from collections.abc import MutableMapping
from typing import Any

import structlog

DENY = frozenset(
    {"email", "token", "password", "cookie", "authorization", "credential", "body", "ip", "text"}
)


def _drop_sensitive(_: Any, __: str, event: MutableMapping[str, Any]) -> MutableMapping[str, Any]:
    for key in list(event):
        if key.lower() in DENY:
            event[key] = "[borttaget]"
    return event


def configure_logging(json: bool = True) -> None:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    # Uvicorns accesslogg skriver ut IP-adresser. Vi loggar requests själva i main.py.
    logging.getLogger("uvicorn.access").disabled = True
    structlog.configure(
        processors=[
            structlog.contextvars.merge_contextvars,
            structlog.processors.add_log_level,
            structlog.processors.TimeStamper(fmt="iso", utc=True),
            _drop_sensitive,
            structlog.processors.JSONRenderer() if json else structlog.dev.ConsoleRenderer(),
        ],
    )


log = structlog.get_logger()
