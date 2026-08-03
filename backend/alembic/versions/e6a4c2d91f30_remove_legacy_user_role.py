"""remove legacy user role

Revision ID: e6a4c2d91f30
Revises: daa8f4b8efcb
Create Date: 2026-07-25
"""

from typing import Sequence, Union

from alembic import op


revision: str = "e6a4c2d91f30"
down_revision: Union[str, None] = "daa8f4b8efcb"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 예상하지 못한 legacy 계정을 임의 역할로 바꾸지 않고 배포를 중단합니다.
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM users WHERE role = 'USER') THEN
                RAISE EXCEPTION
                    'Cannot remove USER role while legacy USER accounts exist';
            END IF;
        END
        $$;
        """
    )
    op.drop_constraint("ck_users_role_valid", "users", type_="check")
    op.create_check_constraint(
        "ck_users_role_valid",
        "users",
        "role IN ('ADMIN', 'GUARDIAN', 'CAREGIVER')",
    )


def downgrade() -> None:
    op.drop_constraint("ck_users_role_valid", "users", type_="check")
    op.create_check_constraint(
        "ck_users_role_valid",
        "users",
        "role IN ('USER', 'ADMIN', 'GUARDIAN', 'CAREGIVER')",
    )
