from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import UUID

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.caregiver import Caregiver
from app.models.caregiver_assignment import CaregiverAssignment
from app.models.invoice import Invoice, InvoiceStatus
from app.models.patient import Patient
from app.models.user import User
from app.schemas.invoice import (
    InvoiceDashboardSummary,
    InvoiceListResponse,
    InvoiceRead,
    InvoiceSummary,
)


class InvoiceService:
    ALLOWED_STATUSES = {status.value for status in InvoiceStatus}
    PLATFORM_FEE_RATE = Decimal("0.1000")

    @staticmethod
    def list_admin_invoices(
        db: Session,
        *,
        skip: int = 0,
        limit: int = 50,
        search: str | None = None,
        status: str | None = None,
    ) -> InvoiceListResponse:
        if status is not None and status not in InvoiceService.ALLOWED_STATUSES:
            raise ValueError("Invalid invoice status.")

        query = (
            db.query(Invoice, Patient, Caregiver)
            .join(Patient, Invoice.patient_id == Patient.id)
            .join(Caregiver, Invoice.caregiver_id == Caregiver.id)
        )

        if search:
            keyword = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    Invoice.invoice_number.ilike(keyword),
                    Patient.name.ilike(keyword),
                    Caregiver.name.ilike(keyword),
                )
            )
        if status:
            query = query.filter(Invoice.status == status)

        rows = (
            query.order_by(Invoice.created_at.desc(), Invoice.id.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

        return InvoiceListResponse(
            summary=InvoiceService._build_dashboard_summary(query),
            items=[
                InvoiceService._build_summary(invoice, patient, caregiver)
                for invoice, patient, caregiver in rows
            ],
        )

    @staticmethod
    def get_dashboard_summary(db: Session) -> InvoiceDashboardSummary:
        return InvoiceService._build_dashboard_summary(db.query(Invoice))

    @staticmethod
    def _build_dashboard_summary(query) -> InvoiceDashboardSummary:
        rows = (
            query.with_entities(Invoice.status, func.coalesce(func.sum(Invoice.total_amount), 0))
            .group_by(Invoice.status)
            .all()
        )
        amounts = {status: Decimal(str(amount)) for status, amount in rows}
        return InvoiceDashboardSummary(
            paid_amount=amounts.get(InvoiceStatus.PAID.value, Decimal("0.00")),
            sent_amount=amounts.get(InvoiceStatus.SENT.value, Decimal("0.00")),
            overdue_amount=amounts.get(InvoiceStatus.OVERDUE.value, Decimal("0.00")),
            draft_amount=amounts.get(InvoiceStatus.DRAFT.value, Decimal("0.00")),
        )

    @staticmethod
    def get_invoice(db: Session, invoice_id: UUID) -> Invoice | None:
        return db.query(Invoice).filter(Invoice.id == invoice_id).first()

    @staticmethod
    def create_invoice(
        db: Session,
        *,
        assignment: CaregiverAssignment,
        period_start,
        period_end,
    ) -> Invoice:
        if period_end < period_start:
            raise ValueError("Invoice period end cannot be before start date.")

        existing = (
            db.query(Invoice)
            .filter(
                Invoice.caregiver_assignment_id == assignment.id,
                Invoice.period_start == period_start,
                Invoice.period_end == period_end,
            )
            .first()
        )
        if existing is not None:
            raise ValueError("Invoice already exists for this assignment and period.")

        total_amount = Decimal("0.00")
        platform_fee_amount, caregiver_payout_amount = InvoiceService._split_amount(total_amount)
        invoice = Invoice(
            invoice_number=InvoiceService._next_invoice_number(db, period_start),
            caregiver_assignment_id=assignment.id,
            patient_id=assignment.patient_id,
            guardian_id=assignment.guardian_id,
            caregiver_id=assignment.caregiver_id,
            period_start=period_start,
            period_end=period_end,
            total_amount=total_amount,
            platform_fee_rate=InvoiceService.PLATFORM_FEE_RATE,
            platform_fee_amount=platform_fee_amount,
            caregiver_payout_amount=caregiver_payout_amount,
            status=InvoiceStatus.DRAFT.value,
        )
        db.add(invoice)
        db.commit()
        db.refresh(invoice)
        return invoice

    @staticmethod
    def update_invoice(
        db: Session,
        invoice: Invoice,
        update_data: dict,
    ) -> Invoice:
        status = update_data.get("status")
        if status is not None:
            if status not in InvoiceService.ALLOWED_STATUSES:
                raise ValueError("Invalid invoice status.")
            invoice.status = status
            now = datetime.now(timezone.utc)
            if status == InvoiceStatus.SENT.value and invoice.issued_at is None:
                invoice.issued_at = now
            if status == InvoiceStatus.PAID.value and invoice.paid_at is None:
                invoice.paid_at = now
            if status != InvoiceStatus.PAID.value:
                invoice.paid_at = None

        db.commit()
        db.refresh(invoice)
        return invoice

    @staticmethod
    def build_invoice_read(db: Session, invoice: Invoice) -> InvoiceRead:
        patient = db.query(Patient).filter(Patient.id == invoice.patient_id).first()
        guardian = db.query(User).filter(User.id == invoice.guardian_id).first()
        caregiver = db.query(Caregiver).filter(Caregiver.id == invoice.caregiver_id).first()
        summary = InvoiceService._build_summary(invoice, patient, caregiver)
        return InvoiceRead(
            **summary.model_dump(),
            guardian_name=guardian.name if guardian is not None else None,
            platform_fee_rate=invoice.platform_fee_rate,
            daily_summaries=[],
            service_summaries=[],
            line_items=[],
        )

    @staticmethod
    def _build_summary(
        invoice: Invoice,
        patient: Patient | None,
        caregiver: Caregiver | None,
    ) -> InvoiceSummary:
        return InvoiceSummary(
            id=invoice.id,
            invoice_number=invoice.invoice_number,
            caregiver_assignment_id=invoice.caregiver_assignment_id,
            patient_id=invoice.patient_id,
            guardian_id=invoice.guardian_id,
            caregiver_id=invoice.caregiver_id,
            patient_name=patient.name if patient is not None else None,
            caregiver_name=caregiver.name if caregiver is not None else None,
            period_start=invoice.period_start,
            period_end=invoice.period_end,
            total_amount=invoice.total_amount,
            platform_fee_amount=invoice.platform_fee_amount,
            caregiver_payout_amount=invoice.caregiver_payout_amount,
            status=invoice.status,
            issued_at=invoice.issued_at,
            paid_at=invoice.paid_at,
            created_at=invoice.created_at,
            updated_at=invoice.updated_at,
        )

    @staticmethod
    def _split_amount(total_amount: Decimal) -> tuple[Decimal, Decimal]:
        platform_fee = (total_amount * InvoiceService.PLATFORM_FEE_RATE).quantize(
            Decimal("0.01"),
            rounding=ROUND_HALF_UP,
        )
        return platform_fee, total_amount - platform_fee

    @staticmethod
    def _next_invoice_number(db: Session, period_start) -> str:
        prefix = f"INV-{period_start:%Y%m}"
        count = db.query(func.count(Invoice.id)).filter(Invoice.invoice_number.ilike(f"{prefix}-%")).scalar()
        return f"{prefix}-{int(count or 0) + 1:04d}"
