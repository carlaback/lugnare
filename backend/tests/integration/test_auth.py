"""Inloggning, sessioner, CSRF och rate limiting mot riktig databas."""

import os
from datetime import UTC, datetime, timedelta

import httpx
import psycopg
import pytest

from tests.conftest import ORIGIN, FakeMailer
from tests.helpers import csrf, login

pytestmark = pytest.mark.integration


async def _sql(query: str, *params: object) -> None:
    async with await psycopg.AsyncConnection.connect(
        os.environ["TEST_DATABASE_URL_MIGRATOR"], autocommit=True
    ) as conn:
        await conn.execute(query, params)  # type: ignore[arg-type]


async def test_magic_link_login_creates_session(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "Anna@Example.se")
    assert session["email"] == "anna@example.se"
    assert session["auth_method"] == "magic_link"
    assert len(mailer.sent) == 1
    to, _subject, body = mailer.sent[0]
    assert to == "anna@example.se"
    assert "#token=" in body  # token i fragmentet, inte i query
    assert "?token=" not in body


async def test_same_response_for_new_and_existing_account(
    client: httpx.AsyncClient, mailer: FakeMailer
) -> None:
    await login(client, mailer, "finns@example.se")
    client.cookies.clear()
    existing = await client.post("/api/auth/magic-link", json={"email": "finns@example.se"})
    new = await client.post("/api/auth/magic-link", json={"email": "finnsinte@example.se"})
    assert existing.status_code == new.status_code == 202
    assert existing.json() == new.json()


async def test_magic_link_is_single_use(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    await client.post("/api/auth/magic-link", json={"email": "en@example.se"})
    token = mailer.last_token()
    assert (await client.post("/api/auth/magic-link/verify", json={"token": token})).status_code == 200
    client.cookies.clear()
    again = await client.post("/api/auth/magic-link/verify", json={"token": token})
    assert again.status_code == 400


async def test_expired_magic_link_is_rejected(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    await client.post("/api/auth/magic-link", json={"email": "gammal@example.se"})
    await _sql("update auth.magic_links set expires_at = now() - interval '1 minute'")
    r = await client.post("/api/auth/magic-link/verify", json={"token": mailer.last_token()})
    assert r.status_code == 400


async def test_tokens_are_stored_hashed(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    await login(client, mailer, "hash@example.se")
    token = mailer.last_token()
    cookie = next(iter(client.cookies.values()))
    async with await psycopg.AsyncConnection.connect(os.environ["TEST_DATABASE_URL_MIGRATOR"]) as conn:
        rows = await (await conn.execute("select token_hash from auth.magic_links")).fetchall()
        sessions = await (await conn.execute("select token_hash from auth.sessions")).fetchall()
    assert all(token.encode() not in bytes(r[0]) for r in rows)
    assert all(cookie.encode() not in bytes(s[0]) for s in sessions)


async def test_session_cookie_flags(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    await client.post("/api/auth/magic-link", json={"email": "kaka@example.se"})
    r = await client.post("/api/auth/magic-link/verify", json={"token": mailer.last_token()})
    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie
    assert "samesite=lax" in cookie
    assert "path=/" in cookie


async def test_login_rotates_session(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    await login(client, mailer, "rot@example.se")
    old = dict(client.cookies)
    await login(client, mailer, "rot@example.se")
    assert dict(client.cookies) != old
    async with httpx.AsyncClient(
        transport=client._transport, base_url=ORIGIN, cookies=old, headers={"Origin": ORIGIN}
    ) as stale:
        assert (await stale.get("/api/auth/session")).status_code == 401


async def test_logout_invalidates_session_on_server(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "ut@example.se")
    cookies = dict(client.cookies)
    r = await client.post("/api/auth/logout", headers=csrf(session))
    assert r.status_code == 200
    async with httpx.AsyncClient(
        transport=client._transport, base_url=ORIGIN, cookies=cookies, headers={"Origin": ORIGIN}
    ) as replay:
        assert (await replay.get("/api/auth/session")).status_code == 401


async def test_idle_timeout(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    await login(client, mailer, "inaktiv@example.se")
    await _sql("update auth.sessions set last_seen_at = now() - interval '31 minutes'")
    assert (await client.get("/api/auth/session")).status_code == 401


async def test_absolute_timeout(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    await login(client, mailer, "lang@example.se")
    await _sql("update auth.sessions set expires_at = now() - interval '1 second'")
    assert (await client.get("/api/auth/session")).status_code == 401


async def test_activity_extends_idle_window(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    await login(client, mailer, "aktiv@example.se")
    await _sql("update auth.sessions set last_seen_at = now() - interval '29 minutes'")
    assert (await client.get("/api/auth/session")).status_code == 200
    async with await psycopg.AsyncConnection.connect(os.environ["TEST_DATABASE_URL_MIGRATOR"]) as conn:
        (seen,) = await (await conn.execute("select last_seen_at from auth.sessions")).fetchone()  # type: ignore[misc]
    assert datetime.now(UTC) - seen < timedelta(minutes=1)


async def test_mutation_requires_csrf_token(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    await login(client, mailer, "csrf@example.se")
    assert (await client.post("/api/auth/logout")).status_code == 403
    assert (await client.post("/api/auth/logout", headers={"X-CSRF-Token": "fel"})).status_code == 403


async def test_foreign_origin_is_rejected(client: httpx.AsyncClient) -> None:
    r = await client.post(
        "/api/auth/magic-link", json={"email": "x@example.se"}, headers={"Origin": "https://evil.example"}
    )
    assert r.status_code == 403
    r = await client.post("/api/auth/magic-link", json={"email": "x@example.se"}, headers={"Origin": ""})
    assert r.status_code == 403


async def test_rate_limit_on_magic_link_per_ip(client: httpx.AsyncClient) -> None:
    codes = [
        (await client.post("/api/auth/magic-link", json={"email": f"rl{i}@example.se"})).status_code
        for i in range(11)
    ]
    assert codes[:10] == [202] * 10
    assert codes[10] == 429


async def test_rate_limit_per_email_is_silent(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    for _ in range(7):
        r = await client.post("/api/auth/magic-link", json={"email": "samma@example.se"})
        assert r.status_code == 202
    assert len(mailer.sent) == 5


async def test_validation_errors_do_not_echo_input(client: httpx.AsyncClient) -> None:
    r = await client.post("/api/auth/magic-link", json={"email": "inte-en-adress"})
    assert r.status_code == 422
    assert "inte-en-adress" not in r.text


async def test_audit_log_has_no_personal_data(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "revision@example.se")
    await client.post("/api/auth/logout", headers=csrf(session))
    async with await psycopg.AsyncConnection.connect(os.environ["TEST_DATABASE_URL_MIGRATOR"]) as conn:
        rows = await (await conn.execute("select action, actor, meta::text from app.audit_log")).fetchall()
    actions = [r[0] for r in rows]
    assert actions == ["auth.magic_link.requested", "auth.login", "auth.logout"]
    flat = " ".join(str(r) for r in rows)
    assert "revision@example.se" not in flat
    assert session["user_id"] not in flat  # bara pseudonym


async def test_security_headers_on_api(client: httpx.AsyncClient) -> None:
    r = await client.get("/api/health")
    assert r.headers["cache-control"] == "no-store"
    assert r.headers["x-content-type-options"] == "nosniff"
    assert "frame-ancestors 'none'" in r.headers["content-security-policy"]
    assert r.headers["cross-origin-opener-policy"] == "same-origin"
    assert "server" not in r.headers
