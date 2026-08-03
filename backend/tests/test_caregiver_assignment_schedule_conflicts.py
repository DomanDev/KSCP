from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token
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


MONDAY_09_TO_11_SCHEDULE = {
    "weeklySchedule": [
        {
            "day": "월요일",
            "tasks": [
                {
                    "time": "09:00~11:00",
                    "title": "오전 돌봄",
                },
            ],
        },
    ],
}


MONDAY_10_TO_12_SCHEDULE = {
    "weeklySchedule": [
        {
            "day": "월요일",
            "tasks": [
                {
                    "time": "10:00~12:00",
                    "title": "오전 돌봄",
                },
            ],
        },
    ],
}


MONDAY_11_TO_12_SCHEDULE = {
    "weeklySchedule": [
        {
            "day": "월요일",
            "tasks": [
                {
                    "time": "11:00~12:00",
                    "title": "점심 전 돌봄",
                },
            ],
        },
    ],
}


def create_patient_and_revision(
    db: Session,
    *,
    guardian: User,
    admin: User,
    survey: Survey,
    patient_name: str,
    revised_result: dict[str, Any],
) -> tuple[
    Patient,
    SurveyResponse,
    AIReport,
    ReportRevision,
]:
    """
    보호자 소유 환자와 최종 승인된 케어 스케줄을
    한 세트로 생성합니다.
    """

    patient = Patient(
        guardian_id=guardian.id,
        name=patient_name,
        birth_date=datetime(
            1945,
            1,
            1,
            tzinfo=timezone.utc,
        ).date(),
        gender="FEMALE",
        relation="PARENT",
        diagnosis="테스트 진단",
        cognitive_status="NORMAL",
        mobility_status="INDEPENDENT",
        care_status="REGISTERED",
        profile={},
    )

    db.add(patient)
    db.flush()

    survey_response = SurveyResponse(
        user_id=guardian.id,
        survey_id=survey.id,
        patient_id=patient.id,
        answers={
            "test": True,
            "patient_name": patient_name,
        },
        status=(
            SurveyResponseStatus
            .SUBMITTED.value
        ),
        submitted_at=datetime.now(
            timezone.utc
        ),
    )

    db.add(survey_response)
    db.flush()

    ai_report = AIReport(
        survey_response_id=(
            survey_response.id
        ),
        user_id=guardian.id,
        provider="test",
        model_name="test-model",
        prompt_version="test-v1",
        prompt_input_summary={
            "test": True,
        },
        original_result=(
            revised_result
        ),
        generation_status=(
            AIReportGenerationStatus
            .GENERATED.value
        ),
        generated_at=datetime.now(
            timezone.utc
        ),
    )

    db.add(ai_report)
    db.flush()

    revision = ReportRevision(
        ai_report_id=ai_report.id,
        survey_response_id=(
            survey_response.id
        ),
        user_id=guardian.id,
        revised_result=revised_result,
        revision_note=(
            "배정 시간 충돌 테스트용 "
            "최종 승인 스케줄"
        ),
        review_status=(
            ReportRevisionStatus
            .APPROVED.value
        ),
        reviewed_by=admin.id,
        approved_by=admin.id,
        reviewed_at=datetime.now(
            timezone.utc
        ),
        approved_at=datetime.now(
            timezone.utc
        ),
    )

    db.add(revision)
    db.flush()

    return (
        patient,
        survey_response,
        ai_report,
        revision,
    )


@pytest.fixture()
def schedule_conflict_context():
    db = SessionLocal()

    unique_suffix = uuid.uuid4().hex

    guardian_email = (
        "schedule-conflict-guardian-"
        f"{unique_suffix}@example.com"
    )

    caregiver_email = (
        "schedule-conflict-caregiver-"
        f"{unique_suffix}@example.com"
    )

    admin_email = (
        "schedule-conflict-admin-"
        f"{unique_suffix}@example.com"
    )

    user_emails = [
        guardian_email,
        caregiver_email,
        admin_email,
    ]

    patient_ids: list[uuid.UUID] = []
    survey_response_ids: list[
        uuid.UUID
    ] = []
    report_ids: list[uuid.UUID] = []
    revision_ids: list[uuid.UUID] = []

    caregiver_id: uuid.UUID | None = None
    survey_id: uuid.UUID | None = None

    try:
        guardian = User(
            email=guardian_email,
            name="시간 충돌 테스트 보호자",
            password_hash=(
                AuthService.hash_password(
                    "test-password-123"
                )
            ),
            role=UserRole.GUARDIAN.value,
            is_active=True,
            is_verified=True,
        )

        caregiver_user = User(
            email=caregiver_email,
            name="시간 충돌 테스트 간병인",
            password_hash=(
                AuthService.hash_password(
                    "test-password-123"
                )
            ),
            role=UserRole.CAREGIVER.value,
            is_active=True,
            is_verified=True,
        )

        admin = User(
            email=admin_email,
            name="시간 충돌 테스트 관리자",
            password_hash=(
                AuthService.hash_password(
                    "test-password-123"
                )
            ),
            role=UserRole.ADMIN.value,
            is_active=True,
            is_verified=True,
        )

        db.add_all(
            [
                guardian,
                caregiver_user,
                admin,
            ]
        )
        db.flush()

        caregiver = Caregiver(
            user_id=caregiver_user.id,
            name="테스트 간병인",
            phone="010-1111-2222",
            gender="FEMALE",
            experience_years=5,
            introduction=(
                "케어 시간 충돌 테스트용 "
                "간병인입니다."
            ),
            services=[
                "신체",
                "이동",
            ],
            service_regions=[
                "서울",
            ],
            languages=[
                "한국어",
            ],
            certifications=[
                "요양보호사",
            ],
            preferred_work_types=[
                "방문형",
            ],
            availability={
                "월": [
                    9,
                    10,
                    11,
                    12,
                ],
            },
            base_hourly_rate="23000.00",
            rating="4.80",
            review_count=10,
            status=(
                CaregiverStatus.ACTIVE.value
            ),
            profile={},
        )

        db.add(caregiver)
        db.flush()

        caregiver_id = caregiver.id

        survey = Survey(
            title=(
                "Caregiver schedule conflict "
                f"test {unique_suffix}"
            ),
            version=1,
            is_active=True,
        )

        db.add(survey)
        db.flush()

        survey_id = survey.id

        patient_a_data = (
            create_patient_and_revision(
                db,
                guardian=guardian,
                admin=admin,
                survey=survey,
                patient_name="환자 A",
                revised_result=(
                    MONDAY_09_TO_11_SCHEDULE
                ),
            )
        )

        patient_b_data = (
            create_patient_and_revision(
                db,
                guardian=guardian,
                admin=admin,
                survey=survey,
                patient_name="환자 B",
                revised_result=(
                    MONDAY_10_TO_12_SCHEDULE
                ),
            )
        )

        patient_c_data = (
            create_patient_and_revision(
                db,
                guardian=guardian,
                admin=admin,
                survey=survey,
                patient_name="환자 C",
                revised_result=(
                    MONDAY_11_TO_12_SCHEDULE
                ),
            )
        )

        patient_d_data = (
            create_patient_and_revision(
                db,
                guardian=guardian,
                admin=admin,
                survey=survey,
                patient_name="환자 D",
                revised_result=(
                    MONDAY_09_TO_11_SCHEDULE
                ),
            )
        )

        patient_sets = {
            "a": patient_a_data,
            "b": patient_b_data,
            "c": patient_c_data,
            "d": patient_d_data,
        }

        patients: dict[str, Patient] = {}
        revisions: dict[
            str,
            ReportRevision,
        ] = {}

        for key, (
            patient,
            survey_response,
            ai_report,
            revision,
        ) in patient_sets.items():
            patients[key] = patient
            revisions[key] = revision

            patient_ids.append(
                patient.id
            )

            survey_response_ids.append(
                survey_response.id
            )

            report_ids.append(
                ai_report.id
            )

            revision_ids.append(
                revision.id
            )

        db.commit()

        db.refresh(guardian)
        db.refresh(caregiver_user)
        db.refresh(admin)
        db.refresh(caregiver)

        for patient in patients.values():
            db.refresh(patient)

        for revision in revisions.values():
            db.refresh(revision)

        yield {
            "guardian": guardian,
            "caregiver_user": (
                caregiver_user
            ),
            "admin": admin,
            "caregiver": caregiver,
            "patients": patients,
            "revisions": revisions,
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
        }

    finally:
        db.rollback()

        if caregiver_id is not None:
            (
                db.query(
                    CaregiverAssignment
                )
                .filter(
                    CaregiverAssignment
                    .caregiver_id
                    == caregiver_id
                )
                .delete(
                    synchronize_session=False
                )
            )

        if revision_ids:
            (
                db.query(ReportRevision)
                .filter(
                    ReportRevision.id.in_(
                        revision_ids
                    )
                )
                .delete(
                    synchronize_session=False
                )
            )

        if report_ids:
            (
                db.query(AIReport)
                .filter(
                    AIReport.id.in_(
                        report_ids
                    )
                )
                .delete(
                    synchronize_session=False
                )
            )

        if survey_response_ids:
            (
                db.query(SurveyResponse)
                .filter(
                    SurveyResponse.id.in_(
                        survey_response_ids
                    )
                )
                .delete(
                    synchronize_session=False
                )
            )

        if patient_ids:
            (
                db.query(Patient)
                .filter(
                    Patient.id.in_(
                        patient_ids
                    )
                )
                .delete(
                    synchronize_session=False
                )
            )

        if caregiver_id is not None:
            (
                db.query(Caregiver)
                .filter(
                    Caregiver.id
                    == caregiver_id
                )
                .delete(
                    synchronize_session=False
                )
            )

        if survey_id is not None:
            (
                db.query(Survey)
                .filter(
                    Survey.id
                    == survey_id
                )
                .delete(
                    synchronize_session=False
                )
            )

        (
            db.query(User)
            .filter(
                User.email.in_(
                    user_emails
                )
            )
            .delete(
                synchronize_session=False
            )
        )

        db.commit()
        db.close()


def create_assignment(
    context: dict[str, Any],
    *,
    patient_key: str,
    revision_key: str,
    start_date: str,
    end_date: str,
):
    """
    보호자 계정으로 간병인 배정 요청을 생성합니다.
    """

    patient = (
        context["patients"][
            patient_key
        ]
    )

    revision = (
        context["revisions"][
            revision_key
        ]
    )

    caregiver = context["caregiver"]

    return client.post(
        "/api/caregivers/assignments",
        headers=(
            context["guardian_headers"]
        ),
        json={
            "patient_id": str(
                patient.id
            ),
            "report_revision_id": str(
                revision.id
            ),
            "caregiver_id": str(
                caregiver.id
            ),
            "hourly_rate": (
                "23000.00"
            ),
            "start_date": start_date,
            "end_date": end_date,
            "memo": (
                "케어 일정 시간 충돌 "
                "테스트입니다."
            ),
        },
    )


def accept_assignment(
    context: dict[str, Any],
    assignment_id: str,
):
    """
    간병인 계정으로 배정 요청을 수락합니다.
    """

    return client.patch(
        (
            "/api/caregivers/"
            "assignments/"
            f"{assignment_id}/accept"
        ),
        headers=(
            context[
                "caregiver_headers"
            ]
        ),
    )


def assert_assignment_created(
    response,
) -> str:
    assert response.status_code == 201

    response_data = response.json()

    assert (
        response_data["status"]
        == "REQUESTED"
    )

    return response_data["id"]


def assert_assignment_accepted(
    response,
) -> None:
    assert response.status_code == 200

    assert (
        response.json()["status"]
        == "ACCEPTED"
    )


def test_request_is_blocked_when_confirmed_schedule_overlaps(
    schedule_conflict_context,
) -> None:
    """
    같은 날짜·요일·시간이면
    보호자 요청 단계에서 409를 반환합니다.
    """

    context = (
        schedule_conflict_context
    )

    first_response = create_assignment(
        context,
        patient_key="a",
        revision_key="a",
        start_date="2026-07-27",
        end_date="2026-08-02",
    )

    first_assignment_id = (
        assert_assignment_created(
            first_response
        )
    )

    first_accept_response = (
        accept_assignment(
            context,
            first_assignment_id,
        )
    )

    assert_assignment_accepted(
        first_accept_response
    )

    conflict_response = (
        create_assignment(
            context,
            patient_key="b",
            revision_key="b",
            start_date="2026-07-27",
            end_date="2026-08-02",
        )
    )

    assert (
        conflict_response.status_code
        == 409
    )

    response_detail = (
        conflict_response
        .json()["detail"]
    )

    assert "겹" in response_detail


def test_pending_requests_do_not_block_each_other(
    schedule_conflict_context,
) -> None:
    """
    REQUESTED 상태끼리는 서로를
    확정 일정으로 취급하지 않습니다.
    """

    context = (
        schedule_conflict_context
    )

    first_response = create_assignment(
        context,
        patient_key="a",
        revision_key="a",
        start_date="2026-07-27",
        end_date="2026-08-02",
    )

    second_response = (
        create_assignment(
            context,
            patient_key="b",
            revision_key="b",
            start_date="2026-07-27",
            end_date="2026-08-02",
        )
    )

    assert_assignment_created(
        first_response
    )

    assert_assignment_created(
        second_response
    )


def test_second_accept_is_blocked_when_schedule_overlaps(
    schedule_conflict_context,
) -> None:
    """
    겹치는 요청 두 개가 대기 중인 경우,
    첫 번째 수락 후 두 번째 수락은
    409를 반환해야 합니다.
    """

    context = (
        schedule_conflict_context
    )

    first_response = create_assignment(
        context,
        patient_key="a",
        revision_key="a",
        start_date="2026-07-27",
        end_date="2026-08-02",
    )

    second_response = (
        create_assignment(
            context,
            patient_key="b",
            revision_key="b",
            start_date="2026-07-27",
            end_date="2026-08-02",
        )
    )

    first_assignment_id = (
        assert_assignment_created(
            first_response
        )
    )

    second_assignment_id = (
        assert_assignment_created(
            second_response
        )
    )

    first_accept_response = (
        accept_assignment(
            context,
            first_assignment_id,
        )
    )

    assert_assignment_accepted(
        first_accept_response
    )

    second_accept_response = (
        accept_assignment(
            context,
            second_assignment_id,
        )
    )

    assert (
        second_accept_response
        .status_code
        == 409
    )

    response_detail = (
        second_accept_response
        .json()["detail"]
    )

    assert "겹" in response_detail


def test_different_time_on_same_day_is_allowed(
    schedule_conflict_context,
) -> None:
    """
    월요일 09:00~11:00과
    월요일 11:00~12:00은 경계만
    맞닿으므로 중복이 아닙니다.
    """

    context = (
        schedule_conflict_context
    )

    first_response = create_assignment(
        context,
        patient_key="a",
        revision_key="a",
        start_date="2026-07-27",
        end_date="2026-08-02",
    )

    first_assignment_id = (
        assert_assignment_created(
            first_response
        )
    )

    assert_assignment_accepted(
        accept_assignment(
            context,
            first_assignment_id,
        )
    )

    second_response = (
        create_assignment(
            context,
            patient_key="c",
            revision_key="c",
            start_date="2026-07-27",
            end_date="2026-08-02",
        )
    )

    second_assignment_id = (
        assert_assignment_created(
            second_response
        )
    )

    assert_assignment_accepted(
        accept_assignment(
            context,
            second_assignment_id,
        )
    )


def test_same_time_with_non_overlapping_dates_is_allowed(
    schedule_conflict_context,
) -> None:
    """
    케어 시간은 같아도 배정 날짜 구간이
    겹치지 않으면 허용합니다.
    """

    context = (
        schedule_conflict_context
    )

    first_response = create_assignment(
        context,
        patient_key="a",
        revision_key="a",
        start_date="2026-07-27",
        end_date="2026-08-02",
    )

    first_assignment_id = (
        assert_assignment_created(
            first_response
        )
    )

    assert_assignment_accepted(
        accept_assignment(
            context,
            first_assignment_id,
        )
    )

    second_response = (
        create_assignment(
            context,
            patient_key="d",
            revision_key="d",
            start_date="2026-08-03",
            end_date="2026-08-09",
        )
    )

    second_assignment_id = (
        assert_assignment_created(
            second_response
        )
    )

    assert_assignment_accepted(
        accept_assignment(
            context,
            second_assignment_id,
        )
    )


def test_same_weekday_not_present_in_date_overlap_is_allowed(
    schedule_conflict_context,
) -> None:
    """
    날짜 범위는 겹치지만 교집합 구간에
    월요일이 존재하지 않으면 월요일 일정은
    실제로 충돌하지 않습니다.
    """

    context = (
        schedule_conflict_context
    )

    # 첫 배정은 월요일인 7월 27일을 포함합니다.
    first_response = create_assignment(
        context,
        patient_key="a",
        revision_key="a",
        start_date="2026-07-27",
        end_date="2026-07-29",
    )

    first_assignment_id = (
        assert_assignment_created(
            first_response
        )
    )

    assert_assignment_accepted(
        accept_assignment(
            context,
            first_assignment_id,
        )
    )

    # 두 번째 배정은 7월 28일 화요일부터
    # 8월 2일 일요일까지이므로
    # 해당 기간 안에는 월요일이 없습니다.
    second_response = (
        create_assignment(
            context,
            patient_key="d",
            revision_key="d",
            start_date="2026-07-28",
            end_date="2026-08-02",
        )
    )

    second_assignment_id = (
        assert_assignment_created(
            second_response
        )
    )

    assert_assignment_accepted(
        accept_assignment(
            context,
            second_assignment_id,
        )
    )