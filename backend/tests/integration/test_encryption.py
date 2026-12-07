"""Fältkrypteringen sedd från databasen: bara chiffertext lagras, och chiffertext går
inte att flytta mellan rader eller användare."""

import os

import httpx
import psycopg
import pytest

from tests.conftest import FakeMailer
from tests.helpers import csrf, login, onboard

pytestmark = pytest.mark.integration

DB = os.environ.get("TEST_DB_HOST", "localhost:5433")
APP = f"postgresql://lugnare_app:dev-app@{DB}/lugnare_test"
MIGRATOR = f"postgresql://lugnare_migrator:dev-migrator@{DB}/lugnare_test"


async def _as_app(user_id: str, query: str, *params: object) -> list[tuple[object, ...]]:
    async with await psycopg.AsyncConnection.connect(APP) as conn, conn.transaction():
        await conn.execute("select set_config('app.user_id', %s, true)", (user_id,))
        cur = await conn.execute(query, params)  # type: ignore[arg-type]
        return await cur.fetchall() if cur.description else []


async def test_database_stores_only_ciphertext(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await onboard(client, session)
    secret = "Hemlig oro om räkningen"
    await client.post("/api/journal", json={"intensity": 6, "topic": secret}, headers=csrf(session))
    await client.patch("/api/profile", json={"goal": "Sova hela natten"}, headers=csrf(session))
    uid = session["user_id"]

    rows = await _as_app(
        uid, "select payload from app.journal_entries union all select payload from app.profiles"
    )
    rows += await _as_app(uid, "select payload from app.assessments")
    assert len(rows) == 3
    for (payload,) in rows:
        assert isinstance(payload, bytes)
        assert payload[0] == 1  # formatversion
        for plain in (secret.encode(), "räkningen".encode(), b"Sova", b"worry", b"answers"):
            assert plain not in payload

    (wrapped,) = (await _as_app(uid, "select wrapped_dek from app.user_keys"))[0]
    assert isinstance(wrapped, bytes)
    assert len(wrapped) == 12 + 32 + 16  # nonce + DEK + tagg, aldrig DEK i klartext


async def test_owner_role_cannot_read_keys_or_payloads(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await onboard(client, session)
    async with await psycopg.AsyncConnection.connect(MIGRATOR) as conn:
        for table in ("user_keys", "profiles", "assessments"):
            assert await (await conn.execute(f"select * from app.{table}")).fetchall() == []  # noqa: S608


async def test_ciphertext_cannot_be_moved_between_rows(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    """Om någon med databasåtkomst kopierar en krypterad post till en annan rad avvisas den,
    eftersom AAD binder chiffertexten till rad-id:t. Inget innehåll läcker i felet."""
    session = await login(client, mailer, "a@example.se")
    await onboard(client, session)
    h = csrf(session)
    first = (await client.post("/api/journal", json={"intensity": 9, "topic": "Första"}, headers=h)).json()
    second = (await client.post("/api/journal", json={"intensity": 1, "topic": "Andra"}, headers=h)).json()
    await _as_app(
        session["user_id"],
        "update app.journal_entries set payload = (select payload from app.journal_entries where id = %s) "
        "where id = %s",
        first["id"],
        second["id"],
    )
    r = await client.get("/api/journal")
    assert r.status_code == 500
    assert "Första" not in r.text
