"""Hela programmet: veckorna öppnas efter lästa lektioner och 7 dagar, och återfallsplanen."""

import os
from datetime import timedelta

import httpx
import psycopg
import pytest

from lugnare_api.api import base, state
from tests.conftest import FakeMailer
from tests.helpers import csrf, login, onboard

pytestmark = pytest.mark.integration

DB = os.environ.get("TEST_DB_HOST", "localhost:5433")
APP = f"postgresql://lugnare_app:dev-app@{DB}/lugnare_test"


async def read_week(client: httpx.AsyncClient, h: dict[str, str], n: int) -> None:
    program = (await client.get("/api/program")).json()
    for item in program["weeks"][n - 1]["items"]:
        if item["kind"] == "lesson":
            r = await client.put(
                f"/api/lessons/{item['key']}/progress", json={"position": 9, "completed": True}, headers=h
            )
            assert r.status_code == 200, item["key"]


async def test_weeks_open_one_at_a_time(
    client: httpx.AsyncClient, mailer: FakeMailer, monkeypatch: pytest.MonkeyPatch
) -> None:
    session = await login(client, mailer, "a@example.se")
    await onboard(client, session)
    h = csrf(session)
    start = base.today()

    def at(days: int) -> None:
        monkeypatch.setattr(state, "today", lambda: start + timedelta(days=days))

    # Alla fyra veckor har två skrivna lektioner.
    program = (await client.get("/api/program")).json()
    assert [len([i for i in w["items"] if i["kind"] == "lesson"]) for w in program["weeks"]] == [2, 2, 2, 2]

    # Lästa lektioner räcker inte, det måste också ha gått 7 dagar.
    await read_week(client, h, 1)
    program = (await client.get("/api/program")).json()
    assert program["weeks"][0]["done"] is True
    assert program["weeks"][1]["open"] is False
    assert (await client.get("/api/lessons/worry-2-1/progress")).status_code == 404

    at(7)
    program = (await client.get("/api/program")).json()
    assert program["week"] == 2
    assert (await client.get("/api/lessons/worry-2-1/progress")).status_code == 200
    home = (await client.get("/api/home")).json()
    assert home["next_step"]["key"] == "worry-2-1"

    # 7 dagar räcker inte heller utan lästa lektioner.
    at(14)
    assert (await client.get("/api/program")).json()["week"] == 2
    await read_week(client, h, 2)
    assert (await client.get("/api/program")).json()["week"] == 3

    await read_week(client, h, 3)
    at(21)
    program = (await client.get("/api/program")).json()
    assert program["week"] == 4
    assert [w["open"] for w in program["weeks"]] == [True, True, True, True]


async def test_relapse_plan(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await onboard(client, session)
    h = csrf(session)
    assert (await client.get("/api/plan")).json() == {
        "signs": "",
        "tools": "",
        "actions": "",
        "updated_at": None,
    }

    body = {"signs": "Sover sämre", "tools": "Orostid och experiment", "actions": "Börjar om med orostiden"}
    r = await client.put("/api/plan", json=body, headers=h)
    assert r.status_code == 200
    saved = (await client.get("/api/plan")).json()
    assert {k: saved[k] for k in body} == body
    assert saved["updated_at"] is not None

    # Uppgiften i vecka 4 blir klar när planen finns.
    program = (await client.get("/api/program")).json()
    task = next(i for i in program["weeks"][3]["items"] if i["key"] == "worry-4-plan")
    assert task["done"] is True

    # Databasen ser bara chiffertext.
    async with await psycopg.AsyncConnection.connect(APP) as conn, conn.transaction():
        await conn.execute("select set_config('app.user_id', %s, true)", (session["user_id"],))
        (payload,) = await (await conn.execute("select payload from app.relapse_plans")).fetchone()  # type: ignore[misc]
    assert b"Sover" not in payload

    assert (await client.put("/api/plan", json={"signs": "x" * 2001}, headers=h)).status_code == 422
