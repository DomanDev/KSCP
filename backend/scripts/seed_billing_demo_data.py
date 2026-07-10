from __future__ import annotations

import sys
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.db.session import SessionLocal
from app.models.caregiver import Caregiver, CaregiverStatus
from app.models.caregiver_assignment import CaregiverAssignment, CaregiverAssignmentStatus
from app.models.invoice import Invoice, InvoiceStatus
from app.models.patient import Patient
from app.models.user import User, UserRole
from app.services.auth_service import AuthService

DEMO_EMAIL_PREFIX = "billing-demo"
DEMO_PASSWORD = "demo-password-123"
INVOICE_PREFIX = "INV-DEMO"
PLATFORM_FEE_RATE = Decimal("0.1000")


def split_amount(total_amount: Decimal) -> tuple[Decimal, Decimal]:
    platform_fee = (total_amount * PLATFORM_FEE_RATE).quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP,
    )
    return platform_fee, total_amount - platform_fee


def delete_existing_demo_data(db) -> int:
    invoices = db.query(Invoice).filter(Invoice.invoice_number.like(f"{INVOICE_PREFIX}-%")).all()
    invoice_count = len(invoices)
    for invoice in invoices:
        db.delete(invoice)

    demo_users = db.query(User).filter(User.email.like(f"{DEMO_EMAIL_PREFIX}-%")).all()
    demo_user_ids = [user.id for user in demo_users]

    if demo_user_ids:
        db.query(CaregiverAssignment).filter(
            CaregiverAssignment.guardian_id.in_(demo_user_ids)
        ).delete(synchronize_session=False)
        db.query(Patient).filter(Patient.guardian_id.in_(demo_user_ids)).delete(
            synchronize_session=False
        )

    db.query(Caregiver).filter(Caregiver.name.like("Billing Demo Caregiver %")).delete(
        synchronize_session=False
    )

    for user in demo_users:
        db.delete(user)

    db.flush()
    return invoice_count


def create_user(db, *, email: str, name: str, role: UserRole, phone: str | None = None) -> User:
    user = User(
        email=email,
        name=name,
        phone=phone,
        password_hash=AuthService.hash_password(DEMO_PASSWORD),
        role=role.value,
        is_active=True,
        is_verified=True,
    )
    db.add(user)
    db.flush()
    return user


def create_caregiver(db, *, index: int, user: User) -> Caregiver:
    caregiver = Caregiver(
        user_id=user.id,
        name=f"Billing Demo Caregiver {index}",
        phone=f"010-4100-{index:04d}",
        gender="FEMALE" if index % 2 else "MALE",
        birth_date=date(1980 + index, 1, 1),
        experience_years=4 + index,
        introduction="Billing demo caregiver profile. Not real care data.",
        services=["신체 돌봄", "식사·영양", "생활 가사"],
        service_regions=["마포구", "동대문구"],
        languages=["한국어"],
        certifications=["요양보호사"],
        preferred_work_types=["평일 오전", "평일 야간"],
        availability={"weekday": ["09-17"], "weekend": ["10-14"]},
        base_hourly_rate=Decimal("20000.00") + Decimal(index * 800),
        rating=Decimal("4.60"),
        review_count=20 + index,
        status=CaregiverStatus.ACTIVE.value,
        profile={"source": "seed_billing_demo_data"},
    )
    db.add(caregiver)
    db.flush()
    return caregiver


def create_invoice(
    db,
    *,
    invoice_number: str,
    assignment: CaregiverAssignment,
    period_start: date,
    period_end: date,
    total_amount: Decimal,
    status: InvoiceStatus,
    issued_at: datetime | None = None,
    paid_at: datetime | None = None,
) -> Invoice:
    platform_fee, caregiver_payout = split_amount(total_amount)
    invoice = Invoice(
        invoice_number=invoice_number,
        caregiver_assignment_id=assignment.id,
        patient_id=assignment.patient_id,
        guardian_id=assignment.guardian_id,
        caregiver_id=assignment.caregiver_id,
        period_start=period_start,
        period_end=period_end,
        total_amount=total_amount,
        platform_fee_rate=PLATFORM_FEE_RATE,
        platform_fee_amount=platform_fee,
        caregiver_payout_amount=caregiver_payout,
        status=status.value,
        issued_at=issued_at,
        paid_at=paid_at,
    )
    db.add(invoice)
    db.flush()
    return invoice


def main() -> int:
    db = SessionLocal()
    try:
        deleted_invoice_count = delete_existing_demo_data(db)
        now = datetime.now(timezone.utc)

        demo_rows = [
            {
                "patient_name": "청구 데모 환자 1",
                "caregiver_index": 1,
                "invoice_number": "INV-DEMO-202604-0060",
                "period_start": date(2026, 3, 30),
                "period_end": date(2026, 4, 28),
                "total_amount": Decimal("1944250.00"),
                "status": InvoiceStatus.PAID,
                "paid_at": now,
            },
            {
                "patient_name": "청구 데모 환자 2",
                "caregiver_index": 2,
                "invoice_number": "INV-DEMO-202604-0059",
                "period_start": date(2026, 3, 30),
                "period_end": date(2026, 4, 28),
                "total_amount": Decimal("1341472.00"),
                "status": InvoiceStatus.PAID,
                "paid_at": now,
            },
            {
                "patient_name": "청구 데모 환자 3",
                "caregiver_index": 3,
                "invoice_number": "INV-DEMO-202604-0058",
                "period_start": date(2026, 3, 30),
                "period_end": date(2026, 4, 28),
                "total_amount": Decimal("2030784.00"),
                "status": InvoiceStatus.SENT,
                "paid_at": None,
            },
            {
                "patient_name": "청구 데모 환자 4",
                "caregiver_index": 4,
                "invoice_number": "INV-DEMO-202604-0057",
                "period_start": date(2026, 3, 30),
                "period_end": date(2026, 4, 28),
                "total_amount": Decimal("1532608.00"),
                "status": InvoiceStatus.OVERDUE,
                "paid_at": None,
            },
            {
                "patient_name": "청구 데모 환자 5",
                "caregiver_index": 5,
                "invoice_number": "INV-DEMO-202607-0001",
                "period_start": date(2026, 7, 1),
                "period_end": date(2026, 7, 31),
                "total_amount": Decimal("7726196.00"),
                "status": InvoiceStatus.DRAFT,
                "paid_at": None,
            },
        ]

        created_invoices = []
        for index, row in enumerate(demo_rows, start=1):
            guardian = create_user(
                db,
                email=f"{DEMO_EMAIL_PREFIX}-guardian-{index}@example.com",
                name=f"청구 데모 보호자 {index}",
                role=UserRole.GUARDIAN,
                phone=f"010-5200-{index:04d}",
            )
            caregiver_user = create_user(
                db,
                email=f"{DEMO_EMAIL_PREFIX}-caregiver-{index}@example.com",
                name=f"청구 데모 간병인 {index}",
                role=UserRole.CAREGIVER,
                phone=f"010-6200-{index:04d}",
            )
            patient = Patient(
                guardian_id=guardian.id,
                name=row["patient_name"],
                birth_date=date(1940 + index, 4, 29),
                gender="FEMALE",
                relation="PARENT",
                cognitive_status="MODERATE_DEMENTIA" if index % 2 else "NORMAL",
                mobility_status="WHEELCHAIR" if index % 2 else "INDEPENDENT",
                care_status="REGISTERED",
                profile={"source": "seed_billing_demo_data"},
            )
            caregiver = create_caregiver(db, index=row["caregiver_index"], user=caregiver_user)
            db.add(patient)
            db.flush()

            assignment = CaregiverAssignment(
                patient_id=patient.id,
                guardian_id=guardian.id,
                caregiver_id=caregiver.id,
                hourly_rate=caregiver.base_hourly_rate,
                start_date=row["period_start"],
                end_date=row["period_end"],
                status=CaregiverAssignmentStatus.ACTIVE.value,
                memo="Billing demo assignment. Not real care data.",
                requested_by=guardian.id,
                approved_by=guardian.id,
                approved_at=now,
            )
            db.add(assignment)
            db.flush()

            issued_at = now if row["status"] != InvoiceStatus.DRAFT else None
            created_invoices.append(
                create_invoice(
                    db,
                    invoice_number=row["invoice_number"],
                    assignment=assignment,
                    period_start=row["period_start"],
                    period_end=row["period_end"],
                    total_amount=row["total_amount"],
                    status=row["status"],
                    issued_at=issued_at,
                    paid_at=row["paid_at"],
                )
            )

        db.commit()

        print(f"Existing billing demo invoices removed: {deleted_invoice_count}")
        print(f"Billing demo invoices created: {len(created_invoices)}")
        print("Demo data is for local UI verification only. Do not use real health data.")
        return 0
    except Exception as exc:
        db.rollback()
        print(f"Failed to seed billing demo data: {exc}", file=sys.stderr)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
