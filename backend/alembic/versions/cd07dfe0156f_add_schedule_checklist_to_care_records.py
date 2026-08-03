"""add schedule checklist to care records

Revision ID: cd07dfe0156f
Revises: e6a4c2d91f30
Create Date: 2026-07-27 18:43:13.215957
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'cd07dfe0156f'
down_revision: Union[str, None] = 'e6a4c2d91f30'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

def upgrade() -> None:
    op.add_column(
        "care_records",
        sa.Column(
            "schedule_checklist",
            postgresql.JSONB(
                astext_type=sa.Text()
            ),
            nullable=False,
            server_default=sa.text(
                "'{}'::jsonb"
            ),
        ),
    )

    op.alter_column(
        "care_records",
        "schedule_checklist",
        server_default=None,
    )

def downgrade() -> None:
    op.drop_column(
        "care_records",
        "schedule_checklist",
    )