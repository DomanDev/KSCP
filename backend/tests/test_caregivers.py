import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.caregiver import Caregiver, CaregiverStatus
from app.models.caregiver_assignment import CaregiverAssignment
from app.models.patient import Patient
from app.models.user import User, UserRole
from app.services.auth_service import AuthService

client = TestClient(app)


@pytest.fixture()
def caregiver_context():
    db = SessionLocal()
    guardian_email = f"caregiver-guardian-{uuid.uuid4()}@example.com"
    other_guardian_email = f"caregiver-other-{uuid.uuid4()}@example.com"
    user_email = f"caregiver-user-{uuid.uuid4()}@example.com"

    guardian = User(
        email=guardian_email,
        name="Guardian User",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    other_guardian = User(
        email=other_guardian_email,
        name="Other Guardian",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    normal_user = User(
        email=user_email,
        name="Normal User",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.USER.value,
    )

    try:
        db.add_all([guardian, other_guardian, normal_user])
        db.flush()
        patient = Patient(guardian_id=guardian.id, name="Guardian Patient", profile={})
        other_patient = Patient(guardian_id=other_guardian.id, name="Other Patient", profile={})
        caregiver_name = f"Visible {str(uuid.uuid4())[:8]}"
        inactive_name = f"Inactive {str(uuid.uuid4())[:8]}"
        caregiver = Caregiver(
            name=caregiver_name,
            phone="010-9999-9999",
            services=["신체", "복약"],
            service_regions=["마포구"],
            languages=["한국어"],
            certifications=["요양보호사"],
            preferred_work_types=["평일 오전"],
            availability={"weekday": ["09-17"]},
            status=CaregiverStatus.ACTIVE.value,
            profile={"sensitive": "admin-only"},
        )
        inactive = Caregiver(
            name=inactive_name,
            services=[],
            service_regions=[],
            languages=[],
            certifications=[],
            preferred_work_types=[],
            availability={},
            status=CaregiverStatus.INACTIVE.value,
            profile={},
        )
        db.add_all([patient, other_patient, caregiver, inactive])
        db.commit()
        db.refresh(guardian)
        db.refresh(other_guardian)
        db.refresh(normal_user)
        db.refresh(patient)
        db.refresh(other_patient)
        db.refresh(caregiver)
        db.refresh(inactive)

        yield {
            "guardian": guardian,
            "patient": patient,
            "other_patient": other_patient,
            "caregiver": caregiver,
            "inactive": inactive,
            "guardian_headers": {"Authorization": f"Bearer {create_access_token(guardian.id)}"},
            "normal_headers": {"Authorization": f"Bearer {create_access_token(normal_user.id)}"},
        }
    finally:
        db.rollback()
        db.query(CaregiverAssignment).filter(
            CaregiverAssignment.guardian_id.in_([guardian.id, other_guardian.id])
        ).delete(synchronize_session=False)
        db.query(Patient).filter(
            Patient.guardian_id.in_([guardian.id, other_guardian.id])
        ).delete(synchronize_session=False)
        db.query(Caregiver).filter(
            Caregiver.id.in_([caregiver.id, inactive.id])
        ).delete(synchronize_session=False)
        db.query(User).filter(
            User.email.in_([guardian_email, other_guardian_email, user_email])
        ).delete(synchronize_session=False)
        db.commit()
        db.close()


def test_guardian_can_list_active_caregivers_without_sensitive_admin_fields(caregiver_context) -> None:
    response = client.get(
        "/api/caregivers/available",
        headers=caregiver_context["guardian_headers"],
        params={"search": "Visible"},
    )

    assert response.status_code == 200
    caregivers = response.json()
    assert len(caregivers) == 1
    caregiver = caregivers[0]
    assert caregiver["id"] == str(caregiver_context["caregiver"].id)
    assert caregiver["status"] == "ACTIVE"
    assert "phone" not in caregiver
    assert "profile" not in caregiver
    assert "sensitive" not in str(caregiver)


def test_guardian_can_create_and_cancel_assignment_for_owned_patient(caregiver_context) -> None:
    create_response = client.post(
        "/api/caregivers/assignments",
        headers=caregiver_context["guardian_headers"],
        json={
            "patient_id": str(caregiver_context["patient"].id),
            "caregiver_id": str(caregiver_context["caregiver"].id),
            "hourly_rate": "22000.00",
            "memo": "Local test memo.",
        },
    )

    assert create_response.status_code == 201
    created = create_response.json()
    assert created["status"] == "REQUESTED"
    assert created["patient_id"] == str(caregiver_context["patient"].id)
    assert created["guardian_id"] == str(caregiver_context["guardian"].id)
    assert created["caregiver_id"] == str(caregiver_context["caregiver"].id)
    assert created["patient_name"] == "Guardian Patient"
    assert created["caregiver_name"].startswith("Visible")

    list_response = client.get(
        "/api/caregivers/assignments/me",
        headers=caregiver_context["guardian_headers"],
    )
    assert list_response.status_code == 200
    assert [assignment["id"] for assignment in list_response.json()] == [created["id"]]

    cancel_response = client.patch(
        f"/api/caregivers/assignments/{created['id']}/cancel",
        headers=caregiver_context["guardian_headers"],
    )
    assert cancel_response.status_code == 200
    assert cancel_response.json()["status"] == "CANCELLED"


def test_guardian_cannot_create_assignment_for_another_guardians_patient(caregiver_context) -> None:
    response = client.post(
        "/api/caregivers/assignments",
        headers=caregiver_context["guardian_headers"],
        json={
            "patient_id": str(caregiver_context["other_patient"].id),
            "caregiver_id": str(caregiver_context["caregiver"].id),
        },
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Patient not found."


def test_non_guardian_cannot_use_guardian_caregiver_endpoints(caregiver_context) -> None:
    response = client.get(
        "/api/caregivers/available",
        headers=caregiver_context["normal_headers"],
    )

    assert response.status_code == 403
