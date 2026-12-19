"""add_completed_goals_to_study_sessions

Revision ID: c2e4f81a3b79
Revises: a8d3c21e9f05
Create Date: 2026-12-19 01:55:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'c2e4f81a3b79'
down_revision: Union[str, Sequence[str], None] = 'a8d3c21e9f05'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add completed_goals JSONB column to study_sessions."""
    op.add_column(
        'study_sessions',
        sa.Column(
            'completed_goals',
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    """Drop completed_goals column from study_sessions."""
    op.drop_column('study_sessions', 'completed_goals')
