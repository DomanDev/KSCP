from datetime import date
from decimal import Decimal

from pydantic import BaseModel

from app.schemas.invoice import InvoiceSummary


class RevenueSummary(BaseModel):
    total_billed_amount: Decimal
    paid_amount: Decimal
    platform_fee_amount: Decimal
    confirmed_platform_fee_amount: Decimal
    unconfirmed_platform_fee_amount: Decimal
    overdue_platform_fee_amount: Decimal
    caregiver_payout_amount: Decimal
    sent_amount: Decimal
    overdue_amount: Decimal
    draft_amount: Decimal
    disputed_amount: Decimal


class RevenueStatusBreakdown(BaseModel):
    status: str
    amount: Decimal
    count: int


class RevenueMonthlyBreakdown(BaseModel):
    month: str
    total_billed_amount: Decimal
    paid_amount: Decimal
    platform_fee_amount: Decimal
    caregiver_payout_amount: Decimal
    invoice_count: int


class RevenueTrendPoint(BaseModel):
    period: str
    total_billed_amount: Decimal
    paid_amount: Decimal
    platform_fee_amount: Decimal


class RevenueCaregiverContribution(BaseModel):
    caregiver_id: str
    caregiver_name: str | None
    total_billed_amount: Decimal
    paid_amount: Decimal
    platform_fee_amount: Decimal


class RevenueRead(BaseModel):
    period_start: date | None
    period_end: date | None
    granularity: str
    summary: RevenueSummary
    status_breakdown: list[RevenueStatusBreakdown]
    monthly_breakdown: list[RevenueMonthlyBreakdown]
    trend: list[RevenueTrendPoint]
    caregiver_contributions: list[RevenueCaregiverContribution]
    invoice_fee_details: list[InvoiceSummary]
    recent_invoices: list[InvoiceSummary]
