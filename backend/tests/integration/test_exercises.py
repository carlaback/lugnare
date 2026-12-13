"""Övningarnas sparade poster, spärren för skriven oroexponering (SR-005) och orostiden."""

from datetime import timedelta
from uuid import UUID, uuid4

import httpx
import pytest

from lugnare_api.api import base
from lugnare_api.api import exercises as exercises_api
from tests.conftest import ORIGIN, FakeMailer
from tests.helpers import consent, csrf, login, onboard

pytestmark = pytest.mark.integration


async def test_problem_solving_crud(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await consent(client, session)
    h = csrf(session)
    r = await client.post(
        "/api/exercises/problem/entries", json={"problem": "Räkningen", "goal": "Betald"}, headers=h
    )
    assert r.status_code == 201
    entry = r.json()
    assert entry["data"]["problem"] == "Räkningen"

    r = await client.patch(
        f"/api/exercises/problem/entries/{entry['id']}", json={"first_step": "Logga in i banken"}, headers=h
    )
    assert r.json()["data"] == {**entry["data"], "first_step": "Logga in i banken"}

    assert [e["id"] for e in (await client.get("/api/exercises/problem/entries")).json()] == [entry["id"]]
    # Fel övning för id:t ger 404.
    assert (
        await client.delete(f"/api/exercises/osakerhet/entries/{entry['id']}", headers=h)
    ).status_code == 404
    assert (
        await client.delete(f"/api/exercises/problem/entries/{entry['id']}", headers=h)
    ).status_code == 204
    assert (await client.get("/api/exercises/problem/entries")).json() == []


@pytest.mark.parametrize(
    ("key", "body"),
    [
        ("osakerhet", {"situation": "Mejl", "confidence": 101}),
        ("osakerhet", {"confidence": 50}),
        ("problem", {"problem": "x" * 501}),
        ("okand", {}),
    ],
)
async def test_validation(
    client: httpx.AsyncClient, mailer: FakeMailer, key: str, body: dict[str, object]
) -> None:
    session = await login(client, mailer, "a@example.se")
    await consent(client, session)
    assert (
        await client.post(f"/api/exercises/{key}/entries", json=body, headers=csrf(session))
    ).status_code == 422


async def test_uncertainty_outcome_filled_in_later(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await consent(client, session)
    h = csrf(session)
    body = {
        "situation": "Skicka mejl",
        "dropped": "Läsa tre gånger",
        "prediction": "Kunden blir arg",
        "confidence": 70,
    }
    entry = (await client.post("/api/exercises/osakerhet/entries", json=body, headers=h)).json()
    assert entry["data"]["outcome"] is None
    r = await client.patch(
        f"/api/exercises/osakerhet/entries/{entry['id']}", json={"outcome": "Inget hände"}, headers=h
    )
    assert r.json()["data"]["outcome"] == "Inget hände"


async def test_entries_are_private(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    a = await login(client, mailer, "a@example.se")
    await consent(client, a)
    entry = (
        await client.post("/api/exercises/problem/entries", json={"problem": "A"}, headers=csrf(a))
    ).json()
    async with httpx.AsyncClient(
        transport=client._transport, base_url=ORIGIN, headers={"Origin": ORIGIN}
    ) as other:
        b = await login(other, mailer, "b@example.se")
        await consent(other, b)
        assert (await other.get("/api/exercises/problem/entries")).json() == []
        url = f"/api/exercises/problem/entries/{entry['id']}"
        assert (await other.patch(url, json={"problem": "B"}, headers=csrf(b))).status_code == 404
        assert (await other.delete(url, headers=csrf(b))).status_code == 404


async def test_exposure_requires_warning_and_recent_gad7(
    client: httpx.AsyncClient, mailer: FakeMailer, monkeypatch: pytest.MonkeyPatch
) -> None:
    session = await login(client, mailer, "a@example.se")
    await consent(client, session)
    h = csrf(session)
    body = {"scenario": "Jag sitter i köket när telefonen ringer …", "before": 7}

    check = (await client.get("/api/exercises/exponering/check")).json()
    assert check == {
        "rule_id": "SR-005",
        "allowed": False,
        "needs_warning_ack": True,
        "needs_recent_gad7": True,
    }
    assert (await client.post("/api/exercises/exponering/entries", json=body, headers=h)).status_code == 409

    check = (await client.post("/api/exercises/exponering/ack", headers=h)).json()
    assert check["needs_warning_ack"] is False
    assert check["allowed"] is False  # ingen GAD-7 än
    await client.post(
        "/api/assessments", json={"instrument": "gad7", "answers": [1] * 7, "function": 0}, headers=h
    )
    assert (await client.get("/api/exercises/exponering/check")).json()["allowed"] is True

    entry = (await client.post("/api/exercises/exponering/entries", json=body, headers=h)).json()
    r = await client.patch(
        f"/api/exercises/exponering/entries/{entry['id']}", json={"after": 3, "minutes": 25}, headers=h
    )
    assert (r.json()["data"]["before"], r.json()["data"]["after"]) == (7, 3)

    # Efter 8 dagar utan ny GAD-7 är övningen spärrad igen.
    later = base.today() + timedelta(days=8)
    monkeypatch.setattr(exercises_api, "today", lambda: later)
    assert (await client.get("/api/exercises/exponering/check")).json()["needs_recent_gad7"] is True
    assert (await client.post("/api/exercises/exponering/entries", json=body, headers=h)).status_code == 409


async def test_worry_time_log_counts_for_today(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    """Orostiden räknas som gjord idag när övningen loggas (nästa steg, vecka 2 och framåt)."""
    from lugnare_api.api.base import health_tx, today
    from lugnare_api.api.state import exercise_done_on
    from lugnare_api.auth.sessions import CurrentSession

    session = await login(client, mailer, "a@example.se")
    await onboard(client, session)
    current = CurrentSession(
        session_id=uuid4(),
        user_id=UUID(session["user_id"]),
        email="a@example.se",
        role="user",
        auth_method="magic_link",
    )
    async with health_tx(current) as u:
        assert await exercise_done_on(u, "orostid", today()) is False
    r = await client.post("/api/exercises/orostid/log", json={"duration_s": 1200}, headers=csrf(session))
    assert r.status_code == 201
    async with health_tx(current) as u:
        assert await exercise_done_on(u, "orostid", today()) is True
