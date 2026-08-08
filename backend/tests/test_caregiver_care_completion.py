import uuid
from datetime import (
    datetime,
    timedelta,
    timezone,
)
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import (
    TestClient,
)

from app.core.security import (
    create_access_token,
)
from app.core.service_time import (
    get_service_today,
)
from app.db.session import SessionLocal
from app.main import app

from app.models.audit_log import (
    AuditLog,
)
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
from app.models.caregiver_review import (
    CaregiverReview,
)
from app.models.in_app_notification import (
    InAppNotification,
    InAppNotificationType,
)
from app.models.patient import Patient
from app.models.user import (
    User,
    UserRole,
)
from app.services.auth_service import (
    AuthService,
)


client = TestClient(app)


def build_record_payload(
    assignment_id: uuid.UUID,
    care_date,
) -> dict[str, Any]:
    return {
        "assignment_id": str(
            assignment_id
        ),
        "care_date": (
            care_date.isoformat()
        ),
        "checklist": {
            "physical-care": {
                "checked": True,
                "note": "세면 보조 완료",
            }
        },
        "observation": {
            "condition": "안정적",
        },
        "meals": {
            "lunch": "75%",
        },
        "bowel_sleep": {
            "sleep": "양호",
        },
        "handover": {
            "memo": "특이사항 없음",
        },
    }


def read_notifications(
    *,
    recipient_user_id: uuid.UUID,
    notification_type:
        InAppNotificationType,
) -> list[InAppNotification]:
    db = SessionLocal()

    try:
        return (
            db.query(InAppNotification)
            .filter(
                InAppNotification
                .recipient_user_id
                == recipient_user_id,
                InAppNotification
                .notification_type
                == notification_type.value,
            )
            .order_by(
                InAppNotification
                .created_at.asc()
            )
            .all()
        )

    finally:
        db.close()


@pytest.fixture()
def care_completion_context():
    db = SessionLocal()

    suffix = uuid.uuid4().hex
    today = get_service_today()

    guardian = User(
        email=(
            "completion-guardian-"
            f"{suffix}@example.com"
        ),
        name="완료 테스트 보호자",
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.GUARDIAN.value,
    )

    other_guardian = User(
        email=(
            "completion-other-guardian-"
            f"{suffix}@example.com"
        ),
        name="다른 보호자",
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.GUARDIAN.value,
    )

    caregiver_user = User(
        email=(
            "completion-caregiver-"
            f"{suffix}@example.com"
        ),
        name="완료 테스트 간병인 계정",
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.CAREGIVER.value,
    )

    other_caregiver_user = User(
        email=(
            "completion-other-caregiver-"
            f"{suffix}@example.com"
        ),
        name="다른 간병인 계정",
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.CAREGIVER.value,
    )

    admin = User(
        email=(
            "completion-admin-"
            f"{suffix}@example.com"
        ),
        name="완료 테스트 관리자",
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.ADMIN.value,
    )

    try:
        db.add_all(
            [
                guardian,
                other_guardian,
                caregiver_user,
                other_caregiver_user,
                admin,
            ]
        )
        db.flush()

        caregiver = Caregiver(
            user_id=caregiver_user.id,
            name="완료 테스트 간병인",
            services=[],
            service_regions=[],
            languages=["한국어"],
            certifications=[],
            preferred_work_types=[],
            availability={},
            rating=Decimal("3.00"),
            review_count=1,
            status=(
                CaregiverStatus.ACTIVE.value
            ),
            profile={},
        )

        other_caregiver = Caregiver(
            user_id=(
                other_caregiver_user.id
            ),
            name="다른 간병인",
            services=[],
            service_regions=[],
            languages=["한국어"],
            certifications=[],
            preferred_work_types=[],
            availability={},
            status=(
                CaregiverStatus.ACTIVE.value
            ),
            profile={},
        )

        db.add_all(
            [
                caregiver,
                other_caregiver,
            ]
        )
        db.flush()

        patient = Patient(
            guardian_id=guardian.id,
            name="완료 테스트 환자",
            care_status="ACTIVE",
            profile={},
        )

        db.add(patient)
        db.flush()

        previous_assignment = (
            CaregiverAssignment(
                patient_id=patient.id,
                guardian_id=guardian.id,
                caregiver_id=caregiver.id,
                start_date=(
                    today
                    - timedelta(days=10)
                ),
                end_date=(
                    today
                    - timedelta(days=2)
                ),
                status=(
                    CaregiverAssignmentStatus
                    .COMPLETED.value
                ),
                requested_by=guardian.id,
                approved_by=(
                    caregiver_user.id
                ),
                guardian_completed_by=(
                    guardian.id
                ),
                completed_at=(
                    datetime.now(
                        timezone.utc
                    )
                    - timedelta(days=2)
                ),
            )
        )

        assignment = CaregiverAssignment(
            patient_id=patient.id,
            guardian_id=guardian.id,
            caregiver_id=caregiver.id,
            hourly_rate=Decimal(
                "23000.00"
            ),
            start_date=(
                today
                - timedelta(days=1)
            ),
            end_date=today,
            status=(
                CaregiverAssignmentStatus
                .ACTIVE.value
            ),
            requested_by=guardian.id,
            approved_by=(
                caregiver_user.id
            ),
            approved_at=(
                datetime.now(
                    timezone.utc
                )
            ),
        )

        db.add_all(
            [
                previous_assignment,
                assignment,
            ]
        )
        db.flush()

        previous_review = (
            CaregiverReview(
                assignment_id=(
                    previous_assignment.id
                ),
                caregiver_id=(
                    caregiver.id
                ),
                guardian_id=(
                    guardian.id
                ),
                patient_id=patient.id,
                rating=3,
                comment="이전 돌봄 리뷰",
            )
        )

        care_record = CareRecord(
            assignment_id=assignment.id,
            patient_id=patient.id,
            caregiver_id=caregiver.id,
            care_date=today,
            checklist={
                "physical-care": {
                    "checked": True,
                }
            },
            schedule_checklist={},
            observation={
                "condition": "안정적",
            },
            meals={
                "lunch": "75%",
            },
            bowel_sleep={
                "sleep": "양호",
            },
            handover={
                "memo": "특이사항 없음",
            },
            risk_level="NORMAL",
        )

        db.add_all(
            [
                previous_review,
                care_record,
            ]
        )

        db.commit()

        for instance in (
            guardian,
            other_guardian,
            caregiver_user,
            other_caregiver_user,
            admin,
            caregiver,
            other_caregiver,
            patient,
            previous_assignment,
            assignment,
            care_record,
        ):
            db.refresh(instance)

        yield {
            "today": today,
            "guardian": guardian,
            "other_guardian": (
                other_guardian
            ),
            "caregiver_user": (
                caregiver_user
            ),
            "other_caregiver_user": (
                other_caregiver_user
            ),
            "admin": admin,
            "caregiver": caregiver,
            "other_caregiver": (
                other_caregiver
            ),
            "patient": patient,
            "assignment": assignment,
            "previous_assignment": (
                previous_assignment
            ),
            "care_record": care_record,

            "guardian_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(guardian.id)}"
                )
            },

            "other_guardian_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(other_guardian.id)}"
                )
            },

            "caregiver_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(caregiver_user.id)}"
                )
            },

            "other_caregiver_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(other_caregiver_user.id)}"
                )
            },

            "admin_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(admin.id)}"
                )
            },
        }

    finally:
        db.rollback()

        user_ids = [
            item.id
            for item in (
                guardian,
                other_guardian,
                caregiver_user,
                other_caregiver_user,
                admin,
            )
            if item.id is not None
        ]

        db.query(AuditLog).filter(
            AuditLog.actor_user_id.in_(
                user_ids
            )
            | AuditLog.target_user_id.in_(
                user_ids
            )
        ).delete(
            synchronize_session=False
        )

        db.query(
            InAppNotification
        ).filter(
            InAppNotification
            .recipient_user_id.in_(
                user_ids
            )
        ).delete(
            synchronize_session=False
        )

        db.query(
            CaregiverReview
        ).filter(
            CaregiverReview.caregiver_id
            == caregiver.id
        ).delete(
            synchronize_session=False
        )

        db.query(
            CareRecord
        ).filter(
            CareRecord.caregiver_id
            == caregiver.id
        ).delete(
            synchronize_session=False
        )

        db.query(
            CaregiverAssignment
        ).filter(
            CaregiverAssignment.guardian_id
            == guardian.id
        ).delete(
            synchronize_session=False
        )

        db.query(Patient).filter(
            Patient.guardian_id
            == guardian.id
        ).delete(
            synchronize_session=False
        )

        db.query(Caregiver).filter(
            Caregiver.id.in_(
                [
                    caregiver.id,
                    other_caregiver.id,
                ]
            )
        ).delete(
            synchronize_session=False
        )

        db.query(User).filter(
            User.id.in_(user_ids)
        ).delete(
            synchronize_session=False
        )

        db.commit()
        db.close()


def test_completion_request_before_end_date_is_rejected(
    care_completion_context,
) -> None:
    context = care_completion_context

    db = SessionLocal()

    try:
        assignment = db.get(
            CaregiverAssignment,
            context["assignment"].id,
        )

        assert assignment is not None

        assignment.end_date = (
            context["today"]
            + timedelta(days=1)
        )

        db.commit()

    finally:
        db.close()

    response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{context['assignment'].id}"
            "/request-completion"
        ),
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
    )

    assert response.status_code == 409

    assert response.json()["detail"] == (
        "Care completion can only be "
        "requested on or after the "
        "assignment end date."
    )

    db = SessionLocal()

    try:
        assignment = db.get(
            CaregiverAssignment,
            context["assignment"].id,
        )

        assert assignment is not None

        assert (
            assignment
            .caregiver_completion_requested_at
            is None
        )

    finally:
        db.close()

def test_caregiver_completion_request_and_duplicate_protection(
    care_completion_context,
) -> None:
    context = care_completion_context
    assignment_id = (
        context["assignment"].id
    )

    foreign_response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}"
            "/request-completion"
        ),
        headers=(
            context[
                "other_caregiver_headers"
            ]
        ),
    )

    assert (
        foreign_response.status_code
        == 404
    )

    response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}"
            "/request-completion"
        ),
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
    )

    assert response.status_code == 200

    data = response.json()

    assert (
        data["status"]
        == CaregiverAssignmentStatus
        .ACTIVE.value
    )

    assert (
        data[
            "caregiver_completion_requested_by"
        ]
        == str(
            context[
                "caregiver_user"
            ].id
        )
    )

    assert (
        data[
            "caregiver_completion_requested_at"
        ]
        is not None
    )

    notifications = read_notifications(
        recipient_user_id=(
            context["guardian"].id
        ),
        notification_type=(
            InAppNotificationType
            .ASSIGNMENT_COMPLETION_REQUESTED
        ),
    )

    assert len(notifications) == 1

    assert notifications[0].action_url == (
        "/guardian/patients/"
        f"{context['patient'].id}"
    )

    assert str(assignment_id) in (
        notifications[0].dedupe_key
    )

    repeated = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}"
            "/request-completion"
        ),
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
    )

    assert repeated.status_code == 409

    notifications = read_notifications(
        recipient_user_id=(
            context["guardian"].id
        ),
        notification_type=(
            InAppNotificationType
            .ASSIGNMENT_COMPLETION_REQUESTED
        ),
    )

    assert len(notifications) == 1
def test_completion_request_locks_record_mutations_but_keeps_reads(
    care_completion_context,
) -> None:
    context = care_completion_context
    assignment_id = (
        context["assignment"].id
    )

    request_response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}"
            "/request-completion"
        ),
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
    )

    assert (
        request_response.status_code
        == 200
    )

    daily_response = client.get(
        (
            "/api/caregivers/"
            "care-records/daily"
        ),
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
        params={
            "assignment_id": str(
                assignment_id
            ),
            "care_date": (
                context[
                    "today"
                ].isoformat()
            ),
        },
    )

    assert daily_response.status_code == 200

    update_response = client.put(
        (
            "/api/caregivers/"
            "care-records/daily"
        ),
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
        json=build_record_payload(
            assignment_id,
            context["today"],
        ),
    )

    assert update_response.status_code == 409

    assert (
        update_response.json()["detail"]
        == (
            "Care records cannot be "
            "modified after care "
            "completion has been requested."
        )
    )

    checklist_response = client.put(
        (
            "/api/caregivers/"
            "care-records/daily/"
            "schedule-checklist"
        ),
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
        json={
            "assignment_id": str(
                assignment_id
            ),
            "care_date": (
                context[
                    "today"
                ].isoformat()
            ),
            "report_revision_id": str(
                uuid.uuid4()
            ),
            "item_ids": [
                "test-item"
            ],
            "checked_item_ids": [
                "test-item"
            ],
        },
    )

    assert (
        checklist_response.status_code
        == 409
    )

    detail_response = client.get(
        (
            "/api/caregivers/"
            "care-records/"
            f"{context['care_record'].id}"
        ),
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
    )

    assert detail_response.status_code == 200
def test_guardian_cannot_complete_without_caregiver_request(
    care_completion_context,
) -> None:
    context = care_completion_context

    response = client.post(
        (
            "/api/caregivers/assignments/"
            f"{context['assignment'].id}"
            "/complete"
        ),
        headers=(
            context[
                "guardian_headers"
            ]
        ),
        json={
            "rating": 5,
            "comment": "좋았습니다.",
        },
    )

    assert response.status_code == 409

    assert response.json()["detail"] == (
        "The caregiver has not "
        "requested care completion."
    )
@pytest.mark.parametrize(
    "payload",
    [
        {
            "comment": "별점 없음",
        },
        {
            "rating": 0,
        },
        {
            "rating": 6,
        },
        {
            "rating": 5,
            "comment": "가" * 1001,
        },
    ],
)
def test_completion_review_payload_validation(
    care_completion_context,
    payload,
) -> None:
    context = care_completion_context

    request_response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{context['assignment'].id}"
            "/request-completion"
        ),
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
    )

    assert (
        request_response.status_code
        == 200
    )

    response = client.post(
        (
            "/api/caregivers/assignments/"
            f"{context['assignment'].id}"
            "/complete"
        ),
        headers=(
            context[
                "guardian_headers"
            ]
        ),
        json=payload,
    )

    assert response.status_code == 422

def test_other_guardian_cannot_complete_assignment(
    care_completion_context,
) -> None:
    context = care_completion_context

    request_response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{context['assignment'].id}"
            "/request-completion"
        ),
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
    )

    assert (
        request_response.status_code
        == 200
    )

    response = client.post(
        (
            "/api/caregivers/assignments/"
            f"{context['assignment'].id}"
            "/complete"
        ),
        headers=(
            context[
                "other_guardian_headers"
            ]
        ),
        json={
            "rating": 5,
        },
    )

    assert response.status_code == 404

def test_full_care_completion_flow(
    care_completion_context,
) -> None:
    context = care_completion_context
    assignment_id = (
        context["assignment"].id
    )

    # 1. 간병인 완료 요청
    request_response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}"
            "/request-completion"
        ),
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
    )

    assert (
        request_response.status_code
        == 200
    )

    # 아직 COMPLETED가 아니므로
    # 완료 이력 endpoint는 열리지 않아야 함.
    pending_history = client.get(
        (
            "/api/caregivers/"
            "completed-assignments/"
            f"{assignment_id}"
        ),
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
    )

    assert pending_history.status_code == 404

    # 2. 보호자 최종 완료 + 리뷰
    completion_response = client.post(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}"
            "/complete"
        ),
        headers=(
            context[
                "guardian_headers"
            ]
        ),
        json={
            "rating": 5,
            "comment": (
                "  매우 친절하고 "
                "꼼꼼했습니다.  "
            ),
        },
    )

    assert (
        completion_response.status_code
        == 200
    )

    completed = (
        completion_response.json()
    )

    assert (
        completed["status"]
        == CaregiverAssignmentStatus
        .COMPLETED.value
    )

    assert (
        completed[
            "guardian_completed_by"
        ]
        == str(
            context["guardian"].id
        )
    )

    assert (
        completed["completed_at"]
        is not None
    )

    # 3. DB 검증
    db = SessionLocal()

    try:
        assignment = db.get(
            CaregiverAssignment,
            assignment_id,
        )

        patient = db.get(
            Patient,
            context["patient"].id,
        )

        caregiver = db.get(
            Caregiver,
            context["caregiver"].id,
        )

        reviews = (
            db.query(CaregiverReview)
            .filter(
                CaregiverReview
                .assignment_id
                == assignment_id
            )
            .all()
        )

        records = (
            db.query(CareRecord)
            .filter(
                CareRecord.assignment_id
                == assignment_id
            )
            .all()
        )

        assert assignment is not None
        assert patient is not None
        assert caregiver is not None

        assert (
            assignment.status
            == CaregiverAssignmentStatus
            .COMPLETED.value
        )

        assert len(reviews) == 1
        assert reviews[0].rating == 5

        # service에서 strip() 수행
        assert reviews[0].comment == (
            "매우 친절하고 꼼꼼했습니다."
        )

        # 기존 3점 리뷰 + 신규 5점
        assert (
            float(caregiver.rating)
            == pytest.approx(4.0)
        )

        assert caregiver.review_count == 2

        assert (
            patient.care_status
            == "REGISTERED"
        )

        # 완료해도 기존 기록 삭제 금지
        assert len(records) == 1
        assert (
            records[0].id
            == context["care_record"].id
        )

    finally:
        db.close()

    # 4. 간병인 완료 알림
    notifications = read_notifications(
        recipient_user_id=(
            context[
                "caregiver_user"
            ].id
        ),
        notification_type=(
            InAppNotificationType
            .ASSIGNMENT_COMPLETED
        ),
    )

    assert len(notifications) == 1

    assert (
        notifications[0].action_url
        == "/caregiver/requests"
    )

    assert str(assignment_id) in (
        notifications[0].dedupe_key
    )

    # 5. 완료 중복 호출 금지
    repeated_response = client.post(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}"
            "/complete"
        ),
        headers=(
            context[
                "guardian_headers"
            ]
        ),
        json={
            "rating": 1,
            "comment": "중복 리뷰",
        },
    )

    assert repeated_response.status_code == 409

    db = SessionLocal()

    try:
        review_count = (
            db.query(CaregiverReview)
            .filter(
                CaregiverReview
                .assignment_id
                == assignment_id
            )
            .count()
        )

        assert review_count == 1

    finally:
        db.close()

    # 6. 간병인 완료 이력
    caregiver_history = client.get(
        (
            "/api/caregivers/"
            "completed-assignments/"
            f"{assignment_id}"
        ),
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
    )

    assert (
        caregiver_history.status_code
        == 200
    )

    history = caregiver_history.json()

    assert (
        history["assignment_id"]
        == str(assignment_id)
    )

    assert history["review"]["rating"] == 5
    assert len(history["care_records"]) == 1

    assert (
        history["care_records"][0]["id"]
        == str(
            context["care_record"].id
        )
    )

    # 7. 보호자 완료 이력
    guardian_history = client.get(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}"
            "/completed-history"
        ),
        headers=(
            context[
                "guardian_headers"
            ]
        ),
    )

    assert (
        guardian_history.status_code
        == 200
    )

    # 8. 관리자 완료 이력
    admin_history = client.get(
        (
            "/api/admin/"
            "caregiver-assignments/"
            f"{assignment_id}"
            "/completed-history"
        ),
        headers=(
            context[
                "admin_headers"
            ]
        ),
    )

    assert (
        admin_history.status_code
        == 200
    )

    # 9. 다른 간병인 조회 불가
    hidden_caregiver_history = (
        client.get(
            (
                "/api/caregivers/"
                "completed-assignments/"
                f"{assignment_id}"
            ),
            headers=(
                context[
                    "other_caregiver_headers"
                ]
            ),
        )
    )

    assert (
        hidden_caregiver_history
        .status_code
        == 404
    )

    # 10. 다른 보호자 조회 불가
    hidden_guardian_history = (
        client.get(
            (
                "/api/caregivers/"
                "assignments/"
                f"{assignment_id}"
                "/completed-history"
            ),
            headers=(
                context[
                    "other_guardian_headers"
                ]
            ),
        )
    )

    assert (
        hidden_guardian_history
        .status_code
        == 404
    )

    # 11. 간병인 본인 리뷰 통계
    my_reviews = client.get(
        "/api/caregivers/me/reviews",
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
    )

    assert my_reviews.status_code == 200

    my_review_data = (
        my_reviews.json()
    )

    assert (
        my_review_data["review_count"]
        == 2
    )

    assert (
        float(
            my_review_data[
                "average_rating"
            ]
        )
        == pytest.approx(4.0)
    )

    # 12. 보호자 간병인 리뷰 조회
    public_reviews = client.get(
        (
            "/api/caregivers/available/"
            f"{context['caregiver'].id}"
            "/reviews"
        ),
        headers=(
            context[
                "guardian_headers"
            ]
        ),
    )

    assert (
        public_reviews.status_code
        == 200
    )

    public_data = public_reviews.json()

    assert public_data["review_count"] == 2

    assert (
        float(
            public_data[
                "average_rating"
            ]
        )
        == pytest.approx(4.0)
    )

def test_completion_endpoints_enforce_roles(
    care_completion_context,
) -> None:
    context = care_completion_context
    assignment_id = (
        context["assignment"].id
    )

    guardian_request = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}"
            "/request-completion"
        ),
        headers=(
            context[
                "guardian_headers"
            ]
        ),
    )

    assert guardian_request.status_code == 403

    caregiver_complete = client.post(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}"
            "/complete"
        ),
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
        json={
            "rating": 5,
        },
    )

    assert (
        caregiver_complete.status_code
        == 403
    )