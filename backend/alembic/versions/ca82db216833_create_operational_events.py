"""create operational events

Revision ID: ca82db216833
Revises: 7b31c0a8f2d4
Create Date: 2026-08-07 13:26:39.794865
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "ca82db216833"
down_revision: Union[str, None] = "7b31c0a8f2d4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "operational_events",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("event_type", sa.String(length=80), nullable=False),
        sa.Column("category", sa.String(length=30), nullable=False),
        sa.Column("severity", sa.String(length=20), nullable=False),
        sa.Column(
            "status",
            sa.String(length=30),
            server_default="OPEN",
            nullable=False,
        ),
        sa.Column("target_type", sa.String(length=50), nullable=False),
        sa.Column("target_id", sa.UUID(), nullable=False),
        sa.Column("target_user_id", sa.UUID(), nullable=True),
        sa.Column("dedupe_key", sa.String(length=255), nullable=False),
        sa.Column(
            "occurrence_count",
            sa.Integer(),
            server_default="1",
            nullable=False,
        ),
        sa.Column(
            "first_occurred_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "last_occurred_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("acknowledged_by_user_id", sa.UUID(), nullable=True),
        sa.Column("acknowledged_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("resolved_by_user_id", sa.UUID(), nullable=True),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "event_type IN ('AI_GENERATION_FAILED', "
            "'NOTIFICATION_DELIVERY_FAILED', 'CARE_RECORD_RISK_DETECTED')",
            name="ck_operational_events_event_type_valid",
        ),
        sa.CheckConstraint(
            "category IN ('AI', 'NOTIFICATION', 'CARE')",
            name="ck_operational_events_category_valid",
        ),
        sa.CheckConstraint(
            "severity IN ('INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL')",
            name="ck_operational_events_severity_valid",
        ),
        sa.CheckConstraint(
            "status IN ('OPEN', 'ACKNOWLEDGED', 'RESOLVED')",
            name="ck_operational_events_status_valid",
        ),
        sa.CheckConstraint(
            "target_type IN ('SURVEY_RESPONSE', 'AI_REPORT', "
            "'NOTIFICATION', 'CARE_RECORD')",
            name="ck_operational_events_target_type_valid",
        ),
        sa.CheckConstraint(
            "occurrence_count >= 1",
            name="ck_operational_events_occurrence_count_positive",
        ),
        sa.ForeignKeyConstraint(
            ["acknowledged_by_user_id"],
            ["users.id"],
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["resolved_by_user_id"],
            ["users.id"],
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["target_user_id"],
            ["users.id"],
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "uq_operational_events_active_dedupe_key",
        "operational_events",
        ["dedupe_key"],
        unique=True,
        postgresql_where=sa.text("status IN ('OPEN', 'ACKNOWLEDGED')"),
    )
    op.create_index(
        "ix_operational_events_status_severity_last_occurred",
        "operational_events",
        ["status", "severity", "last_occurred_at"],
    )
    op.create_index(
        "ix_operational_events_category_status",
        "operational_events",
        ["category", "status"],
    )
    op.create_index(
        "ix_operational_events_target",
        "operational_events",
        ["target_type", "target_id"],
    )

    op.create_table(
        "operational_event_occurrences",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("operational_event_id", sa.UUID(), nullable=False),
        sa.Column("occurrence_type", sa.String(length=40), nullable=False),
        sa.Column("actor_user_id", sa.UUID(), nullable=True),
        sa.Column("actor_role", sa.String(length=30), nullable=True),
        sa.Column("request_id", sa.String(length=100), nullable=True),
        sa.Column("safe_failure_category", sa.String(length=80), nullable=True),
        sa.Column("status_before", sa.String(length=30), nullable=True),
        sa.Column("status_after", sa.String(length=30), nullable=True),
        sa.Column(
            "safe_metadata",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=True,
        ),
        sa.Column(
            "occurred_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "occurrence_type IN ('EVENT_OCCURRED', 'EVENT_ACKNOWLEDGED', "
            "'EVENT_RESOLVED', 'RETRY_SUCCEEDED')",
            name="ck_operational_event_occurrences_type_valid",
        ),
        sa.CheckConstraint(
            "actor_role IS NULL OR actor_role IN ('USER', 'ADMIN', 'SYSTEM')",
            name="ck_operational_event_occurrences_actor_role_valid",
        ),
        sa.CheckConstraint(
            "status_before IS NULL OR "
            "status_before IN ('OPEN', 'ACKNOWLEDGED', 'RESOLVED')",
            name="ck_operational_event_occurrences_status_before_valid",
        ),
        sa.CheckConstraint(
            "status_after IS NULL OR "
            "status_after IN ('OPEN', 'ACKNOWLEDGED', 'RESOLVED')",
            name="ck_operational_event_occurrences_status_after_valid",
        ),
        sa.ForeignKeyConstraint(
            ["actor_user_id"],
            ["users.id"],
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["operational_event_id"],
            ["operational_events.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_operational_event_occurrences_event_occurred",
        "operational_event_occurrences",
        ["operational_event_id", "occurred_at"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_operational_event_occurrences_event_occurred",
        table_name="operational_event_occurrences",
    )
    op.drop_table("operational_event_occurrences")

    op.drop_index(
        "ix_operational_events_target",
        table_name="operational_events",
    )
    op.drop_index(
        "ix_operational_events_category_status",
        table_name="operational_events",
    )
    op.drop_index(
        "ix_operational_events_status_severity_last_occurred",
        table_name="operational_events",
    )
    op.drop_index(
        "uq_operational_events_active_dedupe_key",
        table_name="operational_events",
    )
    op.drop_table("operational_events")
