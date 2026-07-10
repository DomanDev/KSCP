import uuid
from datetime import datetime, timezone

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
def received_match_request_context():
    db = SessionLocal()

    unique_value = str(uuid.uuid4())

    guardian_email = (
        f"received-guardian-{unique_value}@example.com"
    )
    caregiver_email = (
        f"received-caregiver-{unique_value}@example.com"
    )
    other_caregiver_email = (
        f"received-other-caregiver-{unique_value}@example.com"
    )
    inactive_caregiver_email = (
        f"received-inactive-caregiver-{unique_value}@example.com"
    )

    guardian = User(
        email=guardian_email,
        name="매칭 요청 보호자",
        phone="010-1111-2222",
        address="보호자 비공개 주소",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.GUARDIAN.value,
        is_active=True,
    )

    caregiver = User(
        email=caregiver_email,
        name="수신 테스트 간병인",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.CAREGIVER.value,
        is_active=True,
    )

    other_caregiver = User(
        email=other_caregiver_email,
        name="다른 간병인",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.CAREGIVER.value,
        is_active=True,
    )

    inactive_caregiver = User(
        email=inactive_caregiver_email,
        name="비활성 간병인",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.CAREGIVER.value,
        is_active=False,
    )

    try:
        db.add_all(
            [
                guardian,
                caregiver,
                other_caregiver,
                inactive_caregiver,
            ]
        )
        db.flush()

        pending_patient = Patient(
            guardian_id=guardian.id,
            name="대기 요청 환자",
            gender="여자",
            diagnosis="진단 정보",
            phone="010-3333-4444",
            address="환자 비공개 주소",
            memo="환자 비공개 메모",
            care_status="MATCHING",
            profile={
                "private_note": "응답에 포함되면 안 되는 정보"
            },
        )

        rejected_patient = Patient(
            guardian_id=guardian.id,
            name="거절 요청 환자",
            gender="남자",
            diagnosis="다른 진단 정보",
            phone="010-5555-6666",
            address="또 다른 비공개 주소",
            memo="또 다른 비공개 메모",
            care_status="MATCHING",
            profile={},
        )

        db.add_all([pending_patient, rejected_patient])
        db.flush()

        pending_request = CaregiverMatchRequest(
            patient_id=pending_patient.id,
            guardian_id=guardian.id,
            caregiver_id=caregiver.id,
            status=CaregiverMatchRequestStatus.PENDING.value,
            request_message="평일 오전 돌봄 요청",
        )

        rejected_request = CaregiverMatchRequest(
            patient_id=rejected_patient.id,
            guardian_id=guardian.id,
            caregiver_id=caregiver.id,
            status=CaregiverMatchRequestStatus.REJECTED.value,
            request_message="주말 돌봄 요청",
            response_message="일정이 맞지 않습니다.",
            responded_at=datetime.now(timezone.utc),
        )

        other_caregiver_request = CaregiverMatchRequest(
            patient_id=pending_patient.id,
            guardian_id=guardian.id,
            caregiver_id=other_caregiver.id,
            status=CaregiverMatchRequestStatus.PENDING.value,
            request_message="다른 간병인에게 보낸 요청",
        )

        db.add_all(
            [
                pending_request,
                rejected_request,
                other_caregiver_request,
            ]
        )
        db.commit()

        db.refresh(guardian)
        db.refresh(caregiver)
        db.refresh(other_caregiver)
        db.refresh(inactive_caregiver)
        db.refresh(pending_patient)
        db.refresh(rejected_patient)
        db.refresh(pending_request)
        db.refresh(rejected_request)
        db.refresh(other_caregiver_request)

        yield {
            "guardian_id": str(guardian.id),
            "caregiver_id": str(caregiver.id),
            "pending_request_id": str(pending_request.id),
            "rejected_request_id": str(rejected_request.id),
            "other_request_id": str(
                other_caregiver_request.id
            ),
            "caregiver_headers": {
                "Authorization": (
                    f"Bearer {create_access_token(caregiver.id)}"
                )
            },
            "guardian_headers": {
                "Authorization": (
                    f"Bearer {create_access_token(guardian.id)}"
                )
            },
            "inactive_caregiver_headers": {
                "Authorization": (
                    f"Bearer "
                    f"{create_access_token(inactive_caregiver.id)}"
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
                [pending_patient.id, rejected_patient.id]
            )
        ).delete(synchronize_session=False)

        db.query(User).filter(
            User.email.in_(
                [
                    guardian_email,
                    caregiver_email,
                    other_caregiver_email,
                    inactive_caregiver_email,
                ]
            )
        ).delete(synchronize_session=False)

        db.commit()
        db.close()


def test_caregiver_can_list_only_received_match_requests(
    received_match_request_context,
) -> None:
    response = client.get(
        "/api/caregiver-match-requests/received",
        headers=received_match_request_context[
            "caregiver_headers"
        ],
    )

    assert response.status_code == 200

    results = response.json()
    result_ids = {result["id"] for result in results}

    assert len(results) == 2
    assert (
        received_match_request_context["pending_request_id"]
        in result_ids
    )
    assert (
        received_match_request_context["rejected_request_id"]
        in result_ids
    )
    assert (
        received_match_request_context["other_request_id"]
        not in result_ids
    )

    for result in results:
        assert (
            result["caregiver_id"]
            == received_match_request_context["caregiver_id"]
        )

        assert result["guardian"] == {
            "id": received_match_request_context["guardian_id"],
            "name": "매칭 요청 보호자",
        }

        assert "patient" in result
        assert "phone" not in result["patient"]
        assert "address" not in result["patient"]
        assert "memo" not in result["patient"]
        assert "profile" not in result["patient"]

        assert "email" not in result["guardian"]
        assert "phone" not in result["guardian"]
        assert "address" not in result["guardian"]


def test_caregiver_can_filter_received_requests_by_status(
    received_match_request_context,
) -> None:
    response = client.get(
        (
            "/api/caregiver-match-requests/received"
            "?status=PENDING"
        ),
        headers=received_match_request_context[
            "caregiver_headers"
        ],
    )

    assert response.status_code == 200

    results = response.json()

    assert len(results) == 1
    assert (
        results[0]["id"]
        == received_match_request_context["pending_request_id"]
    )
    assert results[0]["status"] == "PENDING"


def test_invalid_match_request_status_is_rejected(
    received_match_request_context,
) -> None:
    response = client.get(
        (
            "/api/caregiver-match-requests/received"
            "?status=INVALID"
        ),
        headers=received_match_request_context[
            "caregiver_headers"
        ],
    )

    assert response.status_code == 422


def test_non_caregiver_cannot_list_received_requests(
    received_match_request_context,
) -> None:
    response = client.get(
        "/api/caregiver-match-requests/received",
        headers=received_match_request_context[
            "guardian_headers"
        ],
    )

    assert response.status_code == 403


def test_inactive_caregiver_cannot_list_received_requests(
    received_match_request_context,
) -> None:
    response = client.get(
        "/api/caregiver-match-requests/received",
        headers=received_match_request_context[
            "inactive_caregiver_headers"
        ],
    )

    assert response.status_code == 403


def test_unauthenticated_user_cannot_list_received_requests() -> None:
    response = client.get(
        "/api/caregiver-match-requests/received"
    )

    assert response.status_code == 401