"""add patient registration drafts

Revision ID: 4f2b8d7c1a90
Revises: cd07dfe0156f
Create Date: 2026-07-29 23:36:22
"""

from typing import (
    Sequence,
    Union,
)

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import (
    postgresql,
)


revision: str = "4f2b8d7c1a90"

down_revision: Union[
    str,
    None,
] = "cd07dfe0156f"

branch_labels: Union[
    str,
    Sequence[str],
    None,
] = None

depends_on: Union[
    str,
    Sequence[str],
    None,
] = None


def upgrade() -> None:
    op.create_table(
        "patient_registration_drafts",
        sa.Column(
            "id",
            postgresql.UUID(
                as_uuid=True
            ),
            nullable=False,
        ),
        sa.Column(
            "guardian_id",
            postgresql.UUID(
                as_uuid=True
            ),
            nullable=False,
        ),
        sa.Column(
            "survey_id",
            postgresql.UUID(
                as_uuid=True
            ),
            nullable=True,
        ),
        sa.Column(
            "form_data",
            postgresql.JSONB(
                astext_type=sa.Text()
            ),
            nullable=False,
        ),
        sa.Column(
            "current_step",
            sa.Integer(),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(
                timezone=True
            ),
            server_default=(
                sa.text("now()")
            ),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(
                timezone=True
            ),
            server_default=(
                sa.text("now()")
            ),
            nullable=False,
        ),
        sa.CheckConstraint(
            (
                "current_step >= 0 "
                "AND current_step <= 7"
            ),
            name=(
                "ck_patient_registration_"
                "drafts_current_step"
            ),
        ),
        sa.ForeignKeyConstraint(
            ["guardian_id"],
            ["users.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["survey_id"],
            ["surveys.id"],
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint(
            "id",
        ),
        sa.UniqueConstraint(
            "guardian_id",
            name=(
                "uq_patient_registration_"
                "drafts_guardian_id"
            ),
        ),
    )

    op.create_index(
        (
            "ix_patient_registration_"
            "drafts_survey_id"
        ),
        "patient_registration_drafts",
        ["survey_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        (
            "ix_patient_registration_"
            "drafts_survey_id"
        ),
        table_name=(
            "patient_registration_drafts"
        ),
    )

    op.drop_table(
        "patient_registration_drafts"
    )