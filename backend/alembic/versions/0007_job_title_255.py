"""Allow job titles up to 255 characters.

Revision ID: 0009_job_title_255
Revises: 0008_agent_steps
"""

from alembic import op


revision = "0009_job_title_255"
down_revision = "0008_agent_steps"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("jobs", "title", type_=__import__("sqlalchemy").String(255))


def downgrade() -> None:
    op.alter_column("jobs", "title", type_=__import__("sqlalchemy").String(160))
