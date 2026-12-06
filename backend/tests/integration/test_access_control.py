"""Åtkomstkontroll: en användare får aldrig se en annans data (IDOR), och
databasrollerna kan bara det de ska. Testerna går direkt mot databasen med
appens roller, så att RLS prövas även om API-koden skulle ha en bugg."""

import os
import uuid

import psycopg
import pytest
from psycopg import errors

pytestmark = pytest.mark.integration

DB = os.environ.get("TEST_DB_HOST", "localhost:5433")
APP = f"postgresql://lugnare_app:dev-app@{DB}/lugnare_test"
AUTH = f"postgresql://lugnare_auth:dev-auth@{DB}/lugnare_test"
READONLY = f"postgresql://lugnare_readonly:dev-readonly@{DB}/lugnare_test"


@pytest.fixture
async def two_users(clean_db: None) -> tuple[uuid.UUID, uuid.UUID]:
    a, b = uuid.uuid4(), uuid.uuid4()
    # Användare skapas av auth-rollen och samtycken av app-rollen, precis som i appen.
    # Ägarrollen (migrator) omfattas av FORCE ROW LEVEL SECURITY och kan inte läsa eller skriva rader.
    async with await psycopg.AsyncConnection.connect(AUTH, autocommit=True) as conn:
        for uid, email in ((a, "a@example.se"), (b, "b@example.se")):
            await conn.execute("insert into auth.users (id, email) values (%s, %s)", (uid, email))
    for uid in (a, b):
        await _as_app(
            uid,
            "insert into app.consents (user_id, kind, action, text_version) "
            "values (%s, 'health_data_art9', 'granted', 'v1') returning id",
            uid,
        )
    return a, b


async def _as_app(user_id: uuid.UUID | None, query: str, *params: object) -> list[tuple[object, ...]]:
    async with await psycopg.AsyncConnection.connect(APP) as conn, conn.transaction():
        if user_id:
            await conn.execute("select set_config('app.user_id', %s, true)", (str(user_id),))
        return await (await conn.execute(query, params)).fetchall()  # type: ignore[arg-type]


async def test_user_sees_only_own_consents(two_users: tuple[uuid.UUID, uuid.UUID]) -> None:
    a, b = two_users
    rows = await _as_app(a, "select user_id from app.consents")
    assert rows == [(a,)]
    # Även med ett uttryckligt filter på någon annans id blir svaret tomt.
    assert await _as_app(a, "select * from app.consents where user_id = %s", b) == []


async def test_no_user_set_sees_nothing(two_users: tuple[uuid.UUID, uuid.UUID]) -> None:
    assert await _as_app(None, "select * from app.consents") == []
    assert await _as_app(None, "select id from auth.users") == []


async def test_user_sees_only_own_user_row(two_users: tuple[uuid.UUID, uuid.UUID]) -> None:
    a, _ = two_users
    assert await _as_app(a, "select id, email from auth.users") == [(a, "a@example.se")]


async def test_cannot_write_consent_for_someone_else(two_users: tuple[uuid.UUID, uuid.UUID]) -> None:
    a, b = two_users
    with pytest.raises(errors.InsufficientPrivilege):
        await _as_app(
            a,
            "insert into app.consents (user_id, kind, action, text_version) "
            "values (%s, 'age_18', 'granted', 'v1') returning id",
            b,
        )


async def test_consents_are_append_only(two_users: tuple[uuid.UUID, uuid.UUID]) -> None:
    a, _ = two_users
    with pytest.raises(errors.InsufficientPrivilege):
        await _as_app(a, "update app.consents set action = 'revoked' returning id")
    with pytest.raises(errors.InsufficientPrivilege):
        await _as_app(a, "delete from app.consents returning id")


@pytest.mark.parametrize(
    "query",
    [
        "select * from auth.sessions",
        "select * from auth.magic_links",
        "select * from auth.passkeys",
        "select * from auth.rate_limits",
        "select * from app.audit_log",
    ],
)
async def test_app_role_cannot_read_secrets_or_audit(
    two_users: tuple[uuid.UUID, uuid.UUID], query: str
) -> None:
    a, _ = two_users
    with pytest.raises(errors.InsufficientPrivilege):
        await _as_app(a, query)


async def test_auth_role_cannot_read_app_data(two_users: tuple[uuid.UUID, uuid.UUID]) -> None:
    async with await psycopg.AsyncConnection.connect(AUTH) as conn:
        with pytest.raises(errors.InsufficientPrivilege):
            await conn.execute("select * from app.consents")


async def test_readonly_role_cannot_read_user_data(two_users: tuple[uuid.UUID, uuid.UUID]) -> None:
    async with await psycopg.AsyncConnection.connect(READONLY) as conn:
        for query in ("select * from app.consents", "select * from auth.users"):
            with pytest.raises(errors.InsufficientPrivilege):
                await conn.execute(query)
            await conn.rollback()


async def test_app_roles_cannot_change_schema(two_users: tuple[uuid.UUID, uuid.UUID]) -> None:
    for url in (APP, AUTH):
        async with await psycopg.AsyncConnection.connect(url) as conn:
            with pytest.raises(errors.InsufficientPrivilege):
                await conn.execute("alter table app.consents disable row level security")


async def test_app_roles_are_not_superusers() -> None:
    async with await psycopg.AsyncConnection.connect(APP) as conn:
        rows = await (
            await conn.execute(
                "select rolsuper or rolbypassrls or rolcreaterole or rolcreatedb from pg_roles "
                "where rolname in ('lugnare_app', 'lugnare_auth', 'lugnare_readonly')"
            )
        ).fetchall()
    assert rows == [(False,), (False,), (False,)]


async def test_owner_role_cannot_read_user_rows(two_users: tuple[uuid.UUID, uuid.UUID]) -> None:
    async with await psycopg.AsyncConnection.connect(os.environ["TEST_DATABASE_URL_MIGRATOR"]) as conn:
        assert await (await conn.execute("select * from app.consents")).fetchall() == []
        assert await (await conn.execute("select * from auth.users")).fetchall() == []


async def test_api_idor_other_users_passkey_cannot_be_deleted(two_users: tuple[uuid.UUID, uuid.UUID]) -> None:
    # Täcks via API i test_passkeys.py; här säkerställs att tabellen inte nås från app-rollen.
    a, _ = two_users
    with pytest.raises(errors.InsufficientPrivilege):
        await _as_app(a, "delete from auth.passkeys returning id")
