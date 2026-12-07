"""CSRF-skydd.

Tre lager för alla anrop som ändrar något:
1. Sessionskakan har SameSite=Lax.
2. Origin (eller Referer) måste vara appens egen adress (OriginCheckMiddleware).
3. Inloggade anrop måste skicka X-CSRF-Token, ett HMAC av sessionens id.
   Frontend får värdet från GET /api/auth/session.
"""

import hmac
from collections.abc import Awaitable, Callable
from urllib.parse import urlsplit

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from .tokens import keyed_hash

SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
CSRF_HEADER = "x-csrf-token"


def csrf_token_for(secret: str, session_id: str) -> str:
    return keyed_hash(secret, f"csrf:{session_id}")


def csrf_token_valid(secret: str, session_id: str, supplied: str | None) -> bool:
    if not supplied:
        return False
    return hmac.compare_digest(csrf_token_for(secret, session_id), supplied)


def _origin_of(url: str) -> str:
    parts = urlsplit(url)
    return f"{parts.scheme}://{parts.netloc}".lower()


class OriginCheckMiddleware(BaseHTTPMiddleware):
    def __init__(self, app: object, allowed_origin: str) -> None:
        super().__init__(app)  # type: ignore[arg-type]
        self.allowed = _origin_of(allowed_origin)

    async def dispatch(
        self, request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        if request.method not in SAFE_METHODS:
            origin = request.headers.get("origin") or request.headers.get("referer")
            if not origin or _origin_of(origin) != self.allowed:
                return JSONResponse({"detail": "Ogiltigt ursprung."}, status_code=403)
        return await call_next(request)
