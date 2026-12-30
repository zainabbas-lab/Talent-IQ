"""create initial jobs and candidates tables"""
from alembic import op
import sqlalchemy as sa
revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None
def upgrade() -> None:
    op.create_table("jobs", sa.Column("id", sa.String(36), primary_key=True), sa.Column("title", sa.String(160), nullable=False), sa.Column("department", sa.String(120), nullable=False), sa.Column("description", sa.Text(), nullable=False), sa.Column("required_skills", sa.JSON(), nullable=False), sa.Column("status", sa.String(30), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_table("candidates", sa.Column("id", sa.String(36), primary_key=True), sa.Column("name", sa.String(160), nullable=False), sa.Column("email", sa.String(320)), sa.Column("headline", sa.String(240), nullable=False), sa.Column("skills", sa.JSON(), nullable=False), sa.Column("years_experience", sa.Float(), nullable=False), sa.Column("stage", sa.String(30), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
def downgrade() -> None:
    op.drop_table("candidates")
    op.drop_table("jobs")
