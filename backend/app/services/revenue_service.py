from datetime import date
from decimal import Decimal

from sqlalchemy import case, func
from sqlalchemy.orm import Session

from app.models.caregiver import Caregiver
from app.models.invoice import Invoice, InvoiceStatus
from app.models.patient import Patient
from app.schemas.invoice import InvoiceSummary
from app.schemas.revenue import (
    RevenueCaregiverContribution,
    RevenueMonthlyBreakdown,
    RevenueRead,
    RevenueStatusBreakdown,
    RevenueSummary,
    RevenueTrendPoint,
)
from app.services.invoice_service import InvoiceService


class RevenueService:
    @staticmethod
    def get_admin_revenue(
        db: Session,
        *,
        period_start: date | None = None,
        period_end: date | None = None,
        granularity: str = "month",
    ) -> RevenueRead:
        if period_start is not None and period_end is not None and period_end < period_start:
            raise ValueError("Revenue period end cannot be before start date.")
        if granularity not in {"day", "week", "month"}:
            raise ValueError("Revenue granularity must be day, week, or month.")

        filtered_query = RevenueService._filtered_invoice_query(
            db,
            period_start=period_start,
            period_end=period_end,
        )

        return RevenueRead(
            period_start=period_start,
            period_end=period_end,
            granularity=granularity,
            summary=RevenueService._build_summary(filtered_query),
            status_breakdown=RevenueService._build_status_breakdown(filtered_query),
            monthly_breakdown=RevenueService._build_monthly_breakdown(
                db,
                period_start=period_start,
                period_end=period_end,
            ),
            trend=RevenueService._build_trend(
                db,
                period_start=period_start,
                period_end=period_end,
                granularity=granularity,
            ),
            caregiver_contributions=RevenueService._build_caregiver_contributions(
                db,
                period_start=period_start,
                period_end=period_end,
            ),
            invoice_fee_details=RevenueService._build_invoice_fee_details(
                db,
                period_start=period_start,
                period_end=period_end,
            ),
            recent_invoices=RevenueService._build_recent_invoices(
                db,
                period_start=period_start,
                period_end=period_end,
            ),
        )

    @staticmethod
    def _filtered_invoice_query(
        db: Session,
        *,
        period_start: date | None,
        period_end: date | None,
    ):
        query = db.query(Invoice)
        if period_start is not None:
            query = query.filter(Invoice.period_end >= period_start)
        if period_end is not None:
            query = query.filter(Invoice.period_start <= period_end)
        return query

    @staticmethod
    def _build_summary(query) -> RevenueSummary:
        row = query.with_entities(
            func.coalesce(func.sum(Invoice.total_amount), 0),
            func.coalesce(
                func.sum(
                    case(
                        (Invoice.status == InvoiceStatus.PAID.value, Invoice.total_amount),
                        else_=0,
                    )
                ),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (Invoice.status == InvoiceStatus.PAID.value, Invoice.platform_fee_amount),
                        else_=0,
                    )
                ),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (
                            Invoice.status.in_(
                                [InvoiceStatus.SENT.value, InvoiceStatus.DRAFT.value]
                            ),
                            Invoice.platform_fee_amount,
                        ),
                        else_=0,
                    )
                ),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (Invoice.status == InvoiceStatus.OVERDUE.value, Invoice.platform_fee_amount),
                        else_=0,
                    )
                ),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (Invoice.status == InvoiceStatus.PAID.value, Invoice.caregiver_payout_amount),
                        else_=0,
                    )
                ),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (Invoice.status == InvoiceStatus.SENT.value, Invoice.total_amount),
                        else_=0,
                    )
                ),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (Invoice.status == InvoiceStatus.OVERDUE.value, Invoice.total_amount),
                        else_=0,
                    )
                ),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (Invoice.status == InvoiceStatus.DRAFT.value, Invoice.total_amount),
                        else_=0,
                    )
                ),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (Invoice.status == InvoiceStatus.DISPUTED.value, Invoice.total_amount),
                        else_=0,
                    )
                ),
                0,
            ),
        ).one()

        return RevenueSummary(
            total_billed_amount=Decimal(str(row[0])),
            paid_amount=Decimal(str(row[1])),
            platform_fee_amount=Decimal(str(row[2])),
            confirmed_platform_fee_amount=Decimal(str(row[2])),
            unconfirmed_platform_fee_amount=Decimal(str(row[3])),
            overdue_platform_fee_amount=Decimal(str(row[4])),
            caregiver_payout_amount=Decimal(str(row[5])),
            sent_amount=Decimal(str(row[6])),
            overdue_amount=Decimal(str(row[7])),
            draft_amount=Decimal(str(row[8])),
            disputed_amount=Decimal(str(row[9])),
        )

    @staticmethod
    def _build_status_breakdown(query) -> list[RevenueStatusBreakdown]:
        rows = (
            query.with_entities(
                Invoice.status,
                func.coalesce(func.sum(Invoice.total_amount), 0),
                func.count(Invoice.id),
            )
            .group_by(Invoice.status)
            .all()
        )
        amounts = {
            status: (Decimal(str(amount)), count)
            for status, amount, count in rows
        }
        return [
            RevenueStatusBreakdown(
                status=status.value,
                amount=amounts.get(status.value, (Decimal("0.00"), 0))[0],
                count=amounts.get(status.value, (Decimal("0.00"), 0))[1],
            )
            for status in InvoiceStatus
        ]

    @staticmethod
    def _build_monthly_breakdown(
        db: Session,
        *,
        period_start: date | None,
        period_end: date | None,
    ) -> list[RevenueMonthlyBreakdown]:
        query = RevenueService._filtered_invoice_query(
            db,
            period_start=period_start,
            period_end=period_end,
        )
        month_expr = func.to_char(Invoice.period_start, "YYYY-MM")
        rows = (
            query.with_entities(
                month_expr.label("month"),
                func.coalesce(func.sum(Invoice.total_amount), 0),
                func.coalesce(
                    func.sum(
                        case(
                            (Invoice.status == InvoiceStatus.PAID.value, Invoice.total_amount),
                            else_=0,
                        )
                    ),
                    0,
                ),
                func.coalesce(
                    func.sum(
                        case(
                            (Invoice.status == InvoiceStatus.PAID.value, Invoice.platform_fee_amount),
                            else_=0,
                        )
                    ),
                    0,
                ),
                func.coalesce(
                    func.sum(
                        case(
                            (
                                Invoice.status == InvoiceStatus.PAID.value,
                                Invoice.caregiver_payout_amount,
                            ),
                            else_=0,
                        )
                    ),
                    0,
                ),
                func.count(Invoice.id),
            )
            .group_by(month_expr)
            .order_by(month_expr.desc())
            .limit(12)
            .all()
        )
        return [
            RevenueMonthlyBreakdown(
                month=month,
                total_billed_amount=Decimal(str(total_amount)),
                paid_amount=Decimal(str(paid_amount)),
                platform_fee_amount=Decimal(str(platform_fee_amount)),
                caregiver_payout_amount=Decimal(str(caregiver_payout_amount)),
                invoice_count=count,
            )
            for (
                month,
                total_amount,
                paid_amount,
                platform_fee_amount,
                caregiver_payout_amount,
                count,
            ) in rows
        ]

    @staticmethod
    def _period_expression(granularity: str):
        if granularity == "day":
            return func.to_char(Invoice.period_start, "YYYY-MM-DD")
        if granularity == "week":
            return func.to_char(func.date_trunc("week", Invoice.period_start), "YYYY-MM-DD")
        return func.to_char(Invoice.period_start, "YYYY-MM")

    @staticmethod
    def _build_trend(
        db: Session,
        *,
        period_start: date | None,
        period_end: date | None,
        granularity: str,
    ) -> list[RevenueTrendPoint]:
        query = RevenueService._filtered_invoice_query(
            db,
            period_start=period_start,
            period_end=period_end,
        )
        period_expr = RevenueService._period_expression(granularity)
        rows = (
            query.with_entities(
                period_expr.label("period"),
                func.coalesce(func.sum(Invoice.total_amount), 0),
                func.coalesce(
                    func.sum(
                        case(
                            (Invoice.status == InvoiceStatus.PAID.value, Invoice.total_amount),
                            else_=0,
                        )
                    ),
                    0,
                ),
                func.coalesce(func.sum(Invoice.platform_fee_amount), 0),
            )
            .group_by(period_expr)
            .order_by(period_expr.asc())
            .all()
        )
        return [
            RevenueTrendPoint(
                period=period,
                total_billed_amount=Decimal(str(total_amount)),
                paid_amount=Decimal(str(paid_amount)),
                platform_fee_amount=Decimal(str(platform_fee_amount)),
            )
            for period, total_amount, paid_amount, platform_fee_amount in rows
        ]

    @staticmethod
    def _build_caregiver_contributions(
        db: Session,
        *,
        period_start: date | None,
        period_end: date | None,
    ) -> list[RevenueCaregiverContribution]:
        query = (
            db.query(Invoice, Caregiver)
            .join(Caregiver, Invoice.caregiver_id == Caregiver.id)
        )
        if period_start is not None:
            query = query.filter(Invoice.period_end >= period_start)
        if period_end is not None:
            query = query.filter(Invoice.period_start <= period_end)

        rows = (
            query.with_entities(
                Caregiver.id,
                Caregiver.name,
                func.coalesce(func.sum(Invoice.total_amount), 0),
                func.coalesce(
                    func.sum(
                        case(
                            (Invoice.status == InvoiceStatus.PAID.value, Invoice.total_amount),
                            else_=0,
                        )
                    ),
                    0,
                ),
                func.coalesce(func.sum(Invoice.platform_fee_amount), 0),
            )
            .group_by(Caregiver.id, Caregiver.name)
            .order_by(func.coalesce(func.sum(Invoice.platform_fee_amount), 0).desc())
            .limit(50)
            .all()
        )
        return [
            RevenueCaregiverContribution(
                caregiver_id=str(caregiver_id),
                caregiver_name=caregiver_name,
                total_billed_amount=Decimal(str(total_amount)),
                paid_amount=Decimal(str(paid_amount)),
                platform_fee_amount=Decimal(str(platform_fee_amount)),
            )
            for caregiver_id, caregiver_name, total_amount, paid_amount, platform_fee_amount in rows
        ]

    @staticmethod
    def _build_invoice_fee_details(
        db: Session,
        *,
        period_start: date | None,
        period_end: date | None,
    ) -> list[InvoiceSummary]:
        query = (
            db.query(Invoice, Patient, Caregiver)
            .join(Patient, Invoice.patient_id == Patient.id)
            .join(Caregiver, Invoice.caregiver_id == Caregiver.id)
        )
        if period_start is not None:
            query = query.filter(Invoice.period_end >= period_start)
        if period_end is not None:
            query = query.filter(Invoice.period_start <= period_end)

        rows = (
            query.order_by(Invoice.period_start.desc(), Invoice.created_at.desc(), Invoice.id.desc())
            .limit(100)
            .all()
        )
        return [
            InvoiceService._build_summary(invoice, patient, caregiver)
            for invoice, patient, caregiver in rows
        ]

    @staticmethod
    def _build_recent_invoices(
        db: Session,
        *,
        period_start: date | None,
        period_end: date | None,
    ) -> list[InvoiceSummary]:
        query = (
            db.query(Invoice, Patient, Caregiver)
            .join(Patient, Invoice.patient_id == Patient.id)
            .join(Caregiver, Invoice.caregiver_id == Caregiver.id)
        )
        if period_start is not None:
            query = query.filter(Invoice.period_end >= period_start)
        if period_end is not None:
            query = query.filter(Invoice.period_start <= period_end)

        rows = (
            query.order_by(Invoice.created_at.desc(), Invoice.id.desc())
            .limit(10)
            .all()
        )
        return [
            InvoiceService._build_summary(invoice, patient, caregiver)
            for invoice, patient, caregiver in rows
        ]
