"""link ai requests to ai reports

Revision ID: 29c34da64471
Revises: 749fe8a25bd4
Create Date: 2026-07-14 09:13:37.185244
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa



revision: str = '29c34da64471'
down_revision: Union[str, None] = '749fe8a25bd4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "ai_requests",
        sa.Column("ai_report_id", sa.UUID(), nullable=True),
    )

    op.execute(
        sa.text(
            """
            UPDATE ai_requests AS request
            SET ai_report_id = (
                SELECT report.id
                FROM ai_reports AS report
                WHERE report.survey_response_id
                      = request.survey_response_id
                ORDER BY report.created_at DESC
                LIMIT 1
            )
            WHERE request.ai_report_id IS NULL
            """
        )
    )

    connection = op.get_bind()

    missing_count = connection.execute(
        sa.text(
            """
            SELECT COUNT(*)
            FROM ai_requests
            WHERE ai_report_id IS NULL
            """
        )
    ).scalar_one()

    if missing_count:
        raise RuntimeError(
            "Some AI requests could not be linked to an AI report."
        )

    op.alter_column(
        "ai_requests",
        "ai_report_id",
        existing_type=sa.UUID(),
        nullable=False,
    )

    op.create_foreign_key(
        "fk_ai_requests_ai_report_id_ai_reports",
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

    op.create_index(
        "uq_ai_requests_requested_survey_response",
        "ai_requests",
        ["survey_response_id"],
        unique=True,
        postgresql_where=sa.text("status = 'REQUESTED'"),
    )

def downgrade() -> None:
    op.drop_index(
        "uq_ai_requests_requested_survey_response",
        table_name="ai_requests",
    )

    op.drop_constraint(
        "uq_ai_requests_ai_report_id",
        "ai_requests",
        type_="unique",
    )

    op.drop_constraint(
        "fk_ai_requests_ai_report_id_ai_reports",
        "ai_requests",
        type_="foreignkey",
    )

    op.drop_column(
        "ai_requests",
        "ai_report_id",
    )

