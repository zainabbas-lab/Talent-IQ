import sqlalchemy as s
from app.db.base import Base


def table(name, *columns):
    return s.Table(
        name, Base.metadata, s.Column("id", s.String(64), primary_key=True), *columns
    )


def owner():
    return s.Column(
        "owner", s.String(64), s.ForeignKey("accounts.id"), nullable=False, index=True
    )


accounts = table(
    "accounts",
    s.Column("full_name", s.String(120)),
    s.Column("email", s.String(320), unique=True, nullable=False),
    s.Column("password", s.Text, nullable=False),
)
tokens = table(
    "tokens",
    owner(),
    s.Column("kind", s.String(16)),
    s.Column("created", s.BigInteger),
    s.Column("expires", s.BigInteger),
    s.Column("device", s.String(200)),
)
events = table(
    "events", owner(), s.Column("action", s.Text), s.Column("created", s.BigInteger)
)
attempts = table(
    "attempts",
    s.Column("bucket", s.String(64), index=True),
    s.Column("created", s.BigInteger),
)
