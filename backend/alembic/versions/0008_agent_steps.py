from alembic import op
import sqlalchemy as sa

revision = "0008_agent_steps"
down_revision = "0007_resume_tasks"


def upgrade():
    columns = sa.inspect(op.get_bind()).get_columns("resume_tasks")
    if not any(column["name"] == "agent_steps" for column in columns):
        op.add_column("resume_tasks", sa.Column("agent_steps", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("resume_tasks", "agent_steps")
