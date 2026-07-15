"""add rejected caregiver assignment status

Revision ID: c073e0510903
Revises: d8d9e282130c
Create Date: 2026-07-16 07:36:42.918152
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa



revision: str = 'c073e0510903'
down_revision: Union[str, None] = 'd8d9e282130c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_constraint(
        "ck_caregiver_assignments_status_valid",
        "caregiver_assignments",
        type_="check",
    )

    op.create_check_constraint(
        "ck_caregiver_assignments_status_valid",
        "caregiver_assignments",
        (
            "status IN ("
            "'REQUESTED', "
            "'ACCEPTED', "
            "'REJECTED', "
            "'ACTIVE', "
            "'CANCELLED', "
            "'COMPLETED'"
            ")"
        ),
    )


def downgrade() -> None:
    op.execute(
        """
        UPDATE caregiver_assignments
        SET status = 'CANCELLED'
        WHERE status = 'REJECTED'
        """
    )

    op.drop_constraint(
        "ck_caregiver_assignments_status_valid",
        "caregiver_assignments",
        type_="check",
    )

    op.create_check_constraint(
        "ck_caregiver_assignments_status_valid",
        "caregiver_assignments",
        (
            "status IN ("
            "'REQUESTED', "
            "'ACCEPTED', "
            "'ACTIVE', "
            "'CANCELLED', "
            "'COMPLETED'"
            ")"
        ),
    )
