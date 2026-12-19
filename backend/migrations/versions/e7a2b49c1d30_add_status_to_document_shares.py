"""add_status_to_document_shares

Revision ID: e7a2b49c1d30
Revises: a3f9d12e8c41
Create Date: 2026-12-18 18:52:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e7a2b49c1d30'
down_revision: Union[str, Sequence[str], None] = 'a3f9d12e8c41'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add status column to document_shares; existing shares default to accepted, new shares default to pending."""
    op.add_column(
        'document_shares',
        sa.Column(
            'status',
            sa.String(length=20),
            server_default='accepted',
            nullable=False,
        ),
    )
    op.alter_column(
        'document_shares',
        'status',
        existing_type=sa.String(length=20),
        server_default='pending',
        existing_nullable=False,
    )


def downgrade() -> None:
    """Remove status column from document_shares."""
    op.drop_column('document_shares', 'status')
