"""enforce unique survey response per patient

Revision ID: fa968e051310
Revises: 749fe8a25bd4
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "fa968e051310"
down_revision: Union[str, None] = "749fe8a25bd4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def find_patient_foreign_key_name() -> str | None:
    """survey_responses.patient_id에 걸린 실제 FK 이름을 조회합니다."""

    connection = op.get_bind()
    inspector = sa.inspect(connection)

    foreign_keys = inspector.get_foreign_keys("survey_responses")

    for foreign_key in foreign_keys:
        constrained_columns = foreign_key.get("constrained_columns", [])

        if constrained_columns == ["patient_id"]:
            return foreign_key.get("name")

    return None


def ensure_upgrade_preconditions() -> None:
    connection = op.get_bind()
    null_patient_count = connection.execute(
        sa.text(
            "SELECT count(*) FROM survey_responses "
            "WHERE patient_id IS NULL"
        )
    ).scalar_one()
    duplicate_pair_count = connection.execute(
        sa.text(
            "SELECT count(*) FROM ("
            "SELECT survey_id, patient_id FROM survey_responses "
            "WHERE patient_id IS NOT NULL "
            "GROUP BY survey_id, patient_id HAVING count(*) > 1"
            ") AS duplicate_pairs"
        )
    ).scalar_one()

    if null_patient_count or duplicate_pair_count:
        raise RuntimeError(
            "Cannot enforce patient-owned survey responses: "
            f"{null_patient_count} response(s) have no patient and "
            f"{duplicate_pair_count} survey/patient pair(s) are duplicated. "
            "Resolve these records before running the migration."
        )


def upgrade() -> None:
    ensure_upgrade_preconditions()
    patient_fk_name = find_patient_foreign_key_name()

    if patient_fk_name is not None:
        op.drop_constraint(
            patient_fk_name,
            "survey_responses",
            type_="foreignkey",
        )

    op.alter_column(
        "survey_responses",
        "patient_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=False,
    )

    op.create_foreign_key(
        "fk_survey_responses_patient_id",
        "survey_responses",
        "patients",
        ["patient_id"],
        ["id"],
        ondelete="CASCADE",
    )

    op.create_unique_constraint(
        "uq_survey_responses_survey_patient",
        "survey_responses",
        ["survey_id", "patient_id"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "uq_survey_responses_survey_patient",
        "survey_responses",
        type_="unique",
    )

    patient_fk_name = find_patient_foreign_key_name()

    if patient_fk_name is not None:
        op.drop_constraint(
            patient_fk_name,
            "survey_responses",
            type_="foreignkey",
        )

    op.alter_column(
        "survey_responses",
        "patient_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=True,
    )

    op.create_foreign_key(
        "fk_survey_responses_patient_id",
        "survey_responses",
        "patients",
        ["patient_id"],
        ["id"],
        ondelete="SET NULL",
    )
