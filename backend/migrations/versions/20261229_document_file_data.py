"""add deferred binary file_data column to documents for persistent cloud storage

Revision ID: 7c2e9b4a1f83
Revises: 9a7f3c2d81e4
Create Date: 2026-12-29 00:02:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "7c2e9b4a1f83"
down_revision: Union[str, Sequence[str], None] = "9a7f3c2d81e4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("documents", sa.Column("file_data", sa.LargeBinary(), nullable=True))


def downgrade() -> None:
    op.drop_column("documents", "file_data")
