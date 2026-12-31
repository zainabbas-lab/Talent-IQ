"""Add private, job-scoped public applications."""
from alembic import op
import sqlalchemy as sa

revision = "0010_job_applications"
down_revision = "0009_job_title_255"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("job_applications",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("job_id", sa.String(36), sa.ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False),
        sa.Column("candidate_id", sa.String(36), sa.ForeignKey("candidates.id", ondelete="SET NULL")),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("email", sa.String(254), nullable=False),
        sa.Column("phone", sa.String(40), nullable=False),
        sa.Column("location", sa.String(160), nullable=False),
        sa.Column("filename", sa.String(255), nullable=False),
        sa.Column("resume_hash", sa.String(64), nullable=False),
        sa.Column("content", sa.LargeBinary(), nullable=False),
        sa.Column("status", sa.String(30), nullable=False),
        sa.Column("report", sa.JSON()),
        sa.Column("consent_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("job_id", "email", name="uq_application_job_email"),
        sa.UniqueConstraint("job_id", "resume_hash", name="uq_application_job_resume"),
    )
    op.create_index("ix_job_applications_job_id", "job_applications", ["job_id"])


def downgrade():
    op.drop_table("job_applications")
