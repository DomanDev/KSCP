"""require caregiver assignment period

Revision ID: 120b2067b2fb
Revises: be75927bba94
Create Date: 2026-07-20 10:38:12.941623
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa



revision: str = '120b2067b2fb'
down_revision: Union[str, None] = 'be75927bba94'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    connection = op.get_bind()

    invalid_count = connection.execute(
        sa.text(
            """
            SELECT COUNT(*)
            FROM caregiver_assignments
            WHERE start_date IS NULL
               OR end_date IS NULL
               OR end_date < start_date
            """
        )
    ).scalar_one()

    if invalid_count > 0:
        raise RuntimeError(
            "Cannot require caregiver assignment "
            "dates because invalid existing rows "
            f"were found: {invalid_count}"
        )

    op.alter_column(
        "caregiver_assignments",
        "start_date",
        existing_type=sa.Date(),
        nullable=False,
    )

    op.alter_column(
        "caregiver_assignments",
        "end_date",
        existing_type=sa.Date(),
        nullable=False,
    )

    op.create_check_constraint(
        (
            "ck_caregiver_assignments_"
            "date_range_valid"
        ),
        "caregiver_assignments",
        "start_date <= end_date",
    )


def downgrade() -> None:
    op.drop_constraint(
        (
            "ck_caregiver_assignments_"
            "date_range_valid"
        ),
        "caregiver_assignments",
        type_="check",
    )

    op.alter_column(
        "caregiver_assignments",
        "end_date",
        existing_type=sa.Date(),
        nullable=True,
    )

    op.alter_column(
        "caregiver_assignments",
        "start_date",
        existing_type=sa.Date(),
        nullable=True,
    )

