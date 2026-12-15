"""Gemensamma fixturer. Integrationstester kör mot databasen lugnare_test
(migrerad med alembic) med samma roller som i produktion."""

import os
from collections.abc import AsyncIterator
from dataclasses import dataclass, field

import pytest

TEST_DB = os.environ.get("TEST_DB_HOST", "localhost:5433")
os.environ.update(
    {
        "APP_ENV": "test",
        "PUBLIC_URL": "http://localhost:5173",
        "SECRET_KEY": "test-secret-key-0123456789abcdefghijklmn",
        "PSEUDONYM_KEY": "test-pseudonym-key-0123456789abcdefghijk",
        "DATABASE_URL_APP": f"postgresql://lugnare_app:dev-app@{TEST_DB}/lugnare_test",
        "DATABASE_URL_AUTH": f"postgresql://lugnare_auth:dev-auth@{TEST_DB}/lugnare_test",
        "DATABASE_URL_READONLY": f"postgresql://lugnare_readonly:dev-readonly@{TEST_DB}/lugnare_test",
        "TEST_DATABASE_URL_MIGRATOR": f"postgresql://lugnare_migrator:dev-migrator@{TEST_DB}/lugnare_test",
        "TRUSTED_IP_HEADER": "",
        "KMS_PROVIDER": "local",
        "LOCAL_KEK": "dGVzdC1rZWstMDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY=",  # 32 byte, bara för test
    }
)

ORIGIN = "http://localhost:5173"


@dataclass
class FakeMailer:
    sent: list[tuple[str, str, str]] = field(default_factory=list)

    async def send(self, to: str, subject: str, body: str) -> None:
        self.sent.append((to, subject, body))

    def last_token(self) -> str:
        body = self.sent[-1][2]
        return body.split("#token=")[1].split()[0]


@pytest.fixture
def mailer() -> FakeMailer:
    return FakeMailer()


@pytest.fixture
async def client(mailer: FakeMailer, clean_db: None) -> AsyncIterator["object"]:
    import httpx

    from lugnare_api.auth.router import get_mailer
    from lugnare_api.main import app

    app.dependency_overrides[get_mailer] = lambda: mailer
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url=ORIGIN, headers={"Origin": ORIGIN}
    ) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
async def clean_db() -> None:
    import psycopg

    async with await psycopg.AsyncConnection.connect(
        os.environ["TEST_DATABASE_URL_MIGRATOR"], autocommit=True
    ) as conn:
        await conn.execute(
            "truncate auth.users, auth.magic_links, auth.webauthn_challenges, "
            "auth.rate_limits, app.audit_log restart identity cascade"
        )
    from lugnare_api.crypto import user_keys

    user_keys().clear()
