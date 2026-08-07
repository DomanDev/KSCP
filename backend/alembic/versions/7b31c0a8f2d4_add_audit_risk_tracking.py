"""add audit risk tracking

Revision ID: 7b31c0a8f2d4
Revises: d8b7eb5529d3
Create Date: 2026-08-07
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "7b31c0a8f2d4"
down_revision: Union[str, None] = "d8b7eb5529d3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


NEW_ACTIONS = (
    "'USER_REGISTERED', 'USER_LOGGED_IN', 'SURVEY_RESPONSE_SUBMITTED', "
    "'ADMIN_CREATED_AI_REPORT', 'ADMIN_TRIGGERED_AI_GENERATION', "
    "'ADMIN_VIEWED_AI_REPORT', 'ADMIN_CREATED_REPORT_REVISION', "
    "'ADMIN_UPDATED_REPORT_REVISION', 'ADMIN_APPROVED_REPORT_REVISION', "
    "'USER_VIEWED_FINAL_RESULT', 'USER_LOGIN_FAILED', "
    "'ADMIN_VIEWED_SURVEY_RESPONSE', "
    "'USER_ACCOUNT_DISABLED', 'USER_REQUESTED_AI_REPORT', "
    "'ADMIN_DELETED_AI_REQUEST', 'ADMIN_CREATED_USER', "
    "'ADMIN_UPDATED_USER', 'USER_ROLE_CHANGED', 'USER_ACCOUNT_ENABLED', "
    "'ADMIN_RESET_USER_PASSWORD', 'USER_CHANGED_PASSWORD', 'PATIENT_DELETED', "
    "'ADMIN_VIEWED_PATIENT_DETAIL', 'CAREGIVER_VIEWED_APPROVED_SCHEDULE', "
    "'CAREGIVER_ASSIGNMENT_REQUESTED', 'CAREGIVER_ASSIGNMENT_ACCEPTED', "
    "'CAREGIVER_ASSIGNMENT_STARTED', 'CAREGIVER_ASSIGNMENT_REJECTED', "
    "'CAREGIVER_ASSIGNMENT_CANCELLED', "
    "'ADMIN_ACTIVATED_CAREGIVER_ASSIGNMENT', 'CARE_RECORD_CREATED', "
    "'CARE_RECORD_UPDATED', 'CARE_CHECKLIST_UPDATED', "
    "'AUDIT_RISK_ACKNOWLEDGED', "
    "'REPEATED_LOGIN_FAILURE_DETECTED'"
)

OLD_ACTIONS = (
    "'USER_REGISTERED', 'USER_LOGGED_IN', 'SURVEY_RESPONSE_SUBMITTED', "
    "'ADMIN_CREATED_AI_REPORT', 'ADMIN_TRIGGERED_AI_GENERATION', "
    "'ADMIN_VIEWED_AI_REPORT', 'ADMIN_CREATED_REPORT_REVISION', "
    "'ADMIN_UPDATED_REPORT_REVISION', 'ADMIN_APPROVED_REPORT_REVISION', "
    "'USER_VIEWED_FINAL_RESULT', 'USER_LOGIN_FAILED', 'AI_GENERATION_FAILED', "
    "'ADMIN_VIEWED_SURVEY_RESPONSE', 'ADMIN_VIEWED_AUDIT_LOG', "
    "'USER_ACCOUNT_DISABLED', 'USER_REQUESTED_AI_REPORT', "
    "'ADMIN_DELETED_AI_REQUEST'"
)


def upgrade() -> None:
    op.drop_constraint("ck_audit_logs_action_valid", "audit_logs", type_="check")
    op.drop_constraint("ck_audit_logs_target_type_valid", "audit_logs", type_="check")
    op.execute(
        """
        DELETE FROM audit_logs
        WHERE action IN (
            'CARE_RECORD_RISK_DETECTED',
            'AI_GENERATION_FAILED',
            'NOTIFICATION_DELIVERY_FAILED',
            'NOTIFICATION_RETRY_SUCCEEDED',
            'ADMIN_VIEWED_AUDIT_LOG'
        )
        """
    )
    op.create_check_constraint(
        "ck_audit_logs_action_valid",
        "audit_logs",
        f"action IN ({NEW_ACTIONS})",
    )
    op.create_check_constraint(
        "ck_audit_logs_target_type_valid",
        "audit_logs",
        "target_type IN ('USER', 'SURVEY_RESPONSE', 'AI_REPORT', "
        "'REPORT_REVISION', 'FINAL_RESULT', 'SYSTEM', 'PATIENT', "
        "'CAREGIVER_ASSIGNMENT', 'CARE_RECORD', 'NOTIFICATION', 'AUDIT_LOG')",
    )

    op.add_column(
        "audit_logs",
        sa.Column("risk_level", sa.String(length=20), server_default="INFO", nullable=False),
    )
    op.add_column(
        "audit_logs",
        sa.Column(
            "requires_review",
            sa.Boolean(),
            server_default=sa.false(),
            nullable=False,
        ),
    )
    op.create_check_constraint(
        "ck_audit_logs_risk_level_valid",
        "audit_logs",
        "risk_level IN ('INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL')",
    )
    op.create_index(
        "ix_audit_logs_risk_review",
        "audit_logs",
        ["risk_level", "requires_review"],
    )

    op.execute(
        """
        UPDATE audit_logs
        SET risk_level = CASE
            WHEN action IN (
                'ADMIN_APPROVED_REPORT_REVISION', 'USER_ACCOUNT_DISABLED',
                'ADMIN_DELETED_AI_REQUEST'
            ) THEN 'HIGH'
            WHEN action = 'ADMIN_TRIGGERED_AI_GENERATION'
                 AND COALESCE((metadata->>'success')::boolean, true) = false THEN 'HIGH'
            WHEN action IN (
                'ADMIN_CREATED_AI_REPORT', 'ADMIN_VIEWED_AI_REPORT',
                'ADMIN_CREATED_REPORT_REVISION', 'ADMIN_UPDATED_REPORT_REVISION',
                'ADMIN_VIEWED_SURVEY_RESPONSE', 'USER_LOGIN_FAILED'
            ) THEN 'MEDIUM'
            WHEN action IN (
                'SURVEY_RESPONSE_SUBMITTED', 'USER_REQUESTED_AI_REPORT',
                'USER_VIEWED_FINAL_RESULT'
            ) THEN 'LOW'
            ELSE 'INFO'
        END
        """
    )
    op.execute("UPDATE audit_logs SET requires_review = (risk_level IN ('HIGH', 'CRITICAL'))")

    op.create_table(
        "audit_log_acknowledgements",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("audit_log_id", sa.UUID(), nullable=False),
        sa.Column("acknowledged_by_user_id", sa.UUID(), nullable=False),
        sa.Column(
            "acknowledged_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["audit_log_id"], ["audit_logs.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["acknowledged_by_user_id"],
            ["users.id"],
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "audit_log_id",
            name="uq_audit_log_acknowledgements_audit_log_id",
        ),
    )
    op.create_index(
        "ix_audit_log_acknowledgements_acknowledged_at",
        "audit_log_acknowledgements",
        ["acknowledged_at"],
    )

    op.add_column(
        "care_records",
        sa.Column("risk_level", sa.String(length=20), server_default="NORMAL", nullable=False),
    )
    op.add_column(
        "care_records",
        sa.Column("risk_category", sa.String(length=30), nullable=True),
    )
    op.create_check_constraint(
        "ck_care_records_risk_level_valid",
        "care_records",
        "risk_level IN ('NORMAL', 'HIGH')",
    )
    op.create_check_constraint(
        "ck_care_records_risk_category_valid",
        "care_records",
        "risk_category IS NULL OR risk_category IN "
        "('FALL', 'MEDICATION', 'VITAL_CHANGE', 'BEHAVIOR', 'OTHER')",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_care_records_risk_category_valid", "care_records", type_="check"
    )
    op.drop_constraint("ck_care_records_risk_level_valid", "care_records", type_="check")
    op.drop_column("care_records", "risk_category")
    op.drop_column("care_records", "risk_level")

    op.drop_index(
        "ix_audit_log_acknowledgements_acknowledged_at",
        table_name="audit_log_acknowledgements",
    )
    op.drop_table("audit_log_acknowledgements")

    op.drop_index("ix_audit_logs_risk_review", table_name="audit_logs")
    op.drop_constraint("ck_audit_logs_risk_level_valid", "audit_logs", type_="check")
    op.drop_column("audit_logs", "requires_review")
    op.drop_column("audit_logs", "risk_level")

    op.drop_constraint("ck_audit_logs_target_type_valid", "audit_logs", type_="check")
    op.drop_constraint("ck_audit_logs_action_valid", "audit_logs", type_="check")
    op.create_check_constraint(
        "ck_audit_logs_target_type_valid",
        "audit_logs",
        "target_type IN ('USER', 'SURVEY_RESPONSE', 'AI_REPORT', "
        "'REPORT_REVISION', 'FINAL_RESULT', 'SYSTEM')",
    )
    op.create_check_constraint(
        "ck_audit_logs_action_valid",
        "audit_logs",
        f"action IN ({OLD_ACTIONS})",
    )
