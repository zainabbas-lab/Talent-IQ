from alembic import op
import sqlalchemy as sa

revision = "0007_resume_tasks"
down_revision = "0006_candidate_job_title"


def upgrade():
    op.create_table(
        "resume_tasks",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("owner", sa.String(64), nullable=False),
        sa.Column("job_id", sa.String(36), nullable=False),
        sa.Column("filename", sa.String(255), nullable=False),
        sa.Column("content", sa.LargeBinary(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="queued"),
        sa.Column("result", sa.JSON(), nullable=True),
        sa.Column("error", sa.Text(), nullable=True),
        sa.Column("agent_steps", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_resume_tasks_owner", "resume_tasks", ["owner"])
    op.create_index("ix_resume_tasks_job_id", "resume_tasks", ["job_id"])
    op.create_index("ix_resume_tasks_status", "resume_tasks", ["status"])


def downgrade():
    op.drop_index("ix_resume_tasks_status", table_name="resume_tasks")
    op.drop_index("ix_resume_tasks_job_id", table_name="resume_tasks")
    op.drop_index("ix_resume_tasks_owner", table_name="resume_tasks")
    op.drop_table("resume_tasks")
