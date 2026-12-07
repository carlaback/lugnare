"""Dagboken och utkasten, med åtkomstkontroll mellan användare."""

import httpx
import pytest

from tests.conftest import ORIGIN, FakeMailer
from tests.helpers import consent, csrf, login

pytestmark = pytest.mark.integration


async def test_create_list_update_delete(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await consent(client, session)
    h = csrf(session)
    r = await client.post(
        "/api/journal",
        json={"intensity": 7, "topic": "Mejlet till chefen", "action": "Läste om det"},
        headers=h,
    )
    assert r.status_code == 201
    entry = r.json()
    assert entry["intensity"] == 7
    assert entry["kind"] is None

    r = await client.patch(
        f"/api/journal/{entry['id']}", json={"kind": "hypothetical", "postponed": True}, headers=h
    )
    assert r.json()["kind"] == "hypothetical"
    assert r.json()["postponed"] is True
    assert r.json()["topic"] == "Mejlet till chefen"

    assert [e["id"] for e in (await client.get("/api/journal")).json()] == [entry["id"]]
    summary = (await client.get("/api/journal/summary")).json()
    assert len(summary["days"]) == 14
    assert summary["days"][-1] == {"date": summary["days"][-1]["date"], "count": 1, "mean": 7.0}
    assert (summary["practical"], summary["hypothetical"]) == (0, 1)

    assert (await client.delete(f"/api/journal/{entry['id']}", headers=h)).status_code == 204
    assert (await client.get("/api/journal")).json() == []
    assert (await client.delete(f"/api/journal/{entry['id']}", headers=h)).status_code == 404


@pytest.mark.parametrize(
    "body",
    [
        {"intensity": 11},
        {"intensity": -1},
        {"intensity": 5, "topic": "x" * 201},
        {"intensity": 5, "kind": "x"},
    ],
)
async def test_journal_validation(
    client: httpx.AsyncClient, mailer: FakeMailer, body: dict[str, object]
) -> None:
    session = await login(client, mailer, "a@example.se")
    await consent(client, session)
    assert (await client.post("/api/journal", json=body, headers=csrf(session))).status_code == 422


async def test_other_users_entry_is_invisible(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    """IDOR: B känner till id:t på A:s anteckning men kan varken läsa, ändra eller radera den."""
    a = await login(client, mailer, "a@example.se")
    await consent(client, a)
    entry = (
        await client.post("/api/journal", json={"intensity": 4, "topic": "A:s oro"}, headers=csrf(a))
    ).json()

    async with httpx.AsyncClient(
        transport=client._transport, base_url=ORIGIN, headers={"Origin": ORIGIN}
    ) as other:
        b = await login(other, mailer, "b@example.se")
        await consent(other, b)
        assert (await other.get("/api/journal")).json() == []
        r = await other.patch(f"/api/journal/{entry['id']}", json={"intensity": 0}, headers=csrf(b))
        assert r.status_code == 404
        assert (await other.delete(f"/api/journal/{entry['id']}", headers=csrf(b))).status_code == 404

    assert (await client.get("/api/journal")).json()[0]["intensity"] == 4


async def test_drafts(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await consent(client, session)
    h = csrf(session)
    assert (await client.get("/api/drafts/gad7")).json() == {"data": None}
    assert (
        await client.put("/api/drafts/gad7", json={"data": {"answers": [1, 2]}}, headers=h)
    ).status_code == 204
    assert (
        await client.put("/api/drafts/gad7", json={"data": {"answers": [1, 2, 3]}}, headers=h)
    ).status_code == 204
    assert (await client.get("/api/drafts/gad7")).json() == {"data": {"answers": [1, 2, 3]}}
    big = {"text": "x" * 9000}
    assert (await client.put("/api/drafts/gad7", json={"data": big}, headers=h)).status_code == 413
    assert (await client.put("/api/drafts/Ogiltig nyckel", json={"data": {}}, headers=h)).status_code == 422
    # Utkastet raderas när formuläret skickas.
    await client.post(
        "/api/assessments", json={"instrument": "gad7", "answers": [0] * 7, "function": 0}, headers=h
    )
    assert (await client.get("/api/drafts/gad7")).json() == {"data": None}
