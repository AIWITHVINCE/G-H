"""Add persistent rate-limit buckets.

Revision ID: 20261222_0002
Revises: 20261222_0001
Create Date: 2026-12-22
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20261222_0002"
down_revision: str | None = "20261222_0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "rate_limit_buckets",
        sa.Column("bucket_key", sa.String(length=64), primary_key=True),
        sa.Column("window_started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("request_count", sa.Integer(), nullable=False),
        sa.CheckConstraint("request_count > 0", name="ck_rate_limit_request_count_positive"),
    )


def downgrade() -> None:
    op.drop_table("rate_limit_buckets")
