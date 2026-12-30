from alembic import op
import sqlalchemy as sa

revision = "0005_full_name"
down_revision = "0004_resume_hash"


def upgrade():
    # 0002 creates fresh databases from the current accounts metadata.
    columns = sa.inspect(op.get_bind()).get_columns("accounts")
    if not any(c["name"] == "full_name" for c in columns):
        op.add_column("accounts", sa.Column("full_name", sa.String(120)))


def downgrade():
    op.drop_column("accounts", "full_name")
