"""add work minutes to care records

Revision ID: b4f2d9c8a701
Revises: 9f6418cb9926
Create Date: 2026-08-12 00:44:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b4f2d9c8a701"
down_revision: Union[str, None] = "9f6418cb9926"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "care_records",
        sa.Column(
            "work_minutes",
            sa.Integer(),
            nullable=False,
            server_default="0",
        ),
    )
    op.add_column(
        "care_records",
        sa.Column(
            "night_minutes",
            sa.Integer(),
            nullable=False,
            server_default="0",
        ),
    )
    op.add_column(
        "care_records",
        sa.Column(
            "holiday_minutes",
            sa.Integer(),
            nullable=False,
            server_default="0",
        ),
    )
    op.create_check_constraint(
        "ck_care_records_work_minutes_nonnegative",
        "care_records",
        "work_minutes >= 0",
    )
    op.create_check_constraint(
        "ck_care_records_night_minutes_nonnegative",
        "care_records",
        "night_minutes >= 0",
    )
    op.create_check_constraint(
        "ck_care_records_holiday_minutes_nonnegative",
        "care_records",
        "holiday_minutes >= 0",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_care_records_holiday_minutes_nonnegative",
        "care_records",
        type_="check",
    )
    op.drop_constraint(
        "ck_care_records_night_minutes_nonnegative",
        "care_records",
        type_="check",
    )
    op.drop_constraint(
        "ck_care_records_work_minutes_nonnegative",
        "care_records",
        type_="check",
    )
    op.drop_column("care_records", "holiday_minutes")
    op.drop_column("care_records", "night_minutes")
    op.drop_column("care_records", "work_minutes")
