"""Allow notes scoped to a subject without a document."""
import sqlalchemy as sa
from alembic import op

revision = "dba85df321e0"
down_revision = "c2e4f81a3b79"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("notes") as batch:
        batch.add_column(sa.Column("subject_id", sa.String(36), nullable=True))
        batch.create_foreign_key("fk_notes_subject", "subjects", ["subject_id"], ["id"], ondelete="SET NULL")


def downgrade():
    with op.batch_alter_table("notes") as batch:
        batch.drop_constraint("fk_notes_subject", type_="foreignkey")
        batch.drop_column("subject_id")
