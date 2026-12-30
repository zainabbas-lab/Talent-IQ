from alembic import op
import sqlalchemy as sa

revision = "0006_candidate_job_title"
down_revision = "0005_full_name"


def upgrade():
    columns = sa.inspect(op.get_bind()).get_columns("candidates")
    if not any(c["name"] == "job_title" for c in columns):
        op.add_column("candidates", sa.Column("job_title", sa.String(160)))


def downgrade():
    op.drop_column("candidates", "job_title")
