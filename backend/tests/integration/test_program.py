"""Programmet, läsposition, uppgifter och nästa steg på Hem."""

import httpx
import pytest

from tests.conftest import FakeMailer
from tests.helpers import csrf, login, onboard

pytestmark = pytest.mark.integration


async def test_program_week_one(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await onboard(client, session)
    program = (await client.get("/api/program")).json()
    assert program["has_program"] is True
    assert program["week"] == 1
    week1 = program["weeks"][0]
    assert week1["open"] is True
    assert [i["key"] for i in week1["items"] if i["kind"] == "lesson"] == ["worry-1-1", "worry-1-2"]
    # Mätningen i välkomstflödet räknas som veckans mätning.
    assert next(i for i in week1["items"] if i["key"] == "worry-1-gad7")["done"] is True
    assert program["weeks"][1]["open"] is False


async def test_theme_without_program(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await onboard(client, session, themes=["panic"])
    assert (await client.get("/api/program")).json() == {
        "has_program": False,
        "key": None,
        "title": None,
        "week": None,
        "weeks": [],
    }
    home = (await client.get("/api/home")).json()
    assert home["week"] is None
    assert home["next_step"]["kind"] == "journal"


async def test_lesson_progress(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await onboard(client, session)
    h = csrf(session)
    assert (await client.get("/api/lessons/worry-1-1/progress")).json() == {"position": 0, "completed": False}
    r = await client.put("/api/lessons/worry-1-1/progress", json={"position": 3}, headers=h)
    assert r.json() == {"position": 3, "completed": False}
    r = await client.put(
        "/api/lessons/worry-1-1/progress", json={"position": 99, "completed": True}, headers=h
    )
    assert r.json() == {"position": 5, "completed": True}  # begränsas till antalet kort
    # En läst lektion förblir läst när den läses igen.
    r = await client.put("/api/lessons/worry-1-1/progress", json={"position": 0}, headers=h)
    assert r.json() == {"position": 0, "completed": True}
    # Lektioner i stängda veckor eller som inte finns går inte att öppna.
    assert (await client.get("/api/lessons/worry-2-1/progress")).status_code == 404
    assert (await client.get("/api/lessons/okand/progress")).status_code == 404


async def test_tasks(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await onboard(client, session)
    h = csrf(session)
    r = await client.put("/api/tasks/worry-1-log", json={"done": True}, headers=h)
    items = r.json()["weeks"][0]["items"]
    assert next(i for i in items if i["key"] == "worry-1-log")["done"] is True
    r = await client.put("/api/tasks/worry-1-log", json={"done": False}, headers=h)
    assert next(i for i in r.json()["weeks"][0]["items"] if i["key"] == "worry-1-log")["done"] is False
    assert (await client.put("/api/tasks/worry-2-sort", json={"done": True}, headers=h)).status_code == 404
    assert (await client.put("/api/tasks/okand", json={"done": True}, headers=h)).status_code == 404


async def test_home_next_step_order(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await onboard(client, session)
    h = csrf(session)

    home = (await client.get("/api/home")).json()
    assert home["name"] == "Sam"
    assert home["next_step"] == {
        "kind": "lesson",
        "key": "worry-1-1",
        "link": "/lektion/worry-1-1",
        "title": "Vad oro är",
        "minutes": 4,
    }
    assert home["latest_gad7"]["total"] == 7
    assert home["latest_gad7"]["change"] is None

    for key in ("worry-1-1", "worry-1-2"):
        await client.put(f"/api/lessons/{key}/progress", json={"position": 5, "completed": True}, headers=h)
    assert (await client.get("/api/home")).json()["next_step"]["kind"] == "journal"  # GAD-7 är låst

    await client.post("/api/journal", json={"intensity": 5}, headers=h)
    home = (await client.get("/api/home")).json()
    assert home["logged_today"] is True
    assert (home["next_step"]["kind"], home["next_step"]["key"]) == ("task", "worry-1-log")

    for key in ("worry-1-log", "worry-1-relax"):
        await client.put(f"/api/tasks/{key}", json={"done": True}, headers=h)
    assert (await client.get("/api/home")).json()["next_step"]["kind"] == "done"


async def test_exercise_log(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await onboard(client, session)
    r = await client.post("/api/exercises/breathing/log", json={"duration_s": 180}, headers=csrf(session))
    assert r.status_code == 201
