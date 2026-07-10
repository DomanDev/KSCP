from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class InvoiceCreate(BaseModel):
    caregiver_assignment_id: UUID
    period_start: date
    period_end: date


class InvoiceUpdate(BaseModel):
    status: str | None = Field(default=None, max_length=30)


class InvoiceSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    invoice_number: str
    caregiver_assignment_id: UUID
    patient_id: UUID
    guardian_id: UUID
    caregiver_id: UUID
    patient_name: str | None = None
    caregiver_name: str | None = None
    period_start: date
    period_end: date
    total_amount: Decimal
    platform_fee_amount: Decimal
    caregiver_payout_amount: Decimal
    status: str
    issued_at: datetime | None
    paid_at: datetime | None
    created_at: datetime
    updated_at: datetime


class InvoiceDailySummary(BaseModel):
    day: str
    hours: Decimal
    amount: Decimal


class InvoiceServiceSummary(BaseModel):
    service: str
    hours: Decimal


class InvoiceLineItemRead(BaseModel):
    service_date: date
    weekday: str
    work_time: str
    hours: Decimal
    rate_type: str
    hourly_rate: Decimal
    services: list[str]
    amount: Decimal


class InvoiceRead(InvoiceSummary):
    guardian_name: str | None = None
    platform_fee_rate: Decimal
    daily_summaries: list[InvoiceDailySummary] = Field(default_factory=list)
    service_summaries: list[InvoiceServiceSummary] = Field(default_factory=list)
    line_items: list[InvoiceLineItemRead] = Field(default_factory=list)


class InvoiceDashboardSummary(BaseModel):
    paid_amount: Decimal
    sent_amount: Decimal
    overdue_amount: Decimal
    draft_amount: Decimal


class InvoiceListResponse(BaseModel):
    summary: InvoiceDashboardSummary
    items: list[InvoiceSummary]
