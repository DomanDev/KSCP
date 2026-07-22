import uuid
from datetime import date

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.caregiver import Caregiver
from app.models.caregiver_assignment import CaregiverAssignment
from app.models.patient import Patient
from app.models.user import User, UserRole
from app.services.auth_service import AuthService

client = TestClient(app)


@pytest.fixture()
def admin_patient_context():
    db = SessionLocal()
    admin_email = f"admin-patient-admin-{uuid.uuid4()}@example.com"
    guardian_email = f"admin-patient-guardian-{uuid.uuid4()}@example.com"
    other_guardian_email = f"admin-patient-other-{uuid.uuid4()}@example.com"
    patient_name = f"Demo Patient {uuid.uuid4()}"
    other_patient_name = f"Other Patient {uuid.uuid4()}"

    admin = User(
        email=admin_email,
        name="Admin User",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.ADMIN.value,
    )
    guardian = User(
        email=guardian_email,
        name="Guardian One",
        phone="010-1000-8750",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    other_guardian = User(
        email=other_guardian_email,
        name="Guardian Two",
        phone="010-2000-8750",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )

    try:
        db.add_all([admin, guardian, other_guardian])
        db.flush()

        patient = Patient(
            guardian_id=guardian.id,
            name=patient_name,
            birth_date=date(1945, 1, 1),
            gender="FEMALE",
            relation="PARENT",
            phone="010-9999-0000",
            diagnosis="Sensitive diagnosis should not be in list response.",
            cognitive_status="SEVERE_DEMENTIA",
            mobility_status="WHEELCHAIR",
            address="Sensitive address should not be in list response.",
            memo="Sensitive memo should not be in list response.",
            care_status="REGISTERED",
            profile={"sensitive_note": "Do not expose profile in admin list."},
        )
        other_patient = Patient(
            guardian_id=other_guardian.id,
            name=other_patient_name,
            birth_date=None,
            gender="MALE",
            cognitive_status="NORMAL",
            mobility_status="INDEPENDENT",
            care_status="REGISTERED",
            profile={},
        )
        db.add_all([patient, other_patient])
        db.flush()
        caregiver = Caregiver(
            name=f"APCare {str(uuid.uuid4())[:8]}",
            services=["신체"],
            service_regions=["마포구"],
            languages=["한국어"],
            certifications=[],
            preferred_work_types=[],
            availability={},
            profile={},
        )
        db.add(caregiver)
        db.flush()
        assignment = CaregiverAssignment(
            patient_id=patient.id,
            guardian_id=guardian.id,
            caregiver_id=caregiver.id,
            start_date=date(2026, 7, 1),
            end_date=date(2026, 7, 31),
            status="REQUESTED",
            requested_by=guardian.id,
        )
        db.add(assignment)
        db.commit()
        db.refresh(admin)
        db.refresh(guardian)
        db.refresh(other_guardian)
        db.refresh(patient)
        db.refresh(other_patient)

        yield {
            "admin": admin,
            "guardian": guardian,
            "patient": patient,
            "other_patient": other_patient,
            "patient_name": patient_name,
            "admin_headers": {"Authorization": f"Bearer {create_access_token(admin.id)}"},
            "guardian_headers": {"Authorization": f"Bearer {create_access_token(guardian.id)}"},
            "caregiver": caregiver,
        }
    finally:
        db.rollback()
        db.query(CaregiverAssignment).filter(
            CaregiverAssignment.guardian_id.in_([guardian.id, other_guardian.id])
        ).delete(synchronize_session=False)
        db.query(Patient).filter(
            Patient.guardian_id.in_([guardian.id, other_guardian.id])
        ).delete(synchronize_session=False)
        db.query(Caregiver).filter(Caregiver.id == caregiver.id).delete(
            synchronize_session=False
        )
        db.query(User).filter(
            User.email.in_([admin_email, guardian_email, other_guardian_email])
        ).delete(synchronize_session=False)
        db.commit()
        db.close()


def test_admin_can_list_patients_with_guardian_summary(admin_patient_context) -> None:
    response = client.get(
        "/api/admin/patients",
        headers=admin_patient_context["admin_headers"],
        params={"search": admin_patient_context["patient_name"]},
    )

    assert response.status_code == 200
    patients = response.json()
    assert len(patients) == 1
    patient = patients[0]
    assert patient["id"] == str(admin_patient_context["patient"].id)
    assert patient["guardian_id"] == str(admin_patient_context["guardian"].id)
    assert patient["guardian_name"] == "Guardian One"
    assert patient["guardian_phone"] == "010-1000-8750"
    assert patient["name"] == admin_patient_context["patient_name"]
    assert patient["birth_date"] == "1945-01-01"
    assert patient["age"] is not None
    assert patient["gender"] == "FEMALE"
    assert patient["cognitive_status"] == "SEVERE_DEMENTIA"
    assert patient["mobility_status"] == "WHEELCHAIR"
    assert patient["care_status"] == "REGISTERED"
    assert patient["assignment_count"] == 1
    assert patient["care_record_count"] == 0
    assert patient["schedule_count"] == 0
    assert "diagnosis" not in patient
    assert "address" not in patient
    assert "memo" not in patient
    assert "profile" not in patient
    assert "Sensitive" not in str(patient)


def test_admin_patient_list_supports_status_filters(admin_patient_context) -> None:
    response = client.get(
        "/api/admin/patients",
        headers=admin_patient_context["admin_headers"],
        params={
            "gender": "FEMALE",
            "cognitive_status": "SEVERE_DEMENTIA",
            "mobility_status": "WHEELCHAIR",
            "care_status": "REGISTERED",
        },
    )

    assert response.status_code == 200
    patients = response.json()
    assert [patient["id"] for patient in patients] == [str(admin_patient_context["patient"].id)]


def test_non_admin_cannot_list_admin_patients(admin_patient_context) -> None:
    response = client.get(
        "/api/admin/patients",
        headers=admin_patient_context["guardian_headers"],
    )

    assert response.status_code == 403
