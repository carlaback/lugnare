"""Grund: scheman, roller, inloggning, samtycken och revisionslogg.

Revision ID: 0001
Revises:
"""

from pathlib import Path

from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

SQL = Path(__file__).parent.parent / "sql" / "0001_grund.sql"


def upgrade() -> None:
    op.get_bind().exec_driver_sql(SQL.read_text(encoding="utf-8"))


def downgrade() -> None:
    # Ingen nedgradering av grundschemat. Återställ från backup i stället (docs/RUNBOOK.md).
    raise NotImplementedError("Grundmigrationen kan inte nedgraderas.")
