"""Admin: rollen och passkey krävs, statistiken är aggregerad, och läsrollen kan inte
komma åt hälsodata ens med en direkt fråga mot databasen."""

import os
from typing import Any

import httpx
import psycopg
import pytest

from tests.conftest import FakeMailer
from tests.helpers import csrf, login, onboard

pytestmark = pytest.mark.integration

DB = os.environ.get("TEST_DB_HOST", "localhost:5433")
SUPERUSER = f"postgresql://postgres:dev-postgres@{DB}/lugnare_test"
READONLY = f"postgresql://lugnare_readonly:dev-readonly@{DB}/lugnare_test"


async def _sql(url: str, query: str, *params: object) -> list[tuple[Any, ...]]:
    async with await psycopg.AsyncConnection.connect(url) as conn:
        cur = await conn.execute(query, params)  # type: ignore[arg-type]
        return await cur.fetchall() if cur.description else []


async def _admin(client: httpx.AsyncClient, mailer: FakeMailer, *, passkey: bool = True) -> dict[str, Any]:
    session = await login(client, mailer, "admin@example.se")
    await _sql(SUPERUSER, "update auth.users set role = 'admin' where id = %s", session["user_id"])
    if passkey:
        # Inloggning med passkey testas i test_passkeys.py. Här räcker en session som är märkt så.
        await _sql(
            SUPERUSER,
            "update auth.sessions set auth_method = 'passkey' where user_id = %s",
            session["user_id"],
        )
    return session


async def test_regular_user_gets_403(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    await login(client, mailer, "a@example.se")
    for path in ("/api/admin/stats", "/api/admin/content"):
        assert (await client.get(path)).status_code == 403


async def test_admin_without_passkey_gets_403(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    await _admin(client, mailer, passkey=False)
    r = await client.get("/api/admin/stats")
    assert r.status_code == 403
    assert "passkey" in r.json()["detail"]


async def test_admin_requires_login(client: httpx.AsyncClient) -> None:
    assert (await client.get("/api/admin/stats")).status_code == 401


async def test_stats_are_aggregated_and_small_groups_hidden(
    client: httpx.AsyncClient, mailer: FakeMailer
) -> None:
    for i in range(5):
        s = await login(client, mailer, f"u{i}@example.se")
        await onboard(client, s)
    for i in range(2):
        s = await login(client, mailer, f"u{i}@example.se")
        r = await client.post("/api/journal", json={"intensity": 3, "topic": "Hemlig text"}, headers=csrf(s))
        assert r.status_code == 201

    await _admin(client, mailer)
    r = await client.get("/api/admin/stats")
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["users"]["total"] == 5
    assert data["users"]["consented"] == 5
    assert data["users"]["onboarded"] == 5
    assert data["assessments_30d"] == {"gad7:onboarding": 5}
    assert data["journal_users_7d"] is None  # två användare: för få för att visa
    assert data["users"]["reminders_on"] == 0

    text = r.text
    for secret in ("Hemlig text", "example.se", "answers"):
        assert secret not in text
    (audited,) = await _sql(
        SUPERUSER, "select count(*) from app.audit_log where action = 'admin.stats.viewed'"
    )
    assert audited == (1,)


async def test_content_versions_flag_phq9_for_validation(
    client: httpx.AsyncClient, mailer: FakeMailer
) -> None:
    await _admin(client, mailer)
    rows = (await client.get("/api/admin/content")).json()
    phq9 = next(r for r in rows if r["file"] == "instruments/phq9.sv.json")
    assert phq9["status"] == "NEEDS_VALIDATION"
    assert phq9["warning"]
    gad7 = next(r for r in rows if r["file"] == "instruments/gad7.sv.json")
    assert gad7["warning"] is None


@pytest.mark.parametrize(
    "query",
    [
        "select payload from app.journal_entries",
        "select payload from app.assessments",
        "select payload from app.profiles",
        "select payload from app.relapse_plans",
        "select payload from app.exercise_entries",
        "select payload from app.drafts",
        "select wrapped_dek from app.user_keys",
        "select email from auth.users",
        "select * from auth.sessions",
        "select * from auth.passkeys",
    ],
)
async def test_readonly_role_cannot_read_health_data_or_identities(
    client: httpx.AsyncClient, mailer: FakeMailer, query: str
) -> None:
    s = await login(client, mailer, "a@example.se")
    await onboard(client, s)
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        await _sql(READONLY, query)


async def test_readonly_role_cannot_write(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    s = await login(client, mailer, "a@example.se")
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        await _sql(READONLY, "update auth.users set role = 'admin' where id = %s", s["user_id"])


async def test_promote_cli_sets_role(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    from lugnare_api.admin.__main__ import set_role

    s = await login(client, mailer, "a@example.se")
    assert await set_role("A@Example.se", "admin") is True
    assert await _sql(SUPERUSER, "select role from auth.users where id = %s", s["user_id"]) == [("admin",)]
    assert await set_role("finns-inte@example.se", "admin") is False
