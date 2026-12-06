"""Slumptoken, hashning och pseudonymer."""

import hashlib
import hmac
import secrets
from uuid import UUID


def new_token() -> str:
    """256 bitar slump, URL-säker. Används för sessioner och magiska länkar."""
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> bytes:
    """Bara hashen lagras. Token har 256 bitars entropi, så en snabb hash räcker."""
    return hashlib.sha256(token.encode()).digest()


def keyed_hash(key: str, value: str) -> str:
    return hmac.new(key.encode(), value.encode(), hashlib.sha256).hexdigest()


def pseudonym(key: str, user_id: UUID | None) -> str | None:
    """Pseudonymt användar-id för loggar och revisionslogg. Går inte att vända
    tillbaka utan nyckeln."""
    if user_id is None:
        return None
    return keyed_hash(key, f"user:{user_id}")[:32]
