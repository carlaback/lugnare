"""Mina uppgifter: export, radering med crypto-shredding och påminnelser."""

import os
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

import httpx
import psycopg
import pytest

from tests.conftest import FakeMailer
from tests.helpers import csrf, login, onboard

pytestmark = pytest.mark.integration

# Superanvändaren i den lokala testdatabasen (docker-compose.yml). Bara den ser alla
# rader trots FORCE RLS, och testerna behöver se vad som finns kvar efter radering.
SUPERUSER = (
    f"postgresql://postgres:dev-postgres@{os.environ.get('TEST_DB_HOST', 'localhost:5433')}/lugnare_test"
)
USER_TABLES = (
    "app.user_keys",
    "app.profiles",
    "app.settings",
    "app.assessments",
    "app.journal_entries",
    "app.lesson_progress",
    "app.task_progress",
    "app.exercise_logs",
    "app.exercise_entries",
    "app.relapse_plans",
    "app.drafts",
    "app.consents",
    "auth.sessions",
    "auth.passkeys",
    "auth.reminders",
)
# Tabellerna som _fill skriver till.
FILLED = {
    "app.user_keys",
    "app.profiles",
    "app.assessments",
    "app.journal_entries",
    "app.relapse_plans",
    "app.drafts",
    "app.consents",
    "auth.sessions",
    "auth.reminders",
}


async def _as_superuser(query: str, *params: object) -> list[tuple[Any, ...]]:
    async with await psycopg.AsyncConnection.connect(SUPERUSER) as conn:
        cur = await conn.execute(query, params)  # type: ignore[arg-type]
        return await cur.fetchall() if cur.description else []


async def _rows_for(user_id: str) -> dict[str, int]:
    counts = {}
    for table in USER_TABLES:
        ((n,),) = await _as_superuser(f"select count(*) from {table} where user_id = %s", user_id)  # noqa: S608
        counts[table] = n
    return counts


async def _fill(client: httpx.AsyncClient, session: dict[str, Any]) -> None:
    h = csrf(session)
    await onboard(client, session)
    await client.patch("/api/profile", json={"goal": "Sova hela natten"}, headers=h)
    r = await client.post("/api/journal", json={"intensity": 6, "topic": "Oro om räkningen"}, headers=h)
    assert r.status_code == 201, r.text
    r = await client.put(
        "/api/plan", json={"signs": "Sover dåligt", "tools": "Orostid", "actions": "Ringer en vän"}, headers=h
    )
    assert r.status_code == 200, r.text
    r = await client.put("/api/drafts/journal.new", json={"data": {"topic": "Halvskrivet"}}, headers=h)
    assert r.status_code == 204, r.text
    r = await client.put("/api/me/reminders", json={"enabled": True, "send_time": "08:30"}, headers=h)
    assert r.status_code == 200, r.text


# --- Export -------------------------------------------------------------------


async def test_export_contains_all_own_data_decrypted(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await _fill(client, session)

    r = await client.get("/api/me/export")
    assert r.status_code == 200, r.text
    assert r.headers["content-disposition"].startswith('attachment; filename="lugnare-')
    assert "no-store" in r.headers.get("cache-control", "")
    data = r.json()
    assert data["format"] == "lugnare-export"
    assert data["account"]["email"] == "a@example.se"
    assert data["profile"]["name"] == "Sam"
    assert data["profile"]["goal"] == "Sova hela natten"
    assert data["profile"]["themes"] == ["worry"]
    assert [c["action"] for c in data["consents"]] == ["granted", "granted"]
    (gad,) = data["assessments"]
    assert gad["instrument"] == "gad7"
    assert gad["answers"] == [1] * 7
    assert gad["score"] == 7
    (entry,) = data["journal"]
    assert entry["topic"] == "Oro om räkningen"
    assert entry["intensity"] == 6
    assert data["relapse_plan"]["actions"] == "Ringer en vän"
    assert data["drafts"] == [
        {
            "key": "journal.new",
            "updated_at": data["drafts"][0]["updated_at"],
            "data": {"topic": "Halvskrivet"},
        }
    ]
    assert data["reminders"] == {"enabled": True, "send_time": "08:30"}
    assert "settings" in data  # null tills användaren har ändrat en inställning

    (audited,) = await _as_superuser("select count(*) from app.audit_log where action = 'data.exported'")
    assert audited == (1,)


async def test_export_never_contains_other_users_data(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    other = await login(client, mailer, "b@example.se")
    await _fill(client, other)
    session = await login(client, mailer, "a@example.se")
    await onboard(client, session)

    text = (await client.get("/api/me/export")).text
    assert "b@example.se" not in text
    assert "räkningen" not in text
    assert "Ringer en vän" not in text


async def test_export_works_after_consent_is_revoked(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await _fill(client, session)
    r = await client.post("/api/consent/revoke", json={"kind": "health_data_art9"}, headers=csrf(session))
    assert r.status_code == 200
    assert (await client.get("/api/journal")).status_code == 403

    data = (await client.get("/api/me/export")).json()
    assert data["journal"][0]["topic"] == "Oro om räkningen"
    assert data["consents"][-1]["action"] == "revoked"


async def test_export_requires_login(client: httpx.AsyncClient) -> None:
    assert (await client.get("/api/me/export")).status_code == 401


# --- Radering -----------------------------------------------------------------


async def test_delete_requires_explicit_confirmation(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    r = await client.request("DELETE", "/api/me", json={"confirm": False}, headers=csrf(session))
    assert r.status_code == 422
    r = await client.request("DELETE", "/api/me", json={"confirm": True})
    assert r.status_code == 403  # CSRF


async def test_delete_removes_everything_and_ends_session(
    client: httpx.AsyncClient, mailer: FakeMailer
) -> None:
    other = await login(client, mailer, "b@example.se")
    await _fill(client, other)
    session = await login(client, mailer, "a@example.se")
    await _fill(client, session)
    uid = session["user_id"]
    filled = {t for t, n in (await _rows_for(uid)).items() if n > 0}
    assert filled >= FILLED

    r = await client.request("DELETE", "/api/me", json={"confirm": True}, headers=csrf(session))
    assert r.status_code == 204
    assert 'lugnare_session=""' in r.headers.get("set-cookie", "")

    assert set((await _rows_for(uid)).values()) == {0}
    assert await _as_superuser("select 1 from auth.users where id = %s", uid) == []
    assert (await client.get("/api/auth/session")).status_code == 401
    (deleted,) = await _as_superuser("select count(*) from app.audit_log where action = 'account.deleted'")
    assert deleted == (1,)

    # Den andra användaren påverkas inte.
    assert all(
        n > 0
        for t, n in (await _rows_for(other["user_id"])).items()
        if t in ("app.user_keys", "app.journal_entries", "app.relapse_plans")
    )


async def test_same_email_after_deletion_starts_empty(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await _fill(client, session)
    await client.request("DELETE", "/api/me", json={"confirm": True}, headers=csrf(session))

    again = await login(client, mailer, "a@example.se")
    assert again["user_id"] != session["user_id"]
    data = (await client.get("/api/me/export")).json()
    assert data["journal"] == []
    assert data["assessments"] == []
    assert data["consents"] == []


async def test_key_is_shredded_first_so_a_halted_deletion_leaves_nothing_readable(
    client: httpx.AsyncClient, mailer: FakeMailer, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Om radering stoppas efter att nyckeln är borta går den gamla datan inte att läsa."""
    from lugnare_api.api import account

    session = await login(client, mailer, "a@example.se")
    await _fill(client, session)
    uid = session["user_id"]

    real_auth_tx = account.auth_tx

    def broken_auth_tx() -> Any:
        raise RuntimeError("avbrott mitt i raderingen")

    monkeypatch.setattr(account, "auth_tx", broken_auth_tx)
    with pytest.raises(RuntimeError):
        await client.request("DELETE", "/api/me", json={"confirm": True}, headers=csrf(session))
    monkeypatch.setattr(account, "auth_tx", real_auth_tx)

    counts = await _rows_for(uid)
    assert counts["app.user_keys"] == 0  # nyckeln är förstörd
    assert counts["app.journal_entries"] == 1  # chiffertexten finns kvar men går inte att läsa
    r = await client.get("/api/journal")
    assert r.status_code == 500

    # Användaren kan radera klart.
    r = await client.request("DELETE", "/api/me", json={"confirm": True}, headers=csrf(session))
    assert r.status_code == 204
    assert set((await _rows_for(uid)).values()) == {0}


# --- Påminnelser --------------------------------------------------------------


async def test_reminders_are_off_by_default_and_can_be_turned_on(
    client: httpx.AsyncClient, mailer: FakeMailer
) -> None:
    session = await login(client, mailer, "a@example.se")
    assert (await client.get("/api/me/reminders")).json() == {"enabled": False, "send_time": "09:00:00"}
    r = await client.put(
        "/api/me/reminders", json={"enabled": True, "send_time": "07:45"}, headers=csrf(session)
    )
    assert r.status_code == 200
    assert (await client.get("/api/me/reminders")).json() == {"enabled": True, "send_time": "07:45:00"}


async def test_revoking_consent_turns_reminders_off(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await _fill(client, session)
    await client.post("/api/consent/revoke", json={"kind": "health_data_art9"}, headers=csrf(session))
    assert (await client.get("/api/me/reminders")).json()["enabled"] is False


def _at(hour: int, minute: int) -> datetime:
    return datetime.now(ZoneInfo("Europe/Stockholm")).replace(
        hour=hour, minute=minute, second=0, microsecond=0
    )


async def test_reminder_is_sent_once_a_day_within_the_hour(
    client: httpx.AsyncClient, mailer: FakeMailer
) -> None:
    from lugnare_api.reminders import send_due

    session = await login(client, mailer, "a@example.se")
    await client.put("/api/me/reminders", json={"enabled": True, "send_time": "08:30"}, headers=csrf(session))
    off = await login(client, mailer, "b@example.se")
    await client.put("/api/me/reminders", json={"enabled": False, "send_time": "08:30"}, headers=csrf(off))
    out = FakeMailer()

    assert await send_due(out, _at(8, 0)) == 0  # för tidigt
    assert await send_due(out, _at(8, 31)) == 1
    assert await send_due(out, _at(8, 45)) == 0  # redan skickat i dag
    assert [to for to, _, _ in out.sent] == ["a@example.se"]

    _, subject, body = out.sent[0]
    assert subject == "Dags för din stund i Lugnare"
    for word in ("oro", "ångest", "mår", "GAD", "dagbok", "övning", "program"):
        assert word.lower() not in (subject + body).lower()


async def test_reminder_is_not_sent_when_turned_on_after_the_window(
    client: httpx.AsyncClient, mailer: FakeMailer
) -> None:
    from lugnare_api.reminders import send_due

    session = await login(client, mailer, "a@example.se")
    await client.put("/api/me/reminders", json={"enabled": True, "send_time": "09:00"}, headers=csrf(session))
    out = FakeMailer()
    assert await send_due(out, _at(15, 0)) == 0
    assert out.sent == []
