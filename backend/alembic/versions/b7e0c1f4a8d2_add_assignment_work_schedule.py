"""add assignment work schedule

Revision ID: b7e0c1f4a8d2
Revises: b4f2d9c8a701
Create Date: 2026-08-12 16:56:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "b7e0c1f4a8d2"
down_revision: Union[str, None] = "b4f2d9c8a701"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "caregiver_assignments",
        sa.Column(
            "work_days",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
    )
    op.add_column(
        "caregiver_assignments",
        sa.Column(
            "daily_start_time",
            sa.Time(),
            nullable=True,
        ),
    )
    op.add_column(
        "caregiver_assignments",
        sa.Column(
            "daily_end_time",
            sa.Time(),
            nullable=True,
        ),
    )
    op.add_column(
        "caregiver_assignments",
        sa.Column(
            "daily_work_minutes",
            sa.Integer(),
            nullable=False,
            server_default="0",
        ),
    )
    op.create_check_constraint(
        "ck_caregiver_assignments_daily_work_minutes_nonnegative",
        "caregiver_assignments",
        "daily_work_minutes >= 0",
    )
    op.create_check_constraint(
        "ck_caregiver_assignments_daily_time_range_valid",
        "caregiver_assignments",
        "daily_start_time IS NULL OR "
        "daily_end_time IS NULL OR "
        "daily_start_time < daily_end_time",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_caregiver_assignments_daily_time_range_valid",
        "caregiver_assignments",
        type_="check",
    )
    op.drop_constraint(
        "ck_caregiver_assignments_daily_work_minutes_nonnegative",
        "caregiver_assignments",
        type_="check",
    )
    op.drop_column("caregiver_assignments", "daily_work_minutes")
    op.drop_column("caregiver_assignments", "daily_end_time")
    op.drop_column("caregiver_assignments", "daily_start_time")
    op.drop_column("caregiver_assignments", "work_days")
