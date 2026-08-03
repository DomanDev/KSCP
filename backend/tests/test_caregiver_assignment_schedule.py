import uuid
from datetime import date, datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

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
    CaregiverAssignmentStatus,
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


@pytest.fixture()
def caregiver_schedule_context():
    db = SessionLocal()

    guardian = User(
        email=(
            "schedule-guardian-"
            f"{uuid.uuid4()}@example.com"
        ),
        name="Schedule Guardian",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.GUARDIAN.value,
    )

    caregiver_user = User(
        email=(
            "schedule-caregiver-"
            f"{uuid.uuid4()}@example.com"
        ),
        name="Schedule Caregiver User",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.CAREGIVER.value,
    )

    other_caregiver_user = User(
        email=(
            "schedule-other-caregiver-"
            f"{uuid.uuid4()}@example.com"
        ),
        name="Other Caregiver User",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.CAREGIVER.value,
    )

    admin = User(
        email=(
            "schedule-admin-"
            f"{uuid.uuid4()}@example.com"
        ),
        name="Schedule Admin",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.ADMIN.value,
    )

    survey = Survey(
        title=f"Caregiver Schedule {uuid.uuid4()}",
        version=1,
        is_active=True,
    )

    try:
        db.add_all(
            [
                guardian,
                caregiver_user,
                other_caregiver_user,
                admin,
                survey,
            ]
        )
        db.flush()

        caregiver = Caregiver(
            user_id=caregiver_user.id,
            name="배정 간병인",
            services=["personal_care"],
            service_regions=["seoul"],
            languages=["ko"],
            certifications=[],
            preferred_work_types=[],
            availability={},
            status=CaregiverStatus.ACTIVE.value,
            profile={},
        )

        other_caregiver = Caregiver(
            user_id=other_caregiver_user.id,
            name="다른 간병인",
            services=["personal_care"],
            service_regions=["seoul"],
            languages=["ko"],
            certifications=[],
            preferred_work_types=[],
            availability={},
            status=CaregiverStatus.ACTIVE.value,
            profile={},
        )

        patient = Patient(
            guardian_id=guardian.id,
            name="스케줄 조회 환자",
            care_status="MATCHING",
            profile={},
        )

        db.add_all(
            [
                caregiver,
                other_caregiver,
                patient,
            ]
        )
        db.flush()

        survey_response = SurveyResponse(
            user_id=guardian.id,
            survey_id=survey.id,
            patient_id=patient.id,
            answers={
                "care_needed_reason": (
                    "일상생활 지원이 필요합니다."
                )
            },
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=datetime.now(timezone.utc),
        )

        db.add(survey_response)
        db.flush()

        original_result = {
            "format": "structured_care_report_v1",
            "internalSummary": (
                "간병인에게 노출되면 안 되는 AI 원본"
            ),
        }

        final_result = {
            "format": "structured_care_report_v1",
            "weeklySchedule": [
                {
                    "day": "월요일",
                    "tasks": [
                        {
                            "time": "09:00",
                            "category": "복약",
                            "title": "아침 복약 확인",
                            "detail": "식후 복약을 확인합니다.",
                            "reason": "복약 누락 예방",
                            "priority": "높음",
                        }
                    ],
                }
            ],
            "vipPlan": {
                "title": "최종 승인 돌봄 계획",
                "subtitle": "간병인 제공용",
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

        revision = ReportRevision(
            ai_report_id=report.id,
            survey_response_id=survey_response.id,
            user_id=guardian.id,
            revised_result=final_result,
            revision_note=(
                "간병인에게 노출되면 안 되는 관리자 메모"
            ),
            review_status=(
                ReportRevisionStatus.APPROVED.value
            ),
            reviewed_by=admin.id,
            approved_by=admin.id,
            reviewed_at=datetime.now(timezone.utc),
            approved_at=datetime.now(timezone.utc),
        )

        db.add(revision)
        db.flush()

        assignment = CaregiverAssignment(
            patient_id=patient.id,
            guardian_id=guardian.id,
            caregiver_id=caregiver.id,
            report_revision_id=revision.id,
            status=(
                CaregiverAssignmentStatus.REQUESTED.value
            ),
            requested_by=guardian.id,
            start_date=(
                date.today()
                + timedelta(days=1)
            ),
            end_date=(
                date.today()
                + timedelta(days=7)
            ),
        )

        db.add(assignment)
        db.commit()

        db.refresh(guardian)
        db.refresh(caregiver_user)
        db.refresh(other_caregiver_user)
        db.refresh(admin)
        db.refresh(caregiver)
        db.refresh(other_caregiver)
        db.refresh(patient)
        db.refresh(survey_response)
        db.refresh(report)
        db.refresh(revision)
        db.refresh(assignment)

        yield {
            "guardian": guardian,
            "caregiver_user": caregiver_user,
            "other_caregiver_user": (
                other_caregiver_user
            ),
            "admin": admin,
            "caregiver": caregiver,
            "other_caregiver": other_caregiver,
            "patient": patient,
            "survey": survey,
            "survey_response": survey_response,
            "report": report,
            "revision": revision,
            "assignment": assignment,
            "original_result": original_result,
            "final_result": final_result,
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

        db.query(CaregiverAssignment).filter(
            CaregiverAssignment.guardian_id
            == guardian.id
        ).delete(synchronize_session=False)

        db.query(ReportRevision).filter(
            ReportRevision.ai_report_id == report.id
        ).delete(synchronize_session=False)

        db.query(AIReport).filter(
            AIReport.id == report.id
        ).delete(synchronize_session=False)

        db.query(SurveyResponse).filter(
            SurveyResponse.id == survey_response.id
        ).delete(synchronize_session=False)

        db.query(Patient).filter(
            Patient.id == patient.id
        ).delete(synchronize_session=False)

        db.query(Caregiver).filter(
            Caregiver.id.in_(
                [
                    caregiver.id,
                    other_caregiver.id,
                ]
            )
        ).delete(synchronize_session=False)

        db.query(Survey).filter(
            Survey.id == survey.id
        ).delete(synchronize_session=False)

        db.query(User).filter(
            User.id.in_(
                [
                    guardian.id,
                    caregiver_user.id,
                    other_caregiver_user.id,
                    admin.id,
                ]
            )
        ).delete(synchronize_session=False)

        db.commit()
        db.close()


def test_caregiver_can_read_requested_assignment_schedule(
    caregiver_schedule_context,
) -> None:
    assignment = (
        caregiver_schedule_context["assignment"]
    )
    patient = caregiver_schedule_context["patient"]
    revision = (
        caregiver_schedule_context["revision"]
    )

    response = client.get(
        (
            "/api/caregivers/assignments/"
            f"{assignment.id}/schedule"
        ),
        headers=(
            caregiver_schedule_context[
                "caregiver_headers"
            ]
        ),
    )

    assert response.status_code == 200

    data = response.json()

    assert data["assignment_id"] == str(assignment.id)
    assert data["patient_id"] == str(patient.id)
    assert data["patient_name"] == patient.name
    assert (
        data["report_revision_id"]
        == str(revision.id)
    )
    assert (
        data["assignment_status"]
        == CaregiverAssignmentStatus.REQUESTED.value
    )
    assert (
        data["result"]
        == caregiver_schedule_context["final_result"]
    )
    assert (
        data["result"]
        != caregiver_schedule_context["original_result"]
    )
    assert data["approved_at"] is not None

    assert "original_result" not in data
    assert "revised_result" not in data
    assert "revision_note" not in data
    assert "guardian_id" not in data


def test_admin_can_read_approved_assignment_schedule(
    caregiver_schedule_context,
) -> None:
    assignment = caregiver_schedule_context["assignment"]

    response = client.get(
        (
            "/api/admin/caregiver-assignments/"
            f"{assignment.id}/schedule"
        ),
        headers=caregiver_schedule_context["admin_headers"],
    )

    assert response.status_code == 200

    data = response.json()

    assert (
        data["result"]
        == caregiver_schedule_context["final_result"]
    )
    assert (
        data["result"]
        != caregiver_schedule_context["original_result"]
    )
    assert "original_result" not in data
    assert "revised_result" not in data
    assert "revision_note" not in data
    assert "guardian_id" not in data


def test_guardian_cannot_use_admin_assignment_schedule_endpoint(
    caregiver_schedule_context,
) -> None:
    assignment = caregiver_schedule_context["assignment"]

    response = client.get(
        (
            "/api/admin/caregiver-assignments/"
            f"{assignment.id}/schedule"
        ),
        headers=caregiver_schedule_context["guardian_headers"],
    )

    assert response.status_code == 403


def test_admin_cannot_read_unapproved_assignment_schedule(
    caregiver_schedule_context,
) -> None:
    revision_id = caregiver_schedule_context["revision"].id
    assignment_id = caregiver_schedule_context["assignment"].id
    setup_db = SessionLocal()

    try:
        revision = setup_db.get(ReportRevision, revision_id)

        assert revision is not None

        revision.review_status = (
            ReportRevisionStatus.REVISED.value
        )
        revision.approved_by = None
        revision.approved_at = None
        setup_db.commit()

    finally:
        setup_db.close()

    response = client.get(
        (
            "/api/admin/caregiver-assignments/"
            f"{assignment_id}/schedule"
        ),
        headers=caregiver_schedule_context["admin_headers"],
    )

    assert response.status_code == 404
    assert response.json()["detail"] == (
        "Approved care schedule not found."
    )


def test_other_caregiver_cannot_read_assignment_schedule(
    caregiver_schedule_context,
) -> None:
    assignment = (
        caregiver_schedule_context["assignment"]
    )

    response = client.get(
        (
            "/api/caregivers/assignments/"
            f"{assignment.id}/schedule"
        ),
        headers=(
            caregiver_schedule_context[
                "other_caregiver_headers"
            ]
        ),
    )

    assert response.status_code == 404
    assert (
        response.json()["detail"]
        == "Assignment not found."
    )


def test_guardian_cannot_use_caregiver_schedule_endpoint(
    caregiver_schedule_context,
) -> None:
    assignment = (
        caregiver_schedule_context["assignment"]
    )

    response = client.get(
        (
            "/api/caregivers/assignments/"
            f"{assignment.id}/schedule"
        ),
        headers=(
            caregiver_schedule_context[
                "guardian_headers"
            ]
        ),
    )

    assert response.status_code == 403


@pytest.mark.parametrize(
    "assignment_status",
    [
        CaregiverAssignmentStatus.REJECTED.value,
        CaregiverAssignmentStatus.CANCELLED.value,
    ],
)
def test_caregiver_cannot_read_inactive_assignment_schedule(
    caregiver_schedule_context,
    assignment_status: str,
) -> None:
    assignment_id = (
        caregiver_schedule_context["assignment"].id
    )

    setup_db = SessionLocal()

    try:
        assignment = setup_db.get(
            CaregiverAssignment,
            assignment_id,
        )

        assert assignment is not None

        assignment.status = assignment_status
        setup_db.commit()

    finally:
        setup_db.close()

    response = client.get(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/schedule"
        ),
        headers=(
            caregiver_schedule_context[
                "caregiver_headers"
            ]
        ),
    )

    assert response.status_code == 409
    assert response.json()["detail"] == (
        "Care schedule is not available for "
        "rejected or cancelled assignments."
    )


def test_unapproved_revision_is_not_exposed_to_caregiver(
    caregiver_schedule_context,
) -> None:
    revision_id = (
        caregiver_schedule_context["revision"].id
    )
    assignment_id = (
        caregiver_schedule_context["assignment"].id
    )

    setup_db = SessionLocal()

    try:
        revision = setup_db.get(
            ReportRevision,
            revision_id,
        )

        assert revision is not None

        revision.review_status = (
            ReportRevisionStatus.REVISED.value
        )
        revision.approved_by = None
        revision.approved_at = None

        setup_db.commit()

    finally:
        setup_db.close()

    response = client.get(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/schedule"
        ),
        headers=(
            caregiver_schedule_context[
                "caregiver_headers"
            ]
        ),
    )

    assert response.status_code == 404
    assert response.json()["detail"] == (
        "Approved care schedule not found."
    )
