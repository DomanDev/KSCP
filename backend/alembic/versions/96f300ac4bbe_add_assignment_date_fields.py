"""add assignment date fields

Revision ID: 96f300ac4bbe
Revises: ef0b91d63dd7
Create Date: 2026-07-10 05:03:35.639988
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa



revision: str = "96f300ac4bbe"
down_revision: Union[str, None] = "ef0b91d63dd7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("caregiver_assignments", sa.Column("start_date", sa.Date(), nullable=True))
    op.add_column("caregiver_assignments", sa.Column("end_date", sa.Date(), nullable=True))
    op.create_index(
        op.f("ix_caregiver_assignments_start_date"),
        "caregiver_assignments",
        ["start_date"],
        unique=False,
    )
    op.create_index(
        op.f("ix_caregiver_assignments_end_date"),
        "caregiver_assignments",
        ["end_date"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_caregiver_assignments_end_date"), table_name="caregiver_assignments")
    op.drop_index(op.f("ix_caregiver_assignments_start_date"), table_name="caregiver_assignments")
    op.drop_column("caregiver_assignments", "end_date")
    op.drop_column("caregiver_assignments", "start_date")

