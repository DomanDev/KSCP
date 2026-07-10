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
def admin_invoice_context():
    db = SessionLocal()
    admin_email = f"admin-invoice-admin-{uuid.uuid4()}@example.com"
    guardian_email = f"admin-invoice-guardian-{uuid.uuid4()}@example.com"

    admin = User(
        email=admin_email,
        name="Invoice Admin",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.ADMIN.value,
    )
    guardian = User(
        email=guardian_email,
        name="Invoice Guardian",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )

    try:
        db.add_all([admin, guardian])
        db.flush()
        patient = Patient(
            guardian_id=guardian.id,
            name="Invoice Patient",
            gender="FEMALE",
            profile={},
        )
        caregiver = Caregiver(
            name="Invoice Caregiver",
            phone="010-2222-3333",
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
            hourly_rate=Decimal("22000.00"),
            start_date=date(2026, 7, 1),
            end_date=date(2026, 7, 31),
            status="ACTIVE",
            requested_by=guardian.id,
        )
        db.add(assignment)
        db.commit()
        db.refresh(admin)
        db.refresh(guardian)
        db.refresh(patient)
        db.refresh(caregiver)
        db.refresh(assignment)

        yield {
            "admin": admin,
            "guardian": guardian,
            "patient": patient,
            "caregiver": caregiver,
            "assignment": assignment,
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
        db.query(Caregiver).filter(Caregiver.id == caregiver.id).delete(
            synchronize_session=False
        )
        db.query(User).filter(User.email.in_([admin_email, guardian_email])).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()


def test_admin_can_create_list_update_and_view_invoice(admin_invoice_context) -> None:
    create_response = client.post(
        "/api/admin/invoices",
        headers=admin_invoice_context["admin_headers"],
        json={
            "caregiver_assignment_id": str(admin_invoice_context["assignment"].id),
            "period_start": "2026-07-01",
            "period_end": "2026-07-31",
        },
    )

    assert create_response.status_code == 201
    created = create_response.json()
    assert created["invoice_number"].startswith("INV-202607-")
    assert created["patient_name"] == "Invoice Patient"
    assert created["caregiver_name"] == "Invoice Caregiver"
    assert created["guardian_name"] == "Invoice Guardian"
    assert created["status"] == "DRAFT"
    assert created["total_amount"] == "0.00"
    assert created["line_items"] == []

    list_response = client.get(
        "/api/admin/invoices",
        headers=admin_invoice_context["admin_headers"],
        params={"search": "Invoice Patient"},
    )

    assert list_response.status_code == 200
    listed = list_response.json()
    assert listed["summary"]["draft_amount"] == "0.00"
    assert any(item["id"] == created["id"] for item in listed["items"])

    update_response = client.patch(
        f"/api/admin/invoices/{created['id']}",
        headers=admin_invoice_context["admin_headers"],
        json={"status": "PAID"},
    )

    assert update_response.status_code == 200
    updated = update_response.json()
    assert updated["status"] == "PAID"
    assert updated["paid_at"] is not None

    detail_response = client.get(
        f"/api/admin/invoices/{created['id']}",
        headers=admin_invoice_context["admin_headers"],
    )

    assert detail_response.status_code == 200
    detail = detail_response.json()
    assert detail["id"] == created["id"]
    assert detail["daily_summaries"] == []
    assert detail["service_summaries"] == []


def test_admin_invoice_rejects_duplicate_assignment_period(admin_invoice_context) -> None:
    payload = {
        "caregiver_assignment_id": str(admin_invoice_context["assignment"].id),
        "period_start": "2026-07-01",
        "period_end": "2026-07-31",
    }
    first_response = client.post(
        "/api/admin/invoices",
        headers=admin_invoice_context["admin_headers"],
        json=payload,
    )
    duplicate_response = client.post(
        "/api/admin/invoices",
        headers=admin_invoice_context["admin_headers"],
        json=payload,
    )

    assert first_response.status_code == 201
    assert duplicate_response.status_code == 409


def test_non_admin_cannot_access_admin_invoice_endpoints(admin_invoice_context) -> None:
    response = client.get(
        "/api/admin/invoices",
        headers=admin_invoice_context["guardian_headers"],
    )

    assert response.status_code == 403
