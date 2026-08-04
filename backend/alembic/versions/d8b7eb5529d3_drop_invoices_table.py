"""drop invoices table

Revision ID: d8b7eb5529d3
Revises: 0152103c3950
Create Date: 2026-08-04 09:22:00.556866
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa



revision: str = 'd8b7eb5529d3'
down_revision: Union[str, None] = '0152103c3950'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_table("invoices")


def downgrade() -> None:
    op.create_table(
        "invoices",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("invoice_number", sa.String(length=40), nullable=False),
        sa.Column("caregiver_assignment_id", sa.UUID(), nullable=False),
        sa.Column("patient_id", sa.UUID(), nullable=False),
        sa.Column("guardian_id", sa.UUID(), nullable=False),
        sa.Column("caregiver_id", sa.UUID(), nullable=False),
        sa.Column("period_start", sa.Date(), nullable=False),
        sa.Column("period_end", sa.Date(), nullable=False),
        sa.Column("total_amount", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("platform_fee_rate", sa.Numeric(precision=5, scale=4), nullable=False),
        sa.Column("platform_fee_amount", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("caregiver_payout_amount", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("status", sa.String(length=30), nullable=False),
        sa.Column("issued_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('DRAFT', 'SENT', 'PAID', 'OVERDUE', 'DISPUTED', 'CANCELLED')",
            name="ck_invoices_status_valid",
        ),
        sa.CheckConstraint(
            "period_end >= period_start",
            name="ck_invoices_period_valid",
        ),
        sa.ForeignKeyConstraint(
            ["caregiver_assignment_id"],
            ["caregiver_assignments.id"],
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["caregiver_id"],
            ["caregivers.id"],
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["guardian_id"],
            ["users.id"],
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["patient_id"],
            ["patients.id"],
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "caregiver_assignment_id",
            "period_start",
            "period_end",
            name="uq_invoices_assignment_period",
        ),
    )
    op.create_index(
        op.f("ix_invoices_caregiver_assignment_id"),
        "invoices",
        ["caregiver_assignment_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_invoices_caregiver_id"),
        "invoices",
        ["caregiver_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_invoices_guardian_id"),
        "invoices",
        ["guardian_id"],
        unique=False,
    )
    op.create_index(op.f("ix_invoices_id"), "invoices", ["id"], unique=False)
    op.create_index(
        op.f("ix_invoices_invoice_number"),
        "invoices",
        ["invoice_number"],
        unique=True,
    )
    op.create_index(
        op.f("ix_invoices_patient_id"),
        "invoices",
        ["patient_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_invoices_period_end"),
        "invoices",
        ["period_end"],
        unique=False,
    )
    op.create_index(
        op.f("ix_invoices_period_start"),
        "invoices",
        ["period_start"],
        unique=False,
    )
    op.create_index(
        op.f("ix_invoices_status"),
        "invoices",
        ["status"],
        unique=False,
    )

