from alembic import op
import sqlalchemy as sa

revision = "0004_resume_hash"
down_revision = "0003_candidate_details"

def upgrade():
    op.add_column("candidates", sa.Column("resume_hash", sa.String(64)))
    op.create_index("ix_candidates_resume_hash", "candidates", ["resume_hash"])

def downgrade():
    op.drop_index("ix_candidates_resume_hash", table_name="candidates")
    op.drop_column("candidates", "resume_hash")
