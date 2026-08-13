import uuid
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.core.service_time import get_service_today
from app.db.session import SessionLocal
from app.main import app
from app.models.ai_report import (
    AIReport,
    AIReportGenerationStatus,
)
from app.models.caregiver import (
    Caregiver,
    CaregiverStatus,
)
from app.models.caregiver_assignment import (
    CaregiverAssignment,
    CaregiverAssignmentStatus,
)
from app.models.in_app_notification import (
    InAppNotification,
    InAppNotificationType,
)
from app.models.patient import Patient
from app.models.report_revision import (
    ReportRevision,
    ReportRevisionStatus,
)
from app.models.survey import (
    Survey,
    SurveyResponse,
    SurveyResponseStatus,
)
from app.models.user import User, UserRole
from app.services.auth_service import AuthService


client = TestClient(app)


def read_patient_care_status(
    patient_id: uuid.UUID,
) -> str:
    db = SessionLocal()

    try:
        patient = db.get(Patient, patient_id)
        assert patient is not None
        return patient.care_status
    finally:
        db.close()


def read_in_app_notifications(
    *,
    recipient_user_id: uuid.UUID,
    notification_type: InAppNotificationType,
) -> list[dict[str, str]]:
    db = SessionLocal()

    try:
        notifications = (
            db.query(InAppNotification)
            .filter(
                InAppNotification.recipient_user_id
                == recipient_user_id,
                InAppNotification.notification_type
                == notification_type.value,
            )
            .order_by(
                InAppNotification.created_at.asc(),
                InAppNotification.id.asc(),
            )
            .all()
        )

        return [
            {
                "id": str(notification.id),
                "title": notification.title,
                "description": notification.description,
                "action_url": notification.action_url,
                "dedupe_key": notification.dedupe_key,
            }
            for notification in notifications
        ]
    finally:
        db.close()


@pytest.fixture()
def caregiver_assignment_e2e_context():
    db = SessionLocal()

    suffix = uuid.uuid4().hex
    guardian_email = (
        f"assignment-e2e-guardian-{suffix}@example.com"
    )
    caregiver_email = (
        f"assignment-e2e-caregiver-{suffix}@example.com"
    )
    other_caregiver_email = (
        "assignment-e2e-other-caregiver-"
        f"{suffix}@example.com"
    )
    admin_email = (
        f"assignment-e2e-admin-{suffix}@example.com"
    )

    guardian = User(
        email=guardian_email,
        name="E2E 보호자",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.GUARDIAN.value,
    )
    caregiver_user = User(
        email=caregiver_email,
        name="E2E 간병인 계정",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.CAREGIVER.value,
    )
    other_caregiver_user = User(
        email=other_caregiver_email,
        name="다른 간병인 계정",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.CAREGIVER.value,
    )
    admin = User(
        email=admin_email,
        name="E2E 관리자",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.ADMIN.value,
    )

    patient: Patient | None = None
    caregiver: Caregiver | None = None
    other_caregiver: Caregiver | None = None
    survey: Survey | None = None
    survey_response: SurveyResponse | None = None
    report: AIReport | None = None
    approved_revision: ReportRevision | None = None

    try:
        db.add_all(
            [
                guardian,
                caregiver_user,
                other_caregiver_user,
                admin,
            ]
        )
        db.flush()

        patient = Patient(
            guardian_id=guardian.id,
            name="E2E 환자",
            gender="FEMALE",
            profile={},
        )
        caregiver = Caregiver(
            user_id=caregiver_user.id,
            name="배정 대상 간병인",
            phone="010-1111-2222",
            services=["신체", "복약"],
            service_regions=["서울"],
            languages=["한국어"],
            certifications=["요양보호사"],
            preferred_work_types=["평일"],
            availability={"월": [9, 10, 11]},
            base_hourly_rate="23000.00",
            status=CaregiverStatus.ACTIVE.value,
            profile={},
        )
        other_caregiver = Caregiver(
            user_id=other_caregiver_user.id,
            name="배정되지 않은 간병인",
            phone="010-3333-4444",
            services=[],
            service_regions=[],
            languages=[],
            certifications=[],
            preferred_work_types=[],
            availability={},
            base_hourly_rate="20000.00",
            status=CaregiverStatus.ACTIVE.value,
            profile={},
        )

        db.add_all(
            [patient, caregiver, other_caregiver]
        )
        db.flush()

        survey = Survey(
            title=(
                "Caregiver Assignment E2E Survey "
                f"{uuid.uuid4()}"
            ),
            version=1,
            is_active=True,
        )
        db.add(survey)
        db.flush()

        survey_response = SurveyResponse(
            user_id=guardian.id,
            survey_id=survey.id,
            patient_id=patient.id,
            answers={
                "mobility_level": "needs_support",
            },
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=datetime.now(timezone.utc),
        )
        db.add(survey_response)
        db.flush()

        original_result = {
            "weeklySchedule": [
                {
                    "day": "월요일",
                    "activities": ["AI 원본 일정"],
                }
            ],
            "vipPlan": {
                "summary": "AI 원본 계획",
            },
        }
        approved_result = {
            "weeklySchedule": [
                {
                    "day": "월요일",
                    "activities": [
                        "오전 복약 확인",
                        "가벼운 보행 보조",
                    ],
                },
                {
                    "day": "화요일",
                    "activities": ["식사 상태 확인"],
                },
            ],
            "vipPlan": {
                "summary": (
                    "관리자가 최종 승인한 케어 계획"
                ),
            },
        }

        report = AIReport(
            survey_response_id=survey_response.id,
            user_id=guardian.id,
            provider="fake",
            prompt_version="care_report_v1",
            original_result=original_result,
            generation_status=(
                AIReportGenerationStatus.GENERATED.value
            ),
            generated_at=datetime.now(timezone.utc),
        )
        db.add(report)
        db.flush()

        approved_revision = ReportRevision(
            ai_report_id=report.id,
            survey_response_id=survey_response.id,
            user_id=guardian.id,
            revised_result=approved_result,
            review_status=(
                ReportRevisionStatus.APPROVED.value
            ),
            reviewed_by=admin.id,
            approved_by=admin.id,
            reviewed_at=datetime.now(timezone.utc),
            approved_at=datetime.now(timezone.utc),
        )
        db.add(approved_revision)
        db.commit()

        for instance in (
            guardian,
            caregiver_user,
            other_caregiver_user,
            admin,
            patient,
            caregiver,
            other_caregiver,
            approved_revision,
        ):
            db.refresh(instance)

        yield {
            "guardian": guardian,
            "caregiver_user": caregiver_user,
            "other_caregiver_user": (
                other_caregiver_user
            ),
            "admin": admin,
            "patient": patient,
            "caregiver": caregiver,
            "other_caregiver": other_caregiver,
            "approved_revision": approved_revision,
            "approved_result": approved_result,
            "guardian_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(guardian.id)}"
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
            user.id
            for user in (
                guardian,
                caregiver_user,
                other_caregiver_user,
                admin,
            )
            if user.id is not None
        ]

        if user_ids:
            db.query(InAppNotification).filter(
                InAppNotification.recipient_user_id.in_(
                    user_ids
                )
            ).delete(synchronize_session=False)

        if guardian.id is not None:
            db.query(CaregiverAssignment).filter(
                CaregiverAssignment.guardian_id
                == guardian.id
            ).delete(synchronize_session=False)

        if report is not None:
            db.query(ReportRevision).filter(
                ReportRevision.ai_report_id == report.id
            ).delete(synchronize_session=False)
            db.query(AIReport).filter(
                AIReport.id == report.id
            ).delete(synchronize_session=False)

        if survey_response is not None:
            db.query(SurveyResponse).filter(
                SurveyResponse.id == survey_response.id
            ).delete(synchronize_session=False)

        if patient is not None:
            db.query(Patient).filter(
                Patient.id == patient.id
            ).delete(synchronize_session=False)

        caregiver_ids = [
            item.id
            for item in (caregiver, other_caregiver)
            if item is not None
        ]
        if caregiver_ids:
            db.query(Caregiver).filter(
                Caregiver.id.in_(caregiver_ids)
            ).delete(synchronize_session=False)

        if survey is not None:
            db.query(Survey).filter(
                Survey.id == survey.id
            ).delete(synchronize_session=False)

        db.query(User).filter(
            User.email.in_(
                [
                    guardian_email,
                    caregiver_email,
                    other_caregiver_email,
                    admin_email,
                ]
            )
        ).delete(synchronize_session=False)

        db.commit()
        db.close()


def test_assignment_request_accept_and_admin_cancel_flow(
    caregiver_assignment_e2e_context,
) -> None:
    context = caregiver_assignment_e2e_context
    today = get_service_today().isoformat()

    # 1. 보호자가 최종 승인 계획을 기준으로 배정 요청을 생성합니다.
    create_response = client.post(
        "/api/caregivers/assignments",
        headers=context["guardian_headers"],
        json={
            "patient_id": str(context["patient"].id),
            "report_revision_id": str(
                context["approved_revision"].id
            ),
            "caregiver_id": str(context["caregiver"].id),
            "hourly_rate": "23000.00",
            "start_date": today,
            "end_date": today,
            "work_days": ["MON", "WED", "FRI"],
            "daily_start_time": "08:00:00",
            "daily_end_time": "12:30:00",
            "memo": "복약 시간 확인을 부탁드립니다.",
        },
    )

    assert create_response.status_code == 201, (
        create_response.json()
    )

    created = create_response.json()
    assignment_id = created["id"]

    assert created["status"] == "REQUESTED"
    assert created["patient_id"] == str(
        context["patient"].id
    )
    assert created["guardian_id"] == str(
        context["guardian"].id
    )
    assert created["caregiver_id"] == str(
        context["caregiver"].id
    )
    assert created["report_revision_id"] == str(
        context["approved_revision"].id
    )
    assert created["patient_name"] == (
        context["patient"].name
    )
    assert created["guardian_name"] == (
        context["guardian"].name
    )
    assert created["caregiver_name"] == (
        context["caregiver"].name
    )
    assert created["hourly_rate"] == "23000.00"
    assert created["start_date"] == today
    assert created["end_date"] == today
    assert created["work_days"] == ["MON", "WED", "FRI"]
    assert created["daily_start_time"] == "08:00:00"
    assert created["daily_end_time"] == "12:30:00"
    assert created["daily_work_minutes"] == 270
    assert created["memo"] == (
        "복약 시간 확인을 부탁드립니다."
    )

    request_notifications = read_in_app_notifications(
        recipient_user_id=(
            context["caregiver_user"].id
        ),
        notification_type=(
            InAppNotificationType.ASSIGNMENT_REQUESTED
        ),
    )
    assert len(request_notifications) == 1
    assert request_notifications[0]["action_url"] == (
        "/caregiver/requests"
    )
    assert assignment_id in (
        request_notifications[0]["dedupe_key"]
    )

    other_request_notifications = (
        read_in_app_notifications(
            recipient_user_id=(
                context["other_caregiver_user"].id
            ),
            notification_type=(
                InAppNotificationType
                .ASSIGNMENT_REQUESTED
            ),
        )
    )
    assert other_request_notifications == []

    # 2. 보호자 자신의 배정 목록에도 요청이 표시됩니다.
    guardian_list_response = client.get(
        "/api/caregivers/assignments/me",
        headers=context["guardian_headers"],
    )
    assert guardian_list_response.status_code == 200

    guardian_assignment = next(
        item
        for item in guardian_list_response.json()
        if item["id"] == assignment_id
    )
    assert guardian_assignment["status"] == "REQUESTED"

    # 3. 배정되지 않은 간병인은 계획을 조회할 수 없습니다.
    hidden_schedule_response = client.get(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/schedule"
        ),
        headers=context["other_caregiver_headers"],
    )
    assert hidden_schedule_response.status_code == 404

    # 4. 대상 간병인은 관리자 최종 승인본만 조회합니다.
    schedule_response = client.get(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/schedule"
        ),
        headers=context["caregiver_headers"],
    )
    assert schedule_response.status_code == 200

    schedule = schedule_response.json()
    assert schedule["assignment_id"] == assignment_id
    assert schedule["patient_id"] == str(
        context["patient"].id
    )
    assert schedule["patient_name"] == (
        context["patient"].name
    )
    assert schedule["report_revision_id"] == str(
        context["approved_revision"].id
    )
    assert schedule["assignment_status"] == "REQUESTED"
    assert schedule["start_date"] == today
    assert schedule["end_date"] == today
    assert schedule["work_days"] == ["MON", "WED", "FRI"]
    assert schedule["daily_start_time"] == "08:00:00"
    assert schedule["daily_end_time"] == "12:30:00"
    assert schedule["daily_work_minutes"] == 270
    assert schedule["result"] == context["approved_result"]
    assert schedule["approved_at"] is not None
    assert "original_result" not in schedule
    assert "revision_note" not in schedule
    assert "guardian_id" not in schedule

    # 5. 다른 간병인은 요청을 수락할 수 없습니다.
    hidden_accept_response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/accept"
        ),
        headers=context["other_caregiver_headers"],
    )
    assert hidden_accept_response.status_code == 404

    # 6. 대상 간병인이 요청을 수락합니다.
    accept_response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/accept"
        ),
        headers=context["caregiver_headers"],
    )
    assert accept_response.status_code == 200, (
        accept_response.json()
    )

    accepted = accept_response.json()
    assert accepted["status"] == "ACCEPTED"
    assert accepted["approved_at"] is not None
    assert read_patient_care_status(
        context["patient"].id
    ) == "ASSIGNED"

    accepted_notifications = read_in_app_notifications(
        recipient_user_id=context["guardian"].id,
        notification_type=(
            InAppNotificationType.ASSIGNMENT_ACCEPTED
        ),
    )
    assert len(accepted_notifications) == 1
    assert accepted_notifications[0]["action_url"] == (
        "/guardian/caregivers"
    )
    assert assignment_id in (
        accepted_notifications[0]["dedupe_key"]
    )

    # 7. 수락된 배정에서도 승인 계획을 조회할 수 있습니다.
    accepted_schedule_response = client.get(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/schedule"
        ),
        headers=context["caregiver_headers"],
    )
    assert accepted_schedule_response.status_code == 200
    assert (
        accepted_schedule_response.json()[
            "assignment_status"
        ]
        == "ACCEPTED"
    )

    # 8. 관리자가 전용 endpoint로 강제 취소합니다.
    admin_cancel_response = client.patch(
        (
            "/api/admin/caregiver-assignments/"
            f"{assignment_id}/cancel"
        ),
        headers=context["admin_headers"],
    )
    assert admin_cancel_response.status_code == 200, (
        admin_cancel_response.json()
    )

    cancelled = admin_cancel_response.json()
    assert cancelled["status"] == "CANCELLED"
    assert cancelled["cancelled_by"] == str(
        context["admin"].id
    )
    assert cancelled["cancelled_at"] is not None
    assert read_patient_care_status(
        context["patient"].id
    ) == "REGISTERED"

    guardian_cancel_notifications = (
        read_in_app_notifications(
            recipient_user_id=context["guardian"].id,
            notification_type=(
                InAppNotificationType
                .ASSIGNMENT_CANCELLED
            ),
        )
    )
    caregiver_cancel_notifications = (
        read_in_app_notifications(
            recipient_user_id=(
                context["caregiver_user"].id
            ),
            notification_type=(
                InAppNotificationType
                .ASSIGNMENT_CANCELLED
            ),
        )
    )

    assert len(guardian_cancel_notifications) == 1
    assert len(caregiver_cancel_notifications) == 1
    assert (
        guardian_cancel_notifications[0]["action_url"]
        == "/guardian/caregivers"
    )
    assert (
        caregiver_cancel_notifications[0]["action_url"]
        == "/caregiver/requests"
    )

    # 9. 취소된 배정은 다시 수락할 수 없습니다.
    repeated_accept_response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/accept"
        ),
        headers=context["caregiver_headers"],
    )
    assert repeated_accept_response.status_code == 409

    # 10. 보호자의 중복 취소도 차단됩니다.
    guardian_cancel_response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/cancel"
        ),
        headers=context["guardian_headers"],
    )
    assert guardian_cancel_response.status_code == 409

    # 11. 관리자의 중복 강제 취소도 차단됩니다.
    repeated_admin_cancel_response = client.patch(
        (
            "/api/admin/caregiver-assignments/"
            f"{assignment_id}/cancel"
        ),
        headers=context["admin_headers"],
    )
    assert repeated_admin_cancel_response.status_code == 409

    # 실패한 재호출로 알림이 중복 생성되지 않아야 합니다.
    assert len(
        read_in_app_notifications(
            recipient_user_id=context["guardian"].id,
            notification_type=(
                InAppNotificationType
                .ASSIGNMENT_ACCEPTED
            ),
        )
    ) == 1
    assert len(
        read_in_app_notifications(
            recipient_user_id=context["guardian"].id,
            notification_type=(
                InAppNotificationType
                .ASSIGNMENT_CANCELLED
            ),
        )
    ) == 1
    assert len(
        read_in_app_notifications(
            recipient_user_id=(
                context["caregiver_user"].id
            ),
            notification_type=(
                InAppNotificationType
                .ASSIGNMENT_CANCELLED
            ),
        )
    ) == 1

    # 12. 취소된 배정에서는 계획을 조회할 수 없습니다.
    cancelled_schedule_response = client.get(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/schedule"
        ),
        headers=context["caregiver_headers"],
    )
    assert cancelled_schedule_response.status_code == 409
    assert cancelled_schedule_response.json()[
        "detail"
    ] == (
        "Care schedule is not available for "
        "rejected or cancelled assignments."
    )

    # 13. 관리자 일반 수정 endpoint는 제거됐습니다.
    forbidden_admin_update = client.patch(
        (
            "/api/admin/caregiver-assignments/"
            f"{assignment_id}"
        ),
        headers=context["admin_headers"],
        json={
            "status": "ACTIVE",
            "hourly_rate": "99999.00",
        },
    )
    assert forbidden_admin_update.status_code == 405


def test_caregiver_can_start_accepted_assignment(
    caregiver_assignment_e2e_context,
) -> None:
    context = caregiver_assignment_e2e_context
    today = get_service_today().isoformat()

    create_response = client.post(
        "/api/caregivers/assignments",
        headers=context["guardian_headers"],
        json={
            "patient_id": str(context["patient"].id),
            "report_revision_id": str(
                context["approved_revision"].id
            ),
            "caregiver_id": str(context["caregiver"].id),
            "hourly_rate": "23000.00",
            "start_date": today,
            "end_date": today,
            "memo": "돌봄 시작 테스트",
        },
    )
    assert create_response.status_code == 201, (
        create_response.json()
    )
    assignment_id = create_response.json()["id"]

    accept_response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/accept"
        ),
        headers=context["caregiver_headers"],
    )
    assert accept_response.status_code == 200, (
        accept_response.json()
    )
    assert accept_response.json()["status"] == (
        CaregiverAssignmentStatus.ACCEPTED.value
    )

    start_response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/start"
        ),
        headers=context["caregiver_headers"],
    )
    assert start_response.status_code == 200, (
        start_response.json()
    )
    assert start_response.json()["status"] == (
        CaregiverAssignmentStatus.ACTIVE.value
    )
    assert read_patient_care_status(
        context["patient"].id
    ) == "ACTIVE"

    started_notifications = read_in_app_notifications(
        recipient_user_id=context["guardian"].id,
        notification_type=(
            InAppNotificationType.ASSIGNMENT_STARTED
        ),
    )
    assert len(started_notifications) == 1
    assert started_notifications[0]["action_url"] == (
        "/guardian/patients/"
        f"{context['patient'].id}"
    )
    assert assignment_id in (
        started_notifications[0]["dedupe_key"]
    )


def test_caregiver_cannot_start_requested_assignment(
    caregiver_assignment_e2e_context,
) -> None:
    context = caregiver_assignment_e2e_context
    today = get_service_today().isoformat()

    create_response = client.post(
        "/api/caregivers/assignments",
        headers=context["guardian_headers"],
        json={
            "patient_id": str(context["patient"].id),
            "report_revision_id": str(
                context["approved_revision"].id
            ),
            "caregiver_id": str(context["caregiver"].id),
            "hourly_rate": "23000.00",
            "start_date": today,
            "end_date": today,
            "memo": None,
        },
    )
    assert create_response.status_code == 201, (
        create_response.json()
    )
    assignment_id = create_response.json()["id"]

    response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/start"
        ),
        headers=context["caregiver_headers"],
    )
    assert response.status_code == 409, response.json()
    assert response.json()["detail"] == (
        "Only accepted assignments can be started."
    )

    assert read_in_app_notifications(
        recipient_user_id=context["guardian"].id,
        notification_type=(
            InAppNotificationType.ASSIGNMENT_STARTED
        ),
    ) == []


def test_other_caregiver_cannot_start_assignment(
    caregiver_assignment_e2e_context,
) -> None:
    context = caregiver_assignment_e2e_context
    today = get_service_today().isoformat()

    create_response = client.post(
        "/api/caregivers/assignments",
        headers=context["guardian_headers"],
        json={
            "patient_id": str(context["patient"].id),
            "report_revision_id": str(
                context["approved_revision"].id
            ),
            "caregiver_id": str(context["caregiver"].id),
            "hourly_rate": "23000.00",
            "start_date": today,
            "end_date": today,
            "memo": None,
        },
    )
    assert create_response.status_code == 201, (
        create_response.json()
    )
    assignment_id = create_response.json()["id"]

    accept_response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/accept"
        ),
        headers=context["caregiver_headers"],
    )
    assert accept_response.status_code == 200, (
        accept_response.json()
    )

    response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/start"
        ),
        headers=context["other_caregiver_headers"],
    )
    assert response.status_code == 404, response.json()

    assert read_in_app_notifications(
        recipient_user_id=context["guardian"].id,
        notification_type=(
            InAppNotificationType.ASSIGNMENT_STARTED
        ),
    ) == []


def test_caregiver_cannot_start_before_assignment_period(
    caregiver_assignment_e2e_context,
) -> None:
    context = caregiver_assignment_e2e_context
    tomorrow = get_service_today() + timedelta(days=1)

    create_response = client.post(
        "/api/caregivers/assignments",
        headers=context["guardian_headers"],
        json={
            "patient_id": str(context["patient"].id),
            "report_revision_id": str(
                context["approved_revision"].id
            ),
            "caregiver_id": str(context["caregiver"].id),
            "hourly_rate": "23000.00",
            "start_date": tomorrow.isoformat(),
            "end_date": (
                tomorrow + timedelta(days=3)
            ).isoformat(),
            "memo": None,
        },
    )
    assert create_response.status_code == 201, (
        create_response.json()
    )
    assignment_id = create_response.json()["id"]

    accept_response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/accept"
        ),
        headers=context["caregiver_headers"],
    )
    assert accept_response.status_code == 200, (
        accept_response.json()
    )

    response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/start"
        ),
        headers=context["caregiver_headers"],
    )
    assert response.status_code == 409, response.json()
    assert response.json()["detail"] == (
        "Care can only be started within the "
        "assignment period."
    )

    assert read_in_app_notifications(
        recipient_user_id=context["guardian"].id,
        notification_type=(
            InAppNotificationType.ASSIGNMENT_STARTED
        ),
    ) == []
