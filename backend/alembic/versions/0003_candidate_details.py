from alembic import op
import sqlalchemy as sa

revision = "0003_candidate_details"
down_revision = "0002_accounts"

def upgrade():
    op.add_column("candidates", sa.Column("phone", sa.String(40)))
    op.add_column("candidates", sa.Column("location", sa.String(160)))
    op.add_column("candidates", sa.Column("resume_filename", sa.String(255)))

def downgrade():
    op.drop_column("candidates", "resume_filename")
    op.drop_column("candidates", "location")
    op.drop_column("candidates", "phone")
