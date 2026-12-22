"""Create the initial water station schema.

Revision ID: 20261222_0001
Revises:
Create Date: 2026-12-22
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20261222_0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "admins",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.CheckConstraint("id = 1", name="ck_admins_singleton"),
    )
    op.create_index("ix_admins_email", "admins", ["email"], unique=True)

    op.create_table(
        "orders",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("tracking_code", sa.String(length=16), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("purok", sa.String(length=120), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("unit_price", sa.Integer(), nullable=False),
        sa.Column("delivery_fee", sa.Integer(), nullable=False),
        sa.Column("total", sa.Integer(), nullable=False),
        sa.Column("fulfillment", sa.String(length=10), nullable=False),
        sa.Column("status", sa.String(length=12), nullable=False),
        sa.Column("admin_note", sa.Text(), nullable=False, server_default=""),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("quantity > 0", name="ck_orders_quantity_positive"),
        sa.CheckConstraint("unit_price >= 0", name="ck_orders_unit_price_nonnegative"),
        sa.CheckConstraint("delivery_fee >= 0", name="ck_orders_delivery_fee_nonnegative"),
        sa.CheckConstraint("total >= 0", name="ck_orders_total_nonnegative"),
        sa.CheckConstraint("fulfillment IN ('PICKUP', 'DELIVERY')", name="ck_orders_fulfillment"),
        sa.CheckConstraint(
            "status IN ('PLACED', 'NOTICED', 'PROCESSING', 'READY', 'RECEIVED', 'CANCELLED')",
            name="ck_orders_status",
        ),
        sa.CheckConstraint("length(admin_note) <= 200", name="ck_orders_admin_note_length"),
    )
    op.create_index("ix_orders_tracking_code", "orders", ["tracking_code"], unique=True)
    op.create_index("ix_orders_status", "orders", ["status"])
    op.create_index("ix_orders_created_at", "orders", ["created_at"])
    op.create_index("ix_orders_archived_at", "orders", ["archived_at"])

    op.create_table(
        "sales",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("order_id", sa.Integer(), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("amount", sa.Integer(), nullable=False),
        sa.Column("delivery_fee", sa.Integer(), nullable=False),
        sa.Column(
            "received_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.CheckConstraint("order_id > 0", name="ck_sales_order_id_positive"),
        sa.CheckConstraint("quantity > 0", name="ck_sales_quantity_positive"),
        sa.CheckConstraint("amount >= 0", name="ck_sales_amount_nonnegative"),
        sa.CheckConstraint("delivery_fee >= 0", name="ck_sales_delivery_fee_nonnegative"),
        sa.UniqueConstraint("order_id", name="uq_sales_order_id"),
    )
    op.create_index("ix_sales_received_at", "sales", ["received_at"])

    op.create_table(
        "expenses",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("category", sa.String(length=40), nullable=False),
        sa.Column("amount", sa.Integer(), nullable=False),
        sa.Column("spent_on", sa.Date(), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.CheckConstraint("amount >= 0", name="ck_expenses_amount_nonnegative"),
        sa.CheckConstraint(
            "category IN ('Maintenance', 'Water Refilling Station', 'Electricity', 'Supplies', 'Other')",
            name="ck_expenses_category",
        ),
    )
    op.create_index("ix_expenses_spent_on", "expenses", ["spent_on"])

    op.create_table(
        "settings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("unit_price", sa.Integer(), nullable=False),
        sa.Column("delivery_fee", sa.Integer(), nullable=False, server_default="500"),
        sa.Column("is_open", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.CheckConstraint("id = 1", name="ck_settings_singleton"),
        sa.CheckConstraint("unit_price >= 0", name="ck_settings_unit_price_nonnegative"),
        sa.CheckConstraint("delivery_fee >= 0", name="ck_settings_delivery_fee_nonnegative"),
    )


def downgrade() -> None:
    op.drop_table("settings")
    op.drop_index("ix_expenses_spent_on", table_name="expenses")
    op.drop_table("expenses")
    op.drop_index("ix_sales_received_at", table_name="sales")
    op.drop_table("sales")
    op.drop_index("ix_orders_archived_at", table_name="orders")
    op.drop_index("ix_orders_created_at", table_name="orders")
    op.drop_index("ix_orders_status", table_name="orders")
    op.drop_index("ix_orders_tracking_code", table_name="orders")
    op.drop_table("orders")
    op.drop_index("ix_admins_email", table_name="admins")
    op.drop_table("admins")
