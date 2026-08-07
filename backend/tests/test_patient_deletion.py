import uuid
from datetime import date

import pytest
from fastapi.testclient import (
    TestClient,
)

from app.core.security import (
    create_access_token,
)
from app.db.session import SessionLocal
from app.main import app
from app.models.care_record import (
    CareRecord,
)
from app.models.caregiver import (
    Caregiver,
    CaregiverStatus,
)
from app.models.caregiver_assignment import (
    CaregiverAssignment,
    CaregiverAssignmentStatus,
)
from app.models.caregiver_match_request import (
    CaregiverMatchRequest,
    CaregiverMatchRequestStatus,
)
from app.models.patient import Patient
from app.models.user import (
    User,
    UserRole,
)
from app.models.audit_log import AuditLog, AuditLogAction, AuditRiskLevel
from app.services.auth_service import (
    AuthService,
)


client = TestClient(app)


@pytest.fixture()
def patient_delete_context():
    db = SessionLocal()

    suffix = uuid.uuid4().hex

    guardian_email = (
        "patient-delete-guardian-"
        f"{suffix}@example.com"
    )

    other_guardian_email = (
        "patient-delete-other-"
        f"{suffix}@example.com"
    )

    caregiver_email = (
        "patient-delete-caregiver-"
        f"{suffix}@example.com"
    )

    guardian = User(
        email=guardian_email,
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.GUARDIAN.value,
    )

    other_guardian = User(
        email=other_guardian_email,
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.GUARDIAN.value,
    )

    caregiver_user = User(
        email=caregiver_email,
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.CAREGIVER.value,
    )

    try:
        db.add_all(
            [
                guardian,
                other_guardian,
                caregiver_user,
            ]
        )

        db.flush()

        caregiver = Caregiver(
            user_id=caregiver_user.id,
            name="삭제 테스트 간병인",
            phone="010-1234-5678",
            services=[],
            service_regions=[],
            languages=["한국어"],
            certifications=[],
            preferred_work_types=[],
            availability={},
            status=(
                CaregiverStatus
                .ACTIVE.value
            ),
            profile={},
        )

        db.add(caregiver)
        db.commit()

        db.refresh(guardian)
        db.refresh(other_guardian)
        db.refresh(caregiver_user)
        db.refresh(caregiver)

        yield {
            "guardian": guardian,
            "other_guardian": (
                other_guardian
            ),
            "caregiver_user": (
                caregiver_user
            ),
            "caregiver": caregiver,
            "guardian_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(guardian.id)}"
                )
            },
            "other_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(other_guardian.id)}"
                )
            },
        }

    finally:
        db.rollback()

        guardian_ids = [
            guardian.id,
            other_guardian.id,
        ]

        db.query(AuditLog).filter(
            AuditLog.actor_user_id.in_(guardian_ids)
            | AuditLog.target_user_id.in_(guardian_ids)
        ).delete(synchronize_session=False)

        db.query(CareRecord).filter(
            CareRecord.patient_id.in_(
                db.query(Patient.id)
                .filter(
                    Patient.guardian_id
                    .in_(guardian_ids)
                )
            )
        ).delete(
            synchronize_session=False
        )

        db.query(
            CaregiverAssignment
        ).filter(
            CaregiverAssignment
            .guardian_id
            .in_(guardian_ids)
        ).delete(
            synchronize_session=False
        )

        db.query(
            CaregiverMatchRequest
        ).filter(
            CaregiverMatchRequest
            .guardian_id
            .in_(guardian_ids)
        ).delete(
            synchronize_session=False
        )

        db.query(Patient).filter(
            Patient.guardian_id.in_(
                guardian_ids
            )
        ).delete(
            synchronize_session=False
        )

        db.query(Caregiver).filter(
            Caregiver.id
            == caregiver.id
        ).delete(
            synchronize_session=False
        )

        db.query(User).filter(
            User.email.in_(
                [
                    guardian_email,
                    other_guardian_email,
                    caregiver_email,
                ]
            )
        ).delete(
            synchronize_session=False
        )

        db.commit()
        db.close()


def create_patient(
    db,
    *,
    guardian_id,
    name: str,
    care_status: str = "REGISTERED",
) -> Patient:
    patient = Patient(
        guardian_id=guardian_id,
        name=name,
        gender="FEMALE",
        care_status=care_status,
        profile={},
    )

    db.add(patient)
    db.commit()
    db.refresh(patient)

    return patient


def test_registered_patient_can_be_deleted(
    patient_delete_context,
) -> None:
    db = SessionLocal()

    try:
        patient = create_patient(
            db,
            guardian_id=(
                patient_delete_context[
                    "guardian"
                ].id
            ),
            name="삭제 가능 환자",
        )

        patient_id = patient.id

    finally:
        db.close()

    response = client.delete(
        f"/api/patients/{patient_id}",
        headers=(
            patient_delete_context[
                "guardian_headers"
            ]
        ),
    )

    assert response.status_code == 204

    db = SessionLocal()

    try:
        assert (
            db.query(Patient)
            .filter(
                Patient.id
                == patient_id
            )
            .first()
            is None
        )
        deletion_log = (
            db.query(AuditLog)
            .filter(
                AuditLog.action == AuditLogAction.PATIENT_DELETED.value,
                AuditLog.target_id == patient_id,
            )
            .one()
        )
        assert deletion_log.risk_level == AuditRiskLevel.HIGH.value
        assert deletion_log.requires_review is True
        assert deletion_log.event_metadata == {
            "endpoint": "delete_my_patient",
            "success": True,
            "patient_id": str(patient_id),
        }

    finally:
        db.close()


def test_pending_match_request_blocks_delete(
    patient_delete_context,
) -> None:
    db = SessionLocal()

    try:
        patient = create_patient(
            db,
            guardian_id=(
                patient_delete_context[
                    "guardian"
                ].id
            ),
            name="매칭 대기 환자",
            care_status="MATCHING",
        )

        match_request = (
            CaregiverMatchRequest(
                patient_id=patient.id,
                guardian_id=(
                    patient_delete_context[
                        "guardian"
                    ].id
                ),
                caregiver_id=(
                    patient_delete_context[
                        "caregiver_user"
                    ].id
                ),
                status=(
                    CaregiverMatchRequestStatus
                    .PENDING.value
                ),
            )
        )

        db.add(match_request)
        db.commit()

        patient_id = patient.id

    finally:
        db.close()

    response = client.delete(
        f"/api/patients/{patient_id}",
        headers=(
            patient_delete_context[
                "guardian_headers"
            ]
        ),
    )

    assert response.status_code == 409

    assert response.json()["detail"] == (
        "케어 기록 또는 간병인 매칭이 "
        "진행 중인 환자는 삭제할 수 없습니다."
    )


def test_assignment_blocks_delete_even_when_registered(
    patient_delete_context,
) -> None:
    db = SessionLocal()

    try:
        patient = create_patient(
            db,
            guardian_id=(
                patient_delete_context[
                    "guardian"
                ].id
            ),
            name="배정 요청 환자",
            care_status="REGISTERED",
        )

        assignment = (
            CaregiverAssignment(
                patient_id=patient.id,
                guardian_id=(
                    patient_delete_context[
                        "guardian"
                    ].id
                ),
                caregiver_id=(
                    patient_delete_context[
                        "caregiver"
                    ].id
                ),
                start_date=date.today(),
                end_date=date.today(),
                status=(
                    CaregiverAssignmentStatus
                    .REQUESTED.value
                ),
            )
        )

        db.add(assignment)
        db.commit()

        patient_id = patient.id

    finally:
        db.close()

    response = client.delete(
        f"/api/patients/{patient_id}",
        headers=(
            patient_delete_context[
                "guardian_headers"
            ]
        ),
    )

    assert response.status_code == 409


def test_care_record_blocks_delete(
    patient_delete_context,
) -> None:
    db = SessionLocal()

    try:
        patient = create_patient(
            db,
            guardian_id=(
                patient_delete_context[
                    "guardian"
                ].id
            ),
            name="돌봄 기록 환자",
        )

        assignment = (
            CaregiverAssignment(
                patient_id=patient.id,
                guardian_id=(
                    patient_delete_context[
                        "guardian"
                    ].id
                ),
                caregiver_id=(
                    patient_delete_context[
                        "caregiver"
                    ].id
                ),
                start_date=date.today(),
                end_date=date.today(),
                status=(
                    CaregiverAssignmentStatus
                    .CANCELLED.value
                ),
            )
        )

        db.add(assignment)
        db.flush()

        record = CareRecord(
            assignment_id=assignment.id,
            patient_id=patient.id,
            caregiver_id=(
                patient_delete_context[
                    "caregiver"
                ].id
            ),
            care_date=date.today(),
            checklist={},
            schedule_checklist={},
            observation={},
            meals={},
            bowel_sleep={},
            handover={},
        )

        db.add(record)
        db.commit()

        patient_id = patient.id

    finally:
        db.close()

    response = client.delete(
        f"/api/patients/{patient_id}",
        headers=(
            patient_delete_context[
                "guardian_headers"
            ]
        ),
    )

    assert response.status_code == 409


def test_rejected_and_cancelled_history_allows_delete(
    patient_delete_context,
) -> None:
    db = SessionLocal()

    try:
        patient = create_patient(
            db,
            guardian_id=(
                patient_delete_context[
                    "guardian"
                ].id
            ),
            name="종료된 매칭 환자",
        )

        match_request = (
            CaregiverMatchRequest(
                patient_id=patient.id,
                guardian_id=(
                    patient_delete_context[
                        "guardian"
                    ].id
                ),
                caregiver_id=(
                    patient_delete_context[
                        "caregiver_user"
                    ].id
                ),
                status=(
                    CaregiverMatchRequestStatus
                    .REJECTED.value
                ),
            )
        )

        assignment = (
            CaregiverAssignment(
                patient_id=patient.id,
                guardian_id=(
                    patient_delete_context[
                        "guardian"
                    ].id
                ),
                caregiver_id=(
                    patient_delete_context[
                        "caregiver"
                    ].id
                ),
                start_date=date.today(),
                end_date=date.today(),
                status=(
                    CaregiverAssignmentStatus
                    .CANCELLED.value
                ),
            )
        )

        db.add_all(
            [
                match_request,
                assignment,
            ]
        )

        db.commit()

        patient_id = patient.id

    finally:
        db.close()

    response = client.delete(
        f"/api/patients/{patient_id}",
        headers=(
            patient_delete_context[
                "guardian_headers"
            ]
        ),
    )

    assert response.status_code == 204


def test_other_guardian_cannot_delete_patient(
    patient_delete_context,
) -> None:
    db = SessionLocal()

    try:
        patient = create_patient(
            db,
            guardian_id=(
                patient_delete_context[
                    "guardian"
                ].id
            ),
            name="다른 보호자 환자",
        )

        patient_id = patient.id

    finally:
        db.close()

    response = client.delete(
        f"/api/patients/{patient_id}",
        headers=(
            patient_delete_context[
                "other_headers"
            ]
        ),
    )

    assert response.status_code == 404
