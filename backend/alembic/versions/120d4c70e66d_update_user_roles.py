"""update user roles

Revision ID: 120d4c70e66d
Revises: 11a8b446b0dc
Create Date: 2026-07-05 03:53:56.850015
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = '120d4c70e66d'
down_revision: Union[str, None] = '11a8b446b0dc'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():
    op.drop_constraint("ck_users_role_valid", "users", type_="check")
    op.create_check_constraint(
        "ck_users_role_valid",
        "users",
        "role IN ('USER', 'ADMIN', 'GUARDIAN', 'CAREGIVER')",
    )


def downgrade():
    op.drop_constraint("ck_users_role_valid", "users", type_="check")
    op.create_check_constraint(
        "ck_users_role_valid",
        "users",
        "role IN ('USER', 'ADMIN')",
    )
