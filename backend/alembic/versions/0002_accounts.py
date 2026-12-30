from alembic import op
import sqlalchemy as s
from app.db.accounts import accounts, tokens, events, attempts

revision = "0002_accounts"
down_revision = "0001_initial"


def upgrade():
    for table in (accounts, tokens, events, attempts):
        table.create(op.get_bind())
    for name in ("jobs", "candidates"):
        op.add_column(name, s.Column("owner", s.String(64)))
        op.create_index("ix_" + name + "_owner", name, ["owner"])
    op.add_column(
        "jobs", s.Column("deleted", s.Boolean, nullable=False, server_default=s.false())
    )


def downgrade():
    raise RuntimeError(
        "Restore a pre-upgrade backup to avoid exposing private records."
    )
