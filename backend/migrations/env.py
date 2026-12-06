"""Alembic körs som rollen lugnare_migrator, som äger alla objekt.
Appens roller kan inte ändra schemat."""

import os

from alembic import context
from sqlalchemy import create_engine, pool

from lugnare_api.models import Base

config = context.config
target_metadata = Base.metadata


def _url() -> str:
    url = os.environ.get("DATABASE_URL_MIGRATOR")
    if not url:
        raise RuntimeError("DATABASE_URL_MIGRATOR saknas")
    return url.replace("postgres://", "postgresql+psycopg://", 1).replace(
        "postgresql://", "postgresql+psycopg://", 1
    )


def include_object(obj: object, name: str | None, type_: str, reflected: bool, compare_to: object) -> bool:
    # Index, unika constraints och RLS skrivs i SQL och jämförs inte här.
    # alembic check kontrollerar tabeller, kolumner, typer och NOT NULL.
    if type_ in ("index", "unique_constraint"):
        return False
    return not (type_ == "table" and name == "alembic_version")


def run_migrations_online() -> None:
    engine = create_engine(_url(), poolclass=pool.NullPool)
    with engine.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            include_schemas=True,
            include_object=include_object,
            version_table_schema="public",
            compare_type=True,
        )
        with context.begin_transaction():
            context.run_migrations()


run_migrations_online()
