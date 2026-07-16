"""allow user requested ai report audit action

Revision ID: be75927bba94
Revises: c073e0510903
Create Date: 2026-07-16 12:10:53.513448
"""

from typing import Sequence, Union

from alembic import op



revision: str = 'be75927bba94'
down_revision: Union[str, None] = 'c073e0510903'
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
        "'USER_REQUESTED_AI_REPORT'"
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
        "'ADMIN_VIEWED_AUDIT_LOG', 'USER_ACCOUNT_DISABLED'"
        ")",
    )

