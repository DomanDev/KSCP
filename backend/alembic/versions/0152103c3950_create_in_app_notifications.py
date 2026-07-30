"""create in app notifications

Revision ID: 0152103c3950
Revises: 4f2b8d7c1a90
Create Date: 2026-07-30 09:51:43.978947
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import (
    postgresql,
)


revision: str = "0152103c3950"

down_revision: Union[
    str,
    None,
] = "4f2b8d7c1a90"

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
        "in_app_notifications",

        sa.Column(
            "id",
            sa.UUID(),
            nullable=False,
        ),

        sa.Column(
            "recipient_user_id",
            sa.UUID(),
            nullable=False,
        ),

        sa.Column(
            "actor_user_id",
            sa.UUID(),
            nullable=True,
        ),

        sa.Column(
            "notification_type",
            sa.String(
                length=50
            ),
            nullable=False,
        ),

        sa.Column(
            "category",
            sa.String(
                length=30
            ),
            nullable=False,
        ),

        sa.Column(
            "priority",
            sa.String(
                length=20
            ),
            nullable=False,
        ),

        sa.Column(
            "title",
            sa.String(
                length=255
            ),
            nullable=False,
        ),

        sa.Column(
            "description",
            sa.Text(),
            nullable=False,
        ),

        sa.Column(
            "action_url",
            sa.String(
                length=500
            ),
            nullable=False,
        ),

        sa.Column(
            "dedupe_key",
            sa.String(
                length=255
            ),
            nullable=False,
        ),

        sa.Column(
            "payload",
            postgresql.JSONB(
                astext_type=sa.Text()
            ),
            server_default=sa.text(
                "'{}'::jsonb"
            ),
            nullable=False,
        ),

        sa.Column(
            "is_read",
            sa.Boolean(),
            server_default=sa.text(
                "false"
            ),
            nullable=False,
        ),

        sa.Column(
            "read_at",
            sa.DateTime(
                timezone=True
            ),
            nullable=True,
        ),

        sa.Column(
            "created_at",
            sa.DateTime(
                timezone=True
            ),
            server_default=sa.text(
                "now()"
            ),
            nullable=False,
        ),

        sa.Column(
            "updated_at",
            sa.DateTime(
                timezone=True
            ),
            server_default=sa.text(
                "now()"
            ),
            nullable=False,
        ),

        sa.CheckConstraint(
            (
                "category IN ("
                "'ASSIGNMENT', "
                "'AI_PLAN', "
                "'CARE_RECORD', "
                "'SYSTEM'"
                ")"
            ),
            name=(
                "ck_in_app_notifications_"
                "category_valid"
            ),
        ),

        sa.CheckConstraint(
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
            name=(
                "ck_in_app_notifications_"
                "notification_type_valid"
            ),
        ),

        sa.CheckConstraint(
            (
                "priority IN ("
                "'HIGH', "
                "'NORMAL', "
                "'LOW'"
                ")"
            ),
            name=(
                "ck_in_app_notifications_"
                "priority_valid"
            ),
        ),

        sa.ForeignKeyConstraint(
            [
                "actor_user_id",
            ],
            [
                "users.id",
            ],
            ondelete="SET NULL",
        ),

        sa.ForeignKeyConstraint(
            [
                "recipient_user_id",
            ],
            [
                "users.id",
            ],
            ondelete="CASCADE",
        ),

        sa.PrimaryKeyConstraint(
            "id"
        ),

        sa.UniqueConstraint(
            "dedupe_key",
            name=(
                "uq_in_app_notifications_"
                "dedupe_key"
            ),
        ),
    )

    op.create_index(
        op.f(
            "ix_in_app_notifications_"
            "actor_user_id"
        ),
        "in_app_notifications",
        [
            "actor_user_id",
        ],
        unique=False,
    )

    op.create_index(
        op.f(
            "ix_in_app_notifications_"
            "category"
        ),
        "in_app_notifications",
        [
            "category",
        ],
        unique=False,
    )

    op.create_index(
        op.f(
            "ix_in_app_notifications_"
            "is_read"
        ),
        "in_app_notifications",
        [
            "is_read",
        ],
        unique=False,
    )

    op.create_index(
        op.f(
            "ix_in_app_notifications_"
            "notification_type"
        ),
        "in_app_notifications",
        [
            "notification_type",
        ],
        unique=False,
    )

    op.create_index(
        op.f(
            "ix_in_app_notifications_"
            "priority"
        ),
        "in_app_notifications",
        [
            "priority",
        ],
        unique=False,
    )

    op.create_index(
        (
            "ix_in_app_notifications_"
            "recipient_created"
        ),
        "in_app_notifications",
        [
            "recipient_user_id",
            "created_at",
        ],
        unique=False,
    )

    op.create_index(
        (
            "ix_in_app_notifications_"
            "recipient_read"
        ),
        "in_app_notifications",
        [
            "recipient_user_id",
            "is_read",
        ],
        unique=False,
    )

    op.create_index(
        op.f(
            "ix_in_app_notifications_"
            "recipient_user_id"
        ),
        "in_app_notifications",
        [
            "recipient_user_id",
        ],
        unique=False,
    )

    # care_records.id는 Primary Key 인덱스를 이미 사용하므로,
    # 기존에 별도로 생성된 중복 인덱스를 제거합니다.
    op.drop_index(
        "ix_care_records_id",
        table_name="care_records",
    )


def downgrade() -> None:
    # upgrade 이전 스키마로 정확히 복원합니다.
    op.create_index(
        "ix_care_records_id",
        "care_records",
        [
            "id",
        ],
        unique=False,
    )

    op.drop_index(
        op.f(
            "ix_in_app_notifications_"
            "recipient_user_id"
        ),
        table_name=(
            "in_app_notifications"
        ),
    )

    op.drop_index(
        (
            "ix_in_app_notifications_"
            "recipient_read"
        ),
        table_name=(
            "in_app_notifications"
        ),
    )

    op.drop_index(
        (
            "ix_in_app_notifications_"
            "recipient_created"
        ),
        table_name=(
            "in_app_notifications"
        ),
    )

    op.drop_index(
        op.f(
            "ix_in_app_notifications_"
            "priority"
        ),
        table_name=(
            "in_app_notifications"
        ),
    )

    op.drop_index(
        op.f(
            "ix_in_app_notifications_"
            "notification_type"
        ),
        table_name=(
            "in_app_notifications"
        ),
    )

    op.drop_index(
        op.f(
            "ix_in_app_notifications_"
            "is_read"
        ),
        table_name=(
            "in_app_notifications"
        ),
    )

    op.drop_index(
        op.f(
            "ix_in_app_notifications_"
            "category"
        ),
        table_name=(
            "in_app_notifications"
        ),
    )

    op.drop_index(
        op.f(
            "ix_in_app_notifications_"
            "actor_user_id"
        ),
        table_name=(
            "in_app_notifications"
        ),
    )

    op.drop_table(
        "in_app_notifications"
    )