"""link ai requests to reports

Revision ID: 57b91537b676
Revises: fa968e051310
Create Date: 2026-07-15 14:36:37.621790
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = '57b91537b676'
down_revision: Union[str, None] = 'fa968e051310'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "ai_requests",
        sa.Column(
            "ai_report_id",
            postgresql.UUID(as_uuid=True),
            nullable=True,
        ),
    )

    # 기존 요청 데이터가 있다면 같은 설문 응답의 최신 보고서와 연결합니다.
    op.execute(
        """
        UPDATE ai_requests
        SET ai_report_id = (
            SELECT ai_reports.id
            FROM ai_reports
            WHERE ai_reports.survey_response_id =
                  ai_requests.survey_response_id
            ORDER BY ai_reports.created_at DESC,
                     ai_reports.id DESC
            LIMIT 1
        )
        WHERE ai_report_id IS NULL
        """
    )

    op.alter_column(
        "ai_requests",
        "ai_report_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=False,
    )

    op.create_foreign_key(
        "fk_ai_requests_ai_report_id",
        "ai_requests",
        "ai_reports",
        ["ai_report_id"],
        ["id"],
        ondelete="CASCADE",
    )

    op.create_unique_constraint(
        "uq_ai_requests_ai_report_id",
        "ai_requests",
        ["ai_report_id"],
    )

    op.create_check_constraint(
        "ck_ai_requests_status_valid",
        "ai_requests",
        "status IN ('REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED')",
    )

    op.create_index(
        "uq_ai_requests_active_survey_response",
        "ai_requests",
        ["survey_response_id"],
        unique=True,
        postgresql_where=sa.text(
            "status IN ('REQUESTED', 'APPROVED')"
        ),
    )

    op.create_index(
        "ix_ai_requests_ai_report_id",
        "ai_requests",
        ["ai_report_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_ai_requests_ai_report_id",
        table_name="ai_requests",
    )

    op.drop_index(
        "uq_ai_requests_active_survey_response",
        table_name="ai_requests",
    )

    op.drop_constraint(
        "ck_ai_requests_status_valid",
        "ai_requests",
        type_="check",
    )

    op.drop_constraint(
        "uq_ai_requests_ai_report_id",
        "ai_requests",
        type_="unique",
    )

    op.drop_constraint(
        "fk_ai_requests_ai_report_id",
        "ai_requests",
        type_="foreignkey",
    )

    op.drop_column(
        "ai_requests",
        "ai_report_id",
    )