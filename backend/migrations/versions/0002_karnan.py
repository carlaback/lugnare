"""Kärnan: nycklar, profil, inställningar, skattningar, dagbok, program och utkast.

Revision ID: 0002
Revises: 0001
"""

from pathlib import Path

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

SQL = Path(__file__).parent.parent / "sql" / "0002_karnan.sql"

TABLES = (
    "drafts",
    "exercise_logs",
    "task_progress",
    "lesson_progress",
    "journal_entries",
    "assessments",
    "settings",
    "profiles",
    "user_keys",
)


def upgrade() -> None:
    op.get_bind().exec_driver_sql(SQL.read_text(encoding="utf-8"))


def downgrade() -> None:
    for table in TABLES:
        op.execute(f"drop table app.{table}")
