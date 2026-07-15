"""link caregiver assignment to approved schedule

Revision ID: d8d9e282130c
Revises: 57b91537b676
Create Date: 2026-07-16 06:19:33.241854
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "d8d9e282130c"
down_revision: Union[str, None] = "57b91537b676"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "caregiver_assignments",
        sa.Column(
            "report_revision_id",
            sa.UUID(),
            nullable=True,
        ),
    )

    op.create_index(
        op.f(
            "ix_caregiver_assignments_report_revision_id"
        ),
        "caregiver_assignments",
        ["report_revision_id"],
        unique=False,
    )

    op.create_foreign_key(
        "fk_caregiver_assignments_report_revision_id",
        "caregiver_assignments",
        "report_revisions",
        ["report_revision_id"],
        ["id"],
        ondelete="RESTRICT",
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_caregiver_assignments_report_revision_id",
        "caregiver_assignments",
        type_="foreignkey",
    )

    op.drop_index(
        op.f(
            "ix_caregiver_assignments_report_revision_id"
        ),
        table_name="caregiver_assignments",
    )

    op.drop_column(
        "caregiver_assignments",
        "report_revision_id",
    )