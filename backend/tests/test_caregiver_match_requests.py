import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.caregiver_match_request import CaregiverMatchRequest
from app.models.patient import Patient
from app.models.user import User, UserRole
from app.services.auth_service import AuthService


client = TestClient(app)


@pytest.fixture()
def caregiver_match_request_context():
    db = SessionLocal()

    unique_value = str(uuid.uuid4())

    guardian_email = f"match-guardian-{unique_value}@example.com"
    other_guardian_email = f"match-other-guardian-{unique_value}@example.com"
    caregiver_email = f"match-caregiver-{unique_value}@example.com"
    inactive_caregiver_email = (
        f"match-inactive-caregiver-{unique_value}@example.com"
    )
    normal_user_email = f"match-user-{unique_value}@example.com"

    guardian = User(
        email=guardian_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
        is_active=True,
    )

    other_guardian = User(
        email=other_guardian_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
        is_active=True,
    )

    caregiver = User(
        email=caregiver_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.CAREGIVER.value,
        is_active=True,
    )

    inactive_caregiver = User(
        email=inactive_caregiver_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.CAREGIVER.value,
        is_active=False,
    )

    normal_user = User(
        email=normal_user_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.CAREGIVER.value,
        is_active=True,
    )

    try:
        db.add_all(
            [
                guardian,
                other_guardian,
                caregiver,
                inactive_caregiver,
                normal_user,
            ]
        )
        db.flush()

        patient = Patient(
            guardian_id=guardian.id,
            name="매칭 테스트 환자",
            care_status="REGISTERED",
            profile={},
        )

        other_guardian_patient = Patient(
            guardian_id=other_guardian.id,
            name="다른 보호자의 환자",
            care_status="REGISTERED",
            profile={},
        )

        db.add_all([patient, other_guardian_patient])
        db.commit()

        db.refresh(guardian)
        db.refresh(other_guardian)
        db.refresh(caregiver)
        db.refresh(inactive_caregiver)
        db.refresh(normal_user)
        db.refresh(patient)
        db.refresh(other_guardian_patient)

        yield {
            "guardian_id": str(guardian.id),
            "other_guardian_id": str(other_guardian.id),
            "caregiver_id": str(caregiver.id),
            "inactive_caregiver_id": str(inactive_caregiver.id),
            "normal_user_id": str(normal_user.id),
            "patient_id": str(patient.id),
            "other_guardian_patient_id": str(
                other_guardian_patient.id
            ),
            "guardian_headers": {
                "Authorization": (
                    f"Bearer {create_access_token(guardian.id)}"
                )
            },
            "other_guardian_headers": {
                "Authorization": (
                    f"Bearer {create_access_token(other_guardian.id)}"
                )
            },
            "normal_user_headers": {
                "Authorization": (
                    f"Bearer {create_access_token(normal_user.id)}"
                )
            },
        }
    finally:
        db.rollback()

        db.query(CaregiverMatchRequest).filter(
            CaregiverMatchRequest.guardian_id.in_(
                [guardian.id, other_guardian.id]
            )
        ).delete(synchronize_session=False)

        db.query(Patient).filter(
            Patient.id.in_(
                [patient.id, other_guardian_patient.id]
            )
        ).delete(synchronize_session=False)

        db.query(User).filter(
            User.email.in_(
                [
                    guardian_email,
                    other_guardian_email,
                    caregiver_email,
                    inactive_caregiver_email,
                    normal_user_email,
                ]
            )
        ).delete(synchronize_session=False)

        db.commit()
        db.close()


def test_guardian_can_create_caregiver_match_request(
    caregiver_match_request_context,
) -> None:
    response = client.post(
        "/api/caregiver-match-requests/",
        headers=caregiver_match_request_context["guardian_headers"],
        json={
            "patient_id": caregiver_match_request_context["patient_id"],
            "caregiver_id": caregiver_match_request_context[
                "caregiver_id"
            ],
            "request_message": "평일 오전 돌봄을 요청합니다.",
        },
    )

    assert response.status_code == 201

    result = response.json()

    assert (
        result["patient_id"]
        == caregiver_match_request_context["patient_id"]
    )
    assert (
        result["guardian_id"]
        == caregiver_match_request_context["guardian_id"]
    )
    assert (
        result["caregiver_id"]
        == caregiver_match_request_context["caregiver_id"]
    )
    assert result["status"] == "PENDING"
    assert result["request_message"] == "평일 오전 돌봄을 요청합니다."
    assert result["response_message"] is None
    assert result["responded_at"] is None

    db = SessionLocal()

    try:
        patient = (
            db.query(Patient)
            .filter(
                Patient.id
                == uuid.UUID(
                    caregiver_match_request_context["patient_id"]
                )
            )
            .first()
        )

        assert patient is not None
        assert patient.care_status == "MATCHING"
    finally:
        db.close()


def test_duplicate_pending_request_is_rejected(
    caregiver_match_request_context,
) -> None:
    request_data = {
        "patient_id": caregiver_match_request_context["patient_id"],
        "caregiver_id": caregiver_match_request_context[
            "caregiver_id"
        ],
        "request_message": "간병 요청 테스트",
    }

    first_response = client.post(
        "/api/caregiver-match-requests/",
        headers=caregiver_match_request_context["guardian_headers"],
        json=request_data,
    )

    second_response = client.post(
        "/api/caregiver-match-requests/",
        headers=caregiver_match_request_context["guardian_headers"],
        json=request_data,
    )

    assert first_response.status_code == 201
    assert second_response.status_code == 409
    assert (
        second_response.json()["detail"]
        == "해당 간병인에게 대기 중인 신청이 이미 존재합니다."
    )


def test_guardian_cannot_request_for_another_guardians_patient(
    caregiver_match_request_context,
) -> None:
    response = client.post(
        "/api/caregiver-match-requests/",
        headers=caregiver_match_request_context["guardian_headers"],
        json={
            "patient_id": caregiver_match_request_context[
                "other_guardian_patient_id"
            ],
            "caregiver_id": caregiver_match_request_context[
                "caregiver_id"
            ],
        },
    )

    assert response.status_code == 404


def test_non_guardian_cannot_create_match_request(
    caregiver_match_request_context,
) -> None:
    response = client.post(
        "/api/caregiver-match-requests/",
        headers=caregiver_match_request_context["normal_user_headers"],
        json={
            "patient_id": caregiver_match_request_context["patient_id"],
            "caregiver_id": caregiver_match_request_context[
                "caregiver_id"
            ],
        },
    )

    assert response.status_code == 403


def test_inactive_caregiver_cannot_receive_match_request(
    caregiver_match_request_context,
) -> None:
    response = client.post(
        "/api/caregiver-match-requests/",
        headers=caregiver_match_request_context["guardian_headers"],
        json={
            "patient_id": caregiver_match_request_context["patient_id"],
            "caregiver_id": caregiver_match_request_context[
                "inactive_caregiver_id"
            ],
        },
    )

    assert response.status_code == 404


def test_unauthenticated_request_is_rejected(
    caregiver_match_request_context,
) -> None:
    response = client.post(
        "/api/caregiver-match-requests/",
        json={
            "patient_id": caregiver_match_request_context["patient_id"],
            "caregiver_id": caregiver_match_request_context[
                "caregiver_id"
            ],
        },
    )

    assert response.status_code == 401
