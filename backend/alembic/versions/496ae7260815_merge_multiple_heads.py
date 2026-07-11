"""merge multiple heads

Revision ID: 496ae7260815
Revises: 246e8987d51e, 8ffdcaa424ad
Create Date: 2026-07-11 20:52:45.605268
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa



revision: str = '496ae7260815'
down_revision: Union[str, None] = ('246e8987d51e', '8ffdcaa424ad')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass

