import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.caregiver_match_request import (
    CaregiverMatchRequest,
    CaregiverMatchRequestStatus,
)
from app.models.patient import Patient
from app.models.user import User, UserRole
from app.services.auth_service import AuthService


client = TestClient(app)


@pytest.fixture()
def match_request_response_context():
    db = SessionLocal()

    unique_value = str(uuid.uuid4())

    guardian_email = (
        f"response-guardian-{unique_value}@example.com"
    )
    caregiver_email = (
        f"response-caregiver-{unique_value}@example.com"
    )
    other_caregiver_email = (
        f"response-other-caregiver-{unique_value}@example.com"
    )
    normal_user_email = (
        f"response-user-{unique_value}@example.com"
    )

    guardian = User(
        email=guardian_email,
        name="응답 테스트 보호자",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.GUARDIAN.value,
        is_active=True,
    )

    caregiver = User(
        email=caregiver_email,
        name="응답 테스트 간병인",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.CAREGIVER.value,
        is_active=True,
    )

    other_caregiver = User(
        email=other_caregiver_email,
        name="다른 응답 테스트 간병인",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.CAREGIVER.value,
        is_active=True,
    )

    normal_user = User(
        email=normal_user_email,
        name="일반 사용자",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.GUARDIAN.value,
        is_active=True,
    )

    try:
        db.add_all(
            [
                guardian,
                caregiver,
                other_caregiver,
                normal_user,
            ]
        )
        db.flush()

        multiple_request_patient = Patient(
            guardian_id=guardian.id,
            name="다중 요청 환자",
            care_status="MATCHING",
            profile={},
        )

        single_request_patient = Patient(
            guardian_id=guardian.id,
            name="단일 요청 환자",
            care_status="MATCHING",
            profile={},
        )

        db.add_all(
            [
                multiple_request_patient,
                single_request_patient,
            ]
        )
        db.flush()

        caregiver_request = CaregiverMatchRequest(
            patient_id=multiple_request_patient.id,
            guardian_id=guardian.id,
            caregiver_id=caregiver.id,
            status=CaregiverMatchRequestStatus.PENDING.value,
            request_message="첫 번째 간병인 요청",
        )

        other_caregiver_request = CaregiverMatchRequest(
            patient_id=multiple_request_patient.id,
            guardian_id=guardian.id,
            caregiver_id=other_caregiver.id,
            status=CaregiverMatchRequestStatus.PENDING.value,
            request_message="두 번째 간병인 요청",
        )

        single_request = CaregiverMatchRequest(
            patient_id=single_request_patient.id,
            guardian_id=guardian.id,
            caregiver_id=caregiver.id,
            status=CaregiverMatchRequestStatus.PENDING.value,
            request_message="단일 간병인 요청",
        )

        db.add_all(
            [
                caregiver_request,
                other_caregiver_request,
                single_request,
            ]
        )
        db.commit()

        db.refresh(guardian)
        db.refresh(caregiver)
        db.refresh(other_caregiver)
        db.refresh(normal_user)
        db.refresh(multiple_request_patient)
        db.refresh(single_request_patient)
        db.refresh(caregiver_request)
        db.refresh(other_caregiver_request)
        db.refresh(single_request)

        yield {
            "guardian_id": str(guardian.id),
            "caregiver_id": str(caregiver.id),
            "other_caregiver_id": str(other_caregiver.id),
            "multiple_patient_id": str(
                multiple_request_patient.id
            ),
            "single_patient_id": str(
                single_request_patient.id
            ),
            "caregiver_request_id": str(
                caregiver_request.id
            ),
            "other_caregiver_request_id": str(
                other_caregiver_request.id
            ),
            "single_request_id": str(single_request.id),
            "caregiver_headers": {
                "Authorization": (
                    f"Bearer {create_access_token(caregiver.id)}"
                )
            },
            "other_caregiver_headers": {
                "Authorization": (
                    f"Bearer "
                    f"{create_access_token(other_caregiver.id)}"
                )
            },
            "guardian_headers": {
                "Authorization": (
                    f"Bearer {create_access_token(guardian.id)}"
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
            CaregiverMatchRequest.guardian_id == guardian.id
        ).delete(synchronize_session=False)

        db.query(Patient).filter(
            Patient.id.in_(
                [
                    multiple_request_patient.id,
                    single_request_patient.id,
                ]
            )
        ).delete(synchronize_session=False)

        db.query(User).filter(
            User.email.in_(
                [
                    guardian_email,
                    caregiver_email,
                    other_caregiver_email,
                    normal_user_email,
                ]
            )
        ).delete(synchronize_session=False)

        db.commit()
        db.close()


def test_caregiver_can_accept_match_request(
    match_request_response_context,
) -> None:
    response = client.patch(
        (
            "/api/caregiver-match-requests/"
            f"{match_request_response_context['caregiver_request_id']}"
            "/response"
        ),
        headers=match_request_response_context[
            "caregiver_headers"
        ],
        json={
            "decision": "ACCEPTED",
            "response_message": "  요청을 수락합니다.  ",
        },
    )

    assert response.status_code == 200

    result = response.json()

    assert result["status"] == "ACCEPTED"
    assert result["response_message"] == "요청을 수락합니다."
    assert result["responded_at"] is not None

    db = SessionLocal()

    try:
        patient = (
            db.query(Patient)
            .filter(
                Patient.id
                == uuid.UUID(
                    match_request_response_context[
                        "multiple_patient_id"
                    ]
                )
            )
            .first()
        )

        other_request = (
            db.query(CaregiverMatchRequest)
            .filter(
                CaregiverMatchRequest.id
                == uuid.UUID(
                    match_request_response_context[
                        "other_caregiver_request_id"
                    ]
                )
            )
            .first()
        )

        assert patient is not None
        assert patient.care_status == "MATCHED"

        assert other_request is not None
        assert other_request.status == "CANCELED"
    finally:
        db.close()


def test_rejection_keeps_patient_matching_when_other_request_exists(
    match_request_response_context,
) -> None:
    response = client.patch(
        (
            "/api/caregiver-match-requests/"
            f"{match_request_response_context['caregiver_request_id']}"
            "/response"
        ),
        headers=match_request_response_context[
            "caregiver_headers"
        ],
        json={
            "decision": "REJECTED",
            "response_message": "일정이 맞지 않습니다.",
        },
    )

    assert response.status_code == 200
    assert response.json()["status"] == "REJECTED"

    db = SessionLocal()

    try:
        patient = (
            db.query(Patient)
            .filter(
                Patient.id
                == uuid.UUID(
                    match_request_response_context[
                        "multiple_patient_id"
                    ]
                )
            )
            .first()
        )

        other_request = (
            db.query(CaregiverMatchRequest)
            .filter(
                CaregiverMatchRequest.id
                == uuid.UUID(
                    match_request_response_context[
                        "other_caregiver_request_id"
                    ]
                )
            )
            .first()
        )

        assert patient is not None
        assert patient.care_status == "MATCHING"

        assert other_request is not None
        assert other_request.status == "PENDING"
    finally:
        db.close()


def test_rejecting_last_request_resets_patient_status(
    match_request_response_context,
) -> None:
    response = client.patch(
        (
            "/api/caregiver-match-requests/"
            f"{match_request_response_context['single_request_id']}"
            "/response"
        ),
        headers=match_request_response_context[
            "caregiver_headers"
        ],
        json={
            "decision": "REJECTED",
            "response_message": None,
        },
    )

    assert response.status_code == 200
    assert response.json()["status"] == "REJECTED"

    db = SessionLocal()

    try:
        patient = (
            db.query(Patient)
            .filter(
                Patient.id
                == uuid.UUID(
                    match_request_response_context[
                        "single_patient_id"
                    ]
                )
            )
            .first()
        )

        assert patient is not None
        assert patient.care_status == "REGISTERED"
    finally:
        db.close()


def test_other_caregiver_cannot_respond_to_request(
    match_request_response_context,
) -> None:
    response = client.patch(
        (
            "/api/caregiver-match-requests/"
            f"{match_request_response_context['caregiver_request_id']}"
            "/response"
        ),
        headers=match_request_response_context[
            "other_caregiver_headers"
        ],
        json={
            "decision": "ACCEPTED",
        },
    )

    assert response.status_code == 404


def test_non_caregiver_cannot_respond_to_request(
    match_request_response_context,
) -> None:
    response = client.patch(
        (
            "/api/caregiver-match-requests/"
            f"{match_request_response_context['caregiver_request_id']}"
            "/response"
        ),
        headers=match_request_response_context[
            "guardian_headers"
        ],
        json={
            "decision": "ACCEPTED",
        },
    )

    assert response.status_code == 403


def test_processed_request_cannot_be_processed_again(
    match_request_response_context,
) -> None:
    request_url = (
        "/api/caregiver-match-requests/"
        f"{match_request_response_context['caregiver_request_id']}"
        "/response"
    )

    first_response = client.patch(
        request_url,
        headers=match_request_response_context[
            "caregiver_headers"
        ],
        json={
            "decision": "ACCEPTED",
        },
    )

    second_response = client.patch(
        request_url,
        headers=match_request_response_context[
            "caregiver_headers"
        ],
        json={
            "decision": "REJECTED",
        },
    )

    assert first_response.status_code == 200
    assert second_response.status_code == 409
    assert (
        second_response.json()["detail"]
        == "이미 처리된 매칭 요청입니다."
    )


def test_invalid_decision_is_rejected(
    match_request_response_context,
) -> None:
    response = client.patch(
        (
            "/api/caregiver-match-requests/"
            f"{match_request_response_context['caregiver_request_id']}"
            "/response"
        ),
        headers=match_request_response_context[
            "caregiver_headers"
        ],
        json={
            "decision": "PENDING",
        },
    )

    assert response.status_code == 422


def test_unauthenticated_user_cannot_respond_to_request(
    match_request_response_context,
) -> None:
    response = client.patch(
        (
            "/api/caregiver-match-requests/"
            f"{match_request_response_context['caregiver_request_id']}"
            "/response"
        ),
        json={
            "decision": "ACCEPTED",
        },
    )

    assert response.status_code == 401
