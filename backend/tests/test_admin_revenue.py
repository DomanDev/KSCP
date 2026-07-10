import uuid
from datetime import date
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.caregiver import Caregiver
from app.models.caregiver_assignment import CaregiverAssignment
from app.models.invoice import Invoice
from app.models.patient import Patient
from app.models.user import User, UserRole
from app.services.auth_service import AuthService

client = TestClient(app)


@pytest.fixture()
def admin_revenue_context():
    db = SessionLocal()
    admin_email = f"admin-revenue-admin-{uuid.uuid4()}@example.com"
    guardian_email = f"admin-revenue-guardian-{uuid.uuid4()}@example.com"

    admin = User(
        email=admin_email,
        name="Revenue Admin",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.ADMIN.value,
    )
    guardian = User(
        email=guardian_email,
        name="Revenue Guardian",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )

    try:
        db.add_all([admin, guardian])
        db.flush()
        patient = Patient(
            guardian_id=guardian.id,
            name="Revenue Patient",
            gender="FEMALE",
            profile={},
        )
        caregiver = Caregiver(
            name="Revenue Caregiver",
            phone="010-5555-6666",
            services=["personal_care"],
            service_regions=["seoul"],
            languages=["ko"],
            certifications=["caregiver"],
            preferred_work_types=["weekday"],
            availability={},
            profile={},
        )
        db.add_all([patient, caregiver])
        db.flush()
        assignment = CaregiverAssignment(
            patient_id=patient.id,
            guardian_id=guardian.id,
            caregiver_id=caregiver.id,
            hourly_rate=Decimal("20000.00"),
            start_date=date(2035, 7, 1),
            end_date=date(2035, 7, 31),
            status="ACTIVE",
            requested_by=guardian.id,
        )
        db.add(assignment)
        db.flush()

        invoices = [
            Invoice(
                invoice_number=f"REV-{uuid.uuid4()}",
                caregiver_assignment_id=assignment.id,
                patient_id=patient.id,
                guardian_id=guardian.id,
                caregiver_id=caregiver.id,
                period_start=date(2035, 7, 1),
                period_end=date(2035, 7, 15),
                total_amount=Decimal("100000.00"),
                platform_fee_rate=Decimal("0.1000"),
                platform_fee_amount=Decimal("10000.00"),
                caregiver_payout_amount=Decimal("90000.00"),
                status="PAID",
            ),
            Invoice(
                invoice_number=f"REV-{uuid.uuid4()}",
                caregiver_assignment_id=assignment.id,
                patient_id=patient.id,
                guardian_id=guardian.id,
                caregiver_id=caregiver.id,
                period_start=date(2035, 7, 16),
                period_end=date(2035, 7, 31),
                total_amount=Decimal("50000.00"),
                platform_fee_rate=Decimal("0.1000"),
                platform_fee_amount=Decimal("5000.00"),
                caregiver_payout_amount=Decimal("45000.00"),
                status="SENT",
            ),
            Invoice(
                invoice_number=f"REV-{uuid.uuid4()}",
                caregiver_assignment_id=assignment.id,
                patient_id=patient.id,
                guardian_id=guardian.id,
                caregiver_id=caregiver.id,
                period_start=date(2035, 8, 1),
                period_end=date(2035, 8, 31),
                total_amount=Decimal("30000.00"),
                platform_fee_rate=Decimal("0.1000"),
                platform_fee_amount=Decimal("3000.00"),
                caregiver_payout_amount=Decimal("27000.00"),
                status="OVERDUE",
            ),
        ]
        db.add_all(invoices)
        db.commit()
        db.refresh(admin)
        db.refresh(guardian)

        yield {
            "admin": admin,
            "guardian": guardian,
            "admin_headers": {"Authorization": f"Bearer {create_access_token(admin.id)}"},
            "guardian_headers": {"Authorization": f"Bearer {create_access_token(guardian.id)}"},
        }
    finally:
        db.rollback()
        db.query(Invoice).filter(Invoice.guardian_id == guardian.id).delete(
            synchronize_session=False
        )
        db.query(CaregiverAssignment).filter(
            CaregiverAssignment.guardian_id == guardian.id
        ).delete(synchronize_session=False)
        db.query(Patient).filter(Patient.guardian_id == guardian.id).delete(
            synchronize_session=False
        )
        db.query(Caregiver).filter(Caregiver.name == "Revenue Caregiver").delete(
            synchronize_session=False
        )
        db.query(User).filter(User.email.in_([admin_email, guardian_email])).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()


def test_admin_can_view_revenue_summary(admin_revenue_context) -> None:
    response = client.get(
        "/api/admin/revenue",
        headers=admin_revenue_context["admin_headers"],
        params={"period_start": "2035-07-01", "period_end": "2035-07-31"},
    )

    assert response.status_code == 200
    data = response.json()
    assert Decimal(data["summary"]["total_billed_amount"]) == Decimal("150000.00")
    assert Decimal(data["summary"]["paid_amount"]) == Decimal("100000.00")
    assert Decimal(data["summary"]["platform_fee_amount"]) == Decimal("10000.00")
    assert Decimal(data["summary"]["confirmed_platform_fee_amount"]) == Decimal("10000.00")
    assert Decimal(data["summary"]["unconfirmed_platform_fee_amount"]) == Decimal("5000.00")
    assert Decimal(data["summary"]["overdue_platform_fee_amount"]) == Decimal("0.00")
    assert Decimal(data["summary"]["caregiver_payout_amount"]) == Decimal("90000.00")
    assert Decimal(data["summary"]["sent_amount"]) == Decimal("50000.00")
    assert Decimal(data["summary"]["overdue_amount"]) == Decimal("0.00")
    assert data["granularity"] == "month"
    assert data["monthly_breakdown"][0]["month"] == "2035-07"
    assert data["trend"][0]["period"] == "2035-07"
    assert Decimal(data["trend"][0]["total_billed_amount"]) == Decimal("150000.00")
    assert Decimal(data["trend"][0]["paid_amount"]) == Decimal("100000.00")
    assert Decimal(data["trend"][0]["platform_fee_amount"]) == Decimal("15000.00")
    assert data["caregiver_contributions"][0]["caregiver_name"] == "Revenue Caregiver"
    assert Decimal(data["caregiver_contributions"][0]["total_billed_amount"]) == Decimal("150000.00")
    assert Decimal(data["caregiver_contributions"][0]["platform_fee_amount"]) == Decimal("15000.00")
    assert len(data["invoice_fee_details"]) == 2
    assert len(data["recent_invoices"]) == 2


def test_admin_revenue_rejects_invalid_period(admin_revenue_context) -> None:
    response = client.get(
        "/api/admin/revenue",
        headers=admin_revenue_context["admin_headers"],
        params={"period_start": "2026-08-31", "period_end": "2026-08-01"},
    )

    assert response.status_code == 400


def test_admin_revenue_rejects_invalid_granularity(admin_revenue_context) -> None:
    response = client.get(
        "/api/admin/revenue",
        headers=admin_revenue_context["admin_headers"],
        params={
            "period_start": "2035-07-01",
            "period_end": "2035-07-31",
            "granularity": "quarter",
        },
    )

    assert response.status_code == 400


def test_non_admin_cannot_view_revenue(admin_revenue_context) -> None:
    response = client.get(
        "/api/admin/revenue",
        headers=admin_revenue_context["guardian_headers"],
    )

    assert response.status_code == 403
