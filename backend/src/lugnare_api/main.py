"""Lugnare API."""

import asyncio
import time
import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager, suppress

import structlog
from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import text

from .admin import router as admin_router
from .api import account, assessments, drafts, exercises, home, journal, plan, profile, program
from .auth import passkeys
from .auth import router as auth_router
from .config import get_settings
from .consent import router as consent_router
from .crypto import get_key_provider
from .crypto.fields import DecryptionError
from .db import app_engine, auth_tx, dispose_engines
from .logging import configure_logging, log
from .security.csrf import OriginCheckMiddleware
from .security.headers import SecurityHeadersMiddleware

CLEANUP_INTERVAL_SECONDS = 600


async def cleanup_once() -> None:
    """Rensar utgångna sessioner, länkar, utmaningar och gamla rate limit-fönster."""
    async with auth_tx() as db:
        await db.execute(text("delete from auth.sessions where expires_at < now()"))
        await db.execute(text("delete from auth.magic_links where expires_at < now() - interval '1 day'"))
        await db.execute(text("delete from auth.webauthn_challenges where expires_at < now()"))
        await db.execute(text("delete from auth.rate_limits where window_start < now() - interval '1 day'"))


async def _cleanup_loop() -> None:
    while True:
        try:
            await cleanup_once()
        except Exception as exc:  # noqa: BLE001
            log.error("cleanup.failed", error_type=type(exc).__name__)
        await asyncio.sleep(CLEANUP_INTERVAL_SECONDS)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    configure_logging(json=settings.app_env != "development")
    get_key_provider()  # vägra starta utan giltig nyckelkälla (D-027)
    task = asyncio.create_task(_cleanup_loop()) if settings.app_env != "test" else None
    yield
    if task:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task
    await dispose_engines()


def create_app() -> FastAPI:
    settings = get_settings()
    docs = settings.app_env == "development"
    app = FastAPI(
        title="Lugnare API",
        lifespan=lifespan,
        docs_url="/api/docs" if docs else None,
        redoc_url=None,
        openapi_url="/api/openapi.json" if docs else None,
    )

    @app.middleware("http")
    async def request_log(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
        # Loggar metod, route-mall, status och tid. Aldrig IP, kakor, body eller query.
        request_id = uuid.uuid4().hex[:16]
        structlog.contextvars.bind_contextvars(request_id=request_id)
        start = time.perf_counter()
        response = await call_next(request)
        route = request.scope.get("route")
        log.info(
            "request",
            method=request.method,
            route=getattr(route, "path", "okänd"),
            status=response.status_code,
            ms=round((time.perf_counter() - start) * 1000),
        )
        response.headers["X-Request-Id"] = request_id
        structlog.contextvars.clear_contextvars()
        return response

    app.add_middleware(OriginCheckMiddleware, allowed_origin=settings.public_url)
    app.add_middleware(SecurityHeadersMiddleware, hsts=settings.is_https)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        # Skicka inte tillbaka indata (kan innehålla e-post eller fritext), bara var felet sitter.
        fields = [".".join(str(p) for p in e.get("loc", ())) for e in exc.errors()]
        return JSONResponse({"detail": "Ogiltiga uppgifter.", "fields": fields}, status_code=422)

    @app.exception_handler(DecryptionError)
    async def decryption_error(_: Request, exc: DecryptionError) -> JSONResponse:
        # Fel nyckel eller manipulerad data. Visa aldrig vad som gick fel för användaren.
        log.error("crypto.decrypt_failed")
        return JSONResponse({"detail": "Något gick fel. Försök igen senare."}, status_code=500)

    @app.get("/api/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/api/health/ready")
    async def ready() -> JSONResponse:
        try:
            async with app_engine().connect() as conn:
                await conn.execute(text("select 1"))
        except Exception:  # noqa: BLE001
            return JSONResponse({"status": "unavailable"}, status_code=503)
        return JSONResponse({"status": "ok"})

    app.include_router(auth_router.router)
    app.include_router(passkeys.router)
    app.include_router(consent_router.router)
    app.include_router(admin_router.router)
    for module in (profile, assessments, journal, program, plan, exercises, home, drafts, account):
        app.include_router(module.router)
    return app


app = create_app()
