"""add name to users

Revision ID: 3c1d2e4f5a6b
Revises: 2f9a0c1d7e8b
Create Date: 2026-07-05 19:30:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "3c1d2e4f5a6b"
down_revision: Union[str, None] = "2f9a0c1d7e8b"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():
    op.add_column(
        "users",
        sa.Column("name", sa.String(length=50), nullable=True),
    )

    op.execute("UPDATE users SET name = '관리자' WHERE email = 'admin@test.com' AND name IS NULL")
    op.execute("UPDATE users SET name = '테스트' WHERE email = 'guardian@test.com' AND name IS NULL")
    op.execute("UPDATE users SET name = '테스트' WHERE email = 'caregiver@test.com' AND name IS NULL")


def downgrade():
    op.drop_column("users", "name")