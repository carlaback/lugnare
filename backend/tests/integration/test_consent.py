"""Åldersintyg och samtycke."""

import os

import httpx
import psycopg
import pytest

from tests.conftest import FakeMailer
from tests.helpers import csrf, login

pytestmark = pytest.mark.integration


async def test_new_user_needs_consent(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    await login(client, mailer, "ny@example.se")
    me = (await client.get("/api/me")).json()
    assert me["needs_consent"] is True
    assert me["consent"] == {"age_18": False, "health_data_art9": False}


async def test_give_and_revoke_consent_is_logged_with_version(
    client: httpx.AsyncClient, mailer: FakeMailer
) -> None:
    session = await login(client, mailer, "samtycke@example.se")
    version = (await client.get("/api/consent/text")).json()["version"]
    r = await client.post(
        "/api/consent",
        json={"age_confirmed": True, "health_data_consent": True, "text_version": version},
        headers=csrf(session),
    )
    assert r.status_code == 201
    assert (await client.get("/api/me")).json()["needs_consent"] is False

    r = await client.post("/api/consent/revoke", json={"kind": "health_data_art9"}, headers=csrf(session))
    assert r.status_code == 200
    me = (await client.get("/api/me")).json()
    assert me["consent"] == {"age_18": True, "health_data_art9": False}
    assert me["needs_consent"] is True

    # Läses som appens roll med RLS: ägarrollen ser inga rader (FORCE ROW LEVEL SECURITY).
    async with await psycopg.AsyncConnection.connect(os.environ["DATABASE_URL_APP"]) as conn:
        await conn.execute("select set_config('app.user_id', %s, true)", (session["user_id"],))
        rows = await (
            await conn.execute("select kind, action, text_version from app.consents order by id")
        ).fetchall()
    assert rows == [
        ("age_18", "granted", version),
        ("health_data_art9", "granted", version),
        ("health_data_art9", "revoked", version),
    ]


async def test_consent_must_be_explicit(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "nej@example.se")
    version = (await client.get("/api/consent/text")).json()["version"]
    r = await client.post(
        "/api/consent",
        json={"age_confirmed": True, "health_data_consent": False, "text_version": version},
        headers=csrf(session),
    )
    assert r.status_code == 422


async def test_outdated_consent_text_is_rejected(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "gammaltext@example.se")
    r = await client.post(
        "/api/consent",
        json={"age_confirmed": True, "health_data_consent": True, "text_version": "1999-01-01.1"},
        headers=csrf(session),
    )
    assert r.status_code == 409


async def test_me_requires_login(client: httpx.AsyncClient) -> None:
    assert (await client.get("/api/me")).status_code == 401
