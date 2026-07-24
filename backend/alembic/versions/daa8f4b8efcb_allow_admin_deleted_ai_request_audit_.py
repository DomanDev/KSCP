"""allow admin deleted ai request audit action

Revision ID: daa8f4b8efcb
Revises: 35c239d0a211
Create Date: 2026-07-24 23:48:09.206072
"""

from typing import Sequence, Union

from alembic import op


revision: str = 'daa8f4b8efcb'
down_revision: Union[str, None] = '35c239d0a211'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_constraint(
        "ck_audit_logs_action_valid",
        "audit_logs",
        type_="check",
    )
    op.create_check_constraint(
        "ck_audit_logs_action_valid",
        "audit_logs",
        "action IN ("
        "'USER_REGISTERED', 'USER_LOGGED_IN', 'SURVEY_RESPONSE_SUBMITTED', "
        "'ADMIN_CREATED_AI_REPORT', 'ADMIN_TRIGGERED_AI_GENERATION', "
        "'ADMIN_VIEWED_AI_REPORT', 'ADMIN_CREATED_REPORT_REVISION', "
        "'ADMIN_UPDATED_REPORT_REVISION', 'ADMIN_APPROVED_REPORT_REVISION', "
        "'USER_VIEWED_FINAL_RESULT', 'USER_LOGIN_FAILED', "
        "'AI_GENERATION_FAILED', 'ADMIN_VIEWED_SURVEY_RESPONSE', "
        "'ADMIN_VIEWED_AUDIT_LOG', 'USER_ACCOUNT_DISABLED', "
        "'USER_REQUESTED_AI_REPORT', 'ADMIN_DELETED_AI_REQUEST'"
        ")",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_audit_logs_action_valid",
        "audit_logs",
        type_="check",
    )
    op.create_check_constraint(
        "ck_audit_logs_action_valid",
        "audit_logs",
        "action IN ("
        "'USER_REGISTERED', 'USER_LOGGED_IN', 'SURVEY_RESPONSE_SUBMITTED', "
        "'ADMIN_CREATED_AI_REPORT', 'ADMIN_TRIGGERED_AI_GENERATION', "
        "'ADMIN_VIEWED_AI_REPORT', 'ADMIN_CREATED_REPORT_REVISION', "
        "'ADMIN_UPDATED_REPORT_REVISION', 'ADMIN_APPROVED_REPORT_REVISION', "
        "'USER_VIEWED_FINAL_RESULT', 'USER_LOGIN_FAILED', "
        "'AI_GENERATION_FAILED', 'ADMIN_VIEWED_SURVEY_RESPONSE', "
        "'ADMIN_VIEWED_AUDIT_LOG', 'USER_ACCOUNT_DISABLED', "
        "'USER_REQUESTED_AI_REPORT'"
        ")",
    )

