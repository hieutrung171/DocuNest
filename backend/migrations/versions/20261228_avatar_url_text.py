"""widen users.avatar_url to Text for persistent data URI storage

Revision ID: 9a7f3c2d81e4
Revises: c4371d50ef5e
Create Date: 2026-12-28 17:36:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "9a7f3c2d81e4"
down_revision: Union[str, Sequence[str], None] = "c4371d50ef5e"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column(
        "users",
        "avatar_url",
        existing_type=sa.String(length=500),
        type_=sa.Text(),
        existing_nullable=True,
    )


def downgrade() -> None:
    op.alter_column(
        "users",
        "avatar_url",
        existing_type=sa.Text(),
        type_=sa.String(length=500),
        existing_nullable=True,
    )
