"""Innehåll från content/. Samma filer läses av frontend, så att texterna bara finns på ett ställe.

Filerna valideras med Pydantic när de läses första gången. Ett fel i innehållet stoppar
alltså appen vid start i stället för att visa trasiga sidor (testas i test_content.py).
"""

import json
from functools import lru_cache
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from .config import get_settings


def _read(path: str) -> str:
    return (get_settings().content_dir / path).read_text(encoding="utf-8")


class Theme(BaseModel):
    key: str
    title: str
    description: str
    program: str | None


class Themes(BaseModel):
    version: str
    themes: list[Theme]

    @property
    def keys(self) -> set[str]:
        return {t.key for t in self.themes}


class FunctionQuestion(BaseModel):
    question: str
    options: list[str] = Field(min_length=4, max_length=4)


class Instrument(BaseModel):
    key: Literal["gad7", "phq9"]
    version: str
    status: Literal["VALIDATED", "NEEDS_VALIDATION"]
    items: list[str]
    options: list[str] = Field(min_length=4, max_length=4)
    function: FunctionQuestion | None = None
    bands: list[int]
    max: int


class Task(BaseModel):
    key: str
    type: Literal["read", "practice", "log", "measure", "write"]
    title: str
    link: str
    auto: Literal["gad7", "plan"] | None = None  # klar automatiskt när användaren gjort det


class Week(BaseModel):
    n: int = Field(ge=1)
    title: str
    goal: str
    lessons: list[str]
    tasks: list[Task]
    exercises: list[str] = []


class Program(BaseModel):
    key: str
    theme: str
    version: str
    title: str
    weeks: list[Week]

    def week(self, n: int) -> Week:
        return self.weeks[n - 1]


class Block(BaseModel):
    type: Literal["p", "list", "note"]
    text: str | None = None
    items: list[str] | None = None


class Card(BaseModel):
    title: str
    blocks: list[Block]


class Lesson(BaseModel):
    key: str
    version: str
    status: Literal["UTKAST", "PUBLICERAD"]
    reviewedBy: str | None
    reviewedAt: str | None
    title: str
    minutes: int = Field(ge=1, le=5)  # låg ork: högst 5 minuter per lektion
    summary: list[str] = Field(min_length=1, max_length=3)  # "Kort sagt": högst tre meningar
    cards: list[Card] = Field(min_length=1)
    readMore: list[Card] = []

    @field_validator("reviewedBy")
    @classmethod
    def _published_needs_review(cls, value: str | None, info: object) -> str | None:
        data = getattr(info, "data", {})
        if data.get("status") == "PUBLICERAD" and not value:
            raise ValueError("En publicerad lektion måste vara granskad (reviewedBy)")
        return value


@lru_cache
def themes() -> Themes:
    return Themes.model_validate_json(_read("themes/themes.sv.json"))


@lru_cache
def instrument(key: Literal["gad7", "phq9"]) -> Instrument:
    return Instrument.model_validate_json(_read(f"instruments/{key}.sv.json"))


@lru_cache
def program(key: str) -> Program:
    return Program.model_validate_json(_read(f"program/{key}.sv.json"))


@lru_cache
def lesson(key: str) -> Lesson | None:
    path = get_settings().content_dir / "lessons" / f"{key}.sv.json"
    if not path.is_file():
        return None  # lektionen är inte skriven än (vecka 2–4 kommer i milstolpe 3)
    return Lesson.model_validate(json.loads(path.read_text(encoding="utf-8")))


class Evidence(BaseModel):
    level: str
    note: str


class Exercise(BaseModel):
    key: str
    title: str
    group: Literal["oro", "kropp", "nar", "exp", "tanke"]
    forNow: bool
    minutes: str
    tool: (
        Literal[
            "breath",
            "worry",
            "sort",
            "problem",
            "timer",
            "relax",
            "quick",
            "uncertainty",
            "exposure",
            "defuse",
            "ground",
        ]
        | None
    )
    timer: list[int] | None = None
    themes: list[str] = Field(min_length=1)
    evidence: Evidence
    whenHelps: str
    why: str
    how: list[str] = Field(min_length=1)
    warning: str | None
    audio: str | None
    sources: list[str] = Field(min_length=1)


class Exercises(BaseModel):
    version: str
    groups: dict[str, str]
    exercises: list[Exercise]

    def get(self, key: str) -> Exercise | None:
        return next((e for e in self.exercises if e.key == key), None)


@lru_cache
def exercises() -> Exercises:
    return Exercises.model_validate_json(_read("exercises/exercises.sv.json"))
