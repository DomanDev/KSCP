"""add care completion and caregiver reviews

Revision ID: aa574c2e94a5
Revises: ca82db216833
Create Date: 자동 생성 값
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = 'aa574c2e94a5'
down_revision: Union[str, None] = "ca82db216833"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "caregiver_assignments",
        sa.Column(
            "caregiver_completion_requested_by",
            postgresql.UUID(as_uuid=True),
            nullable=True,
        ),
    )
    op.add_column(
        "caregiver_assignments",
        sa.Column(
            "caregiver_completion_requested_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )
    op.add_column(
        "caregiver_assignments",
        sa.Column(
            "guardian_completed_by",
            postgresql.UUID(as_uuid=True),
            nullable=True,
        ),
    )
    op.add_column(
        "caregiver_assignments",
        sa.Column(
            "completed_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )

    op.create_foreign_key(
        "fk_caregiver_assignments_completion_requested_by_users",
        "caregiver_assignments",
        "users",
        ["caregiver_completion_requested_by"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_foreign_key(
        "fk_caregiver_assignments_guardian_completed_by_users",
        "caregiver_assignments",
        "users",
        ["guardian_completed_by"],
        ["id"],
        ondelete="SET NULL",
    )

    op.create_index(
        "ix_caregiver_assignments_completion_requested_by",
        "caregiver_assignments",
        ["caregiver_completion_requested_by"],
    )
    op.create_index(
        "ix_caregiver_assignments_guardian_completed_by",
        "caregiver_assignments",
        ["guardian_completed_by"],
    )

    op.create_table(
        "caregiver_reviews",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
        ),
        sa.Column(
            "assignment_id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
        ),
        sa.Column(
            "caregiver_id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
        ),
        sa.Column(
            "guardian_id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
        ),
        sa.Column(
            "patient_id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
        ),
        sa.Column(
            "rating",
            sa.SmallInteger(),
            nullable=False,
        ),
        sa.Column(
            "comment",
            sa.Text(),
            nullable=True,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "rating BETWEEN 1 AND 5",
            name="ck_caregiver_reviews_rating_valid",
        ),
        sa.CheckConstraint(
            "comment IS NULL OR char_length(comment) <= 1000",
            name="ck_caregiver_reviews_comment_length",
        ),
        sa.ForeignKeyConstraint(
            ["assignment_id"],
            ["caregiver_assignments.id"],
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["caregiver_id"],
            ["caregivers.id"],
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["guardian_id"],
            ["users.id"],
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["patient_id"],
            ["patients.id"],
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "assignment_id",
            name="uq_caregiver_reviews_assignment_id",
        ),
    )

    op.create_index(
        "ix_caregiver_reviews_caregiver_id",
        "caregiver_reviews",
        ["caregiver_id"],
    )
    op.create_index(
        "ix_caregiver_reviews_guardian_id",
        "caregiver_reviews",
        ["guardian_id"],
    )
    op.create_index(
        "ix_caregiver_reviews_patient_id",
        "caregiver_reviews",
        ["patient_id"],
    )

    op.drop_constraint(
        "ck_in_app_notifications_notification_type_valid",
        "in_app_notifications",
        type_="check",
    )

    op.create_check_constraint(
        "ck_in_app_notifications_notification_type_valid",
        "in_app_notifications",
        (
            "notification_type IN ("
            "'ASSIGNMENT_REQUESTED', "
            "'ASSIGNMENT_ACCEPTED', "
            "'ASSIGNMENT_REJECTED', "
            "'ASSIGNMENT_STARTED', "
            "'ASSIGNMENT_CANCELLED', "
            "'ASSIGNMENT_COMPLETION_REQUESTED', "
            "'ASSIGNMENT_COMPLETED', "
            "'CARE_RECORD_CREATED', "
            "'AI_REQUESTED', "
            "'AI_PLAN_APPROVED'"
            ")"
        ),
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_in_app_notifications_notification_type_valid",
        "in_app_notifications",
        type_="check",
    )

    op.create_check_constraint(
        "ck_in_app_notifications_notification_type_valid",
        "in_app_notifications",
        (
            "notification_type IN ("
            "'ASSIGNMENT_REQUESTED', "
            "'ASSIGNMENT_ACCEPTED', "
            "'ASSIGNMENT_REJECTED', "
            "'ASSIGNMENT_STARTED', "
            "'ASSIGNMENT_CANCELLED', "
            "'CARE_RECORD_CREATED', "
            "'AI_REQUESTED', "
            "'AI_PLAN_APPROVED'"
            ")"
        ),
    )

    op.drop_index(
        "ix_caregiver_reviews_patient_id",
        table_name="caregiver_reviews",
    )
    op.drop_index(
        "ix_caregiver_reviews_guardian_id",
        table_name="caregiver_reviews",
    )
    op.drop_index(
        "ix_caregiver_reviews_caregiver_id",
        table_name="caregiver_reviews",
    )

    op.drop_table("caregiver_reviews")

    op.drop_index(
        "ix_caregiver_assignments_guardian_completed_by",
        table_name="caregiver_assignments",
    )
    op.drop_index(
        "ix_caregiver_assignments_completion_requested_by",
        table_name="caregiver_assignments",
    )

    op.drop_constraint(
        "fk_caregiver_assignments_guardian_completed_by_users",
        "caregiver_assignments",
        type_="foreignkey",
    )
    op.drop_constraint(
        "fk_caregiver_assignments_completion_requested_by_users",
        "caregiver_assignments",
        type_="foreignkey",
    )

    op.drop_column(
        "caregiver_assignments",
        "completed_at",
    )
    op.drop_column(
        "caregiver_assignments",
        "guardian_completed_by",
    )
    op.drop_column(
        "caregiver_assignments",
        "caregiver_completion_requested_at",
    )
    op.drop_column(
        "caregiver_assignments",
        "caregiver_completion_requested_by",
    )