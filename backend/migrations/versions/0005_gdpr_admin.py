"""GDPR och admin: radering, påminnelser och läsrollens statistik.

Revision ID: 0005
Revises: 0004
"""

from pathlib import Path

from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None

SQL = Path(__file__).parent.parent / "sql" / "0005_gdpr_admin.sql"


def upgrade() -> None:
    op.get_bind().exec_driver_sql(SQL.read_text(encoding="utf-8"))


def downgrade() -> None:
    for table, policy in [
        ("auth.users", "users_readonly"),
        ("app.consents", "consents_readonly"),
        ("app.profiles", "profiles_readonly"),
        ("app.assessments", "assessments_readonly"),
        ("app.journal_entries", "journal_entries_readonly"),
        ("app.lesson_progress", "lesson_progress_readonly"),
        ("app.task_progress", "task_progress_readonly"),
        ("app.exercise_logs", "exercise_logs_readonly"),
        ("app.exercise_entries", "exercise_entries_readonly"),
    ]:
        op.execute(f"drop policy {policy} on {table}")
    for table in (
        "auth.users",
        "app.consents",
        "app.profiles",
        "app.assessments",
        "app.journal_entries",
        "app.lesson_progress",
        "app.task_progress",
        "app.exercise_logs",
        "app.exercise_entries",
    ):
        op.execute(f"revoke select on {table} from lugnare_readonly")
    op.execute("revoke usage on schema auth from lugnare_readonly")
    op.execute("drop table auth.reminders")
    op.execute("revoke delete on app.user_keys from lugnare_app")
