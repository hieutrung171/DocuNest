"""add_username_and_document_shares

Revision ID: a3f9d12e8c41
Revises: 6befdbe067c6
Create Date: 2026-12-18 17:55:00.000000

"""
import re
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a3f9d12e8c41'
down_revision: Union[str, Sequence[str], None] = '6befdbe067c6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _derive_base_username(email: str) -> str:
    local_part = (email or '').strip().lower().split('@')[0]
    cleaned = re.sub(r'[^a-z0-9._-]+', '', local_part).strip('._-')
    return (cleaned or 'user')[:48]


def upgrade() -> None:
    """Upgrade schema: add users.username (backfilled) and document_shares table."""
    # 1. Add nullable username column first so existing rows can be backfilled safely
    op.add_column('users', sa.Column('username', sa.String(length=64), nullable=True))

    # 2. Backfill existing users from email prefix with collision resolution
    bind = op.get_bind()
    rows = bind.execute(
        sa.text('SELECT id, email FROM users ORDER BY created_at ASC, id ASC')
    ).fetchall()

    used: set[str] = set()
    for user_id, email in rows:
        base = _derive_base_username(email)
        candidate = base
        suffix = 1
        while candidate in used:
            suffix += 1
            candidate = f'{base[:44]}{suffix}'
        used.add(candidate)
        bind.execute(
            sa.text('UPDATE users SET username = :username WHERE id = :id'),
            {'username': candidate, 'id': user_id},
        )

    # 3. Enforce NOT NULL + UNIQUE index on users.username
    op.alter_column('users', 'username', existing_type=sa.String(length=64), nullable=False)
    op.create_index('ix_users_username', 'users', ['username'], unique=True)

    # 4. Create document_shares table
    op.create_table(
        'document_shares',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('document_id', sa.String(length=36), nullable=False),
        sa.Column('owner_id', sa.String(length=36), nullable=False),
        sa.Column('shared_with_user_id', sa.String(length=36), nullable=False),
        sa.Column('permission', sa.String(length=20), server_default='learner', nullable=False),
        sa.Column(
            'created_at',
            sa.DateTime(timezone=True),
            server_default=sa.text('now()'),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(['document_id'], ['documents.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['owner_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['shared_with_user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint(
            'document_id',
            'shared_with_user_id',
            name='uq_document_shares_doc_user',
        ),
    )
    op.create_index('ix_document_shares_document_id', 'document_shares', ['document_id'], unique=False)
    op.create_index('ix_document_shares_owner_id', 'document_shares', ['owner_id'], unique=False)
    op.create_index(
        'ix_document_shares_shared_with_user_id',
        'document_shares',
        ['shared_with_user_id'],
        unique=False,
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('ix_document_shares_shared_with_user_id', table_name='document_shares')
    op.drop_index('ix_document_shares_owner_id', table_name='document_shares')
    op.drop_index('ix_document_shares_document_id', table_name='document_shares')
    op.drop_table('document_shares')
    op.drop_index('ix_users_username', table_name='users')
    op.drop_column('users', 'username')
