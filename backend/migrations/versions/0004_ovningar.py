"""Övningar: sparade poster, orostid och varningen före oroexponering.

Revision ID: 0004
Revises: 0003
"""

from pathlib import Path

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None

SQL = Path(__file__).parent.parent / "sql" / "0004_ovningar.sql"


def upgrade() -> None:
    op.get_bind().exec_driver_sql(SQL.read_text(encoding="utf-8"))


def downgrade() -> None:
    op.execute("drop table app.exercise_entries")
    op.execute("alter table app.settings drop column exposure_warning_ack_at, drop column worry_time")
