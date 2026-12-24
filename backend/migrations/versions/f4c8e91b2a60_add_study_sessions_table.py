"""add_study_sessions_table

Revision ID: f4c8e91b2a60
Revises: e7a2b49c1d30
Create Date: 2026-12-18 23:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'f4c8e91b2a60'
down_revision: Union[str, Sequence[str], None] = 'e7a2b49c1d30'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create study_sessions table for tracking study time and daily streaks."""
    op.create_table(
        'study_sessions',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('user_id', sa.String(length=36), nullable=False),
        sa.Column('duration_seconds', sa.Integer(), nullable=False),
        sa.Column('goal', sa.Text(), nullable=True),
        sa.Column(
            'document_ids',
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column('studied_date', sa.Date(), nullable=False),
        sa.Column(
            'created_at',
            sa.DateTime(timezone=True),
            server_default=sa.text('now()'),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_study_sessions_user_id', 'study_sessions', ['user_id'], unique=False)
    op.create_index(
        'ix_study_sessions_studied_date',
        'study_sessions',
        ['studied_date'],
        unique=False,
    )


def downgrade() -> None:
    """Drop study_sessions table."""
    op.drop_index('ix_study_sessions_studied_date', table_name='study_sessions')
    op.drop_index('ix_study_sessions_user_id', table_name='study_sessions')
    op.drop_table('study_sessions')
