"""Add walk-in sales ledger.

Revision ID: 20261222_0003
Revises: 20261222_0002
Create Date: 2026-12-22
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20261222_0003"
down_revision: str | None = "20261222_0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "walk_in_sales",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("unit_price", sa.Integer(), nullable=False),
        sa.Column("amount", sa.Integer(), nullable=False),
        sa.Column(
            "sold_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("voided_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("void_reason", sa.Text(), nullable=True),
        sa.CheckConstraint("quantity > 0", name="ck_walk_in_sales_quantity_positive"),
        sa.CheckConstraint("unit_price >= 0", name="ck_walk_in_sales_unit_price_nonnegative"),
        sa.CheckConstraint("amount >= 0", name="ck_walk_in_sales_amount_nonnegative"),
        sa.CheckConstraint(
            "(voided_at IS NULL AND void_reason IS NULL) OR "
            "(voided_at IS NOT NULL AND length(void_reason) > 0)",
            name="ck_walk_in_sales_void_reason",
        ),
    )
    op.create_index("ix_walk_in_sales_sold_at", "walk_in_sales", ["sold_at"])


def downgrade() -> None:
    op.drop_index("ix_walk_in_sales_sold_at", table_name="walk_in_sales")
    op.drop_table("walk_in_sales")
