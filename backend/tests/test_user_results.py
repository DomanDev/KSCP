import uuid
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.audit_log import AuditLog, AuditLogAction, AuditTargetType
from app.models.patient import Patient
from app.models.report_revision import ReportRevision, ReportRevisionStatus
from app.models.survey import Survey, SurveyResponse, SurveyResponseStatus
from app.models.user import User, UserRole
from app.services.auth_service import AuthService

client = TestClient(app)


@pytest.fixture()
def user_result_context():
    db = SessionLocal()
    user_a_email = f"result-a-{uuid.uuid4()}@example.com"
    user_b_email = f"result-b-{uuid.uuid4()}@example.com"

    user_a = User(
        email=user_a_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    user_b = User(
        email=user_b_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    survey = Survey(
        title=f"Result Test Survey {uuid.uuid4()}",
        description="Test survey metadata only.",
        version=1,
        is_active=True,
    )

    try:
        db.add_all([user_a, user_b, survey])
        db.flush()

        patient_a = Patient(guardian_id=user_a.id, name="Result Patient A", profile={})
        patient_b = Patient(guardian_id=user_b.id, name="Result Patient B", profile={})
        db.add_all([patient_a, patient_b])
        db.flush()

        response_a = SurveyResponse(
            user_id=user_a.id,
            survey_id=survey.id,
            patient_id=patient_a.id,
            answers={"mobility_level": "needs_support"},
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=datetime.now(timezone.utc),
        )
        response_b = SurveyResponse(
            user_id=user_b.id,
            survey_id=survey.id,
            patient_id=patient_b.id,
            answers={"mobility_level": "independent"},
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=datetime.now(timezone.utc),
        )
        db.add_all([response_a, response_b])
        db.flush()

        original_result_a = {
            "summary": "Raw AI output for user A.",
            "internal_marker": "original-only",
        }
        approved_result_a = {
            "summary": "Approved final result for user A.",
            "risk_level": "low",
            "recommendations": ["Follow the approved care plan."],
        }
        original_result_b = {
            "summary": "Raw AI output for user B.",
            "internal_marker": "other-original-only",
        }
        approved_result_b = {
            "summary": "Approved final result for user B.",
            "risk_level": "medium",
            "recommendations": ["Other user's approved result."],
        }

        report_a = AIReport(
            survey_response_id=response_a.id,
            user_id=user_a.id,
            provider="openai",
            model_name="test-model",
            prompt_version="care_report_v1",
            prompt_input_summary={"answer_keys": ["mobility_level"]},
            original_result=original_result_a,
            generation_status=AIReportGenerationStatus.GENERATED.value,
            generated_at=datetime.now(timezone.utc),
        )
        report_b = AIReport(
            survey_response_id=response_b.id,
            user_id=user_b.id,
            provider="openai",
            model_name="test-model",
            prompt_version="care_report_v1",
            prompt_input_summary={"answer_keys": ["mobility_level"]},
            original_result=original_result_b,
            generation_status=AIReportGenerationStatus.GENERATED.value,
            generated_at=datetime.now(timezone.utc),
        )
        db.add_all([report_a, report_b])
        db.flush()

        approved_revision_a = ReportRevision(
            ai_report_id=report_a.id,
            survey_response_id=response_a.id,
            user_id=user_a.id,
            revised_result=approved_result_a,
            revision_note="Internal admin note for user A.",
            review_status=ReportRevisionStatus.APPROVED.value,
            reviewed_by=user_a.id,
            approved_by=user_a.id,
            reviewed_at=datetime.now(timezone.utc),
            approved_at=datetime.now(timezone.utc),
        )
        unapproved_revision_a = ReportRevision(
            ai_report_id=report_a.id,
            survey_response_id=response_a.id,
            user_id=user_a.id,
            revised_result={"summary": "Unapproved draft for user A."},
            revision_note="Internal draft note.",
            review_status=ReportRevisionStatus.REVISED.value,
            reviewed_by=user_a.id,
            reviewed_at=datetime.now(timezone.utc),
        )
        approved_revision_b = ReportRevision(
            ai_report_id=report_b.id,
            survey_response_id=response_b.id,
            user_id=user_b.id,
            revised_result=approved_result_b,
            revision_note="Internal admin note for user B.",
            review_status=ReportRevisionStatus.APPROVED.value,
            reviewed_by=user_b.id,
            approved_by=user_b.id,
            reviewed_at=datetime.now(timezone.utc),
            approved_at=datetime.now(timezone.utc),
        )
        db.add_all([approved_revision_a, unapproved_revision_a, approved_revision_b])
        db.commit()

        db.refresh(user_a)
        db.refresh(user_b)
        db.refresh(approved_revision_a)
        db.refresh(unapproved_revision_a)
        db.refresh(approved_revision_b)

        yield {
            "user_a_headers": {"Authorization": f"Bearer {create_access_token(user_a.id)}"},
            "user_b_headers": {"Authorization": f"Bearer {create_access_token(user_b.id)}"},
            "patient_a": patient_a,
            "approved_revision_a": approved_revision_a,
            "unapproved_revision_a": unapproved_revision_a,
            "approved_revision_b": approved_revision_b,
            "approved_result_a": approved_result_a,
            "original_result_a": original_result_a,
        }
    finally:
        db.rollback()
        db.query(AuditLog).filter(
            AuditLog.actor_user_id.in_([user_a.id, user_b.id])
            | AuditLog.target_user_id.in_([user_a.id, user_b.id])
        ).delete(synchronize_session=False)
        db.query(ReportRevision).filter(
            ReportRevision.ai_report_id.in_([report_a.id, report_b.id])
        ).delete(synchronize_session=False)
        db.query(AIReport).filter(AIReport.id.in_([report_a.id, report_b.id])).delete(
            synchronize_session=False
        )
        db.query(SurveyResponse).filter(
            SurveyResponse.id.in_([response_a.id, response_b.id])
        ).delete(synchronize_session=False)
        db.query(Patient).filter(Patient.id.in_([patient_a.id, patient_b.id])).delete(
            synchronize_session=False
        )
        db.query(Survey).filter(Survey.id == survey.id).delete()
        db.query(User).filter(User.email.in_([user_a_email, user_b_email])).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()


def assert_user_result_response_is_safe(data: dict) -> None:
    assert "original_result" not in data
    assert "prompt_input_summary" not in data
    assert "token_usage" not in data
    assert "error_message" not in data
    assert "generation_status" not in data
    assert "reviewed_by" not in data
    assert "approved_by" not in data
    assert "revision_note" not in data


def test_user_can_list_only_own_approved_results(user_result_context) -> None:
    response = client.get(
        "/api/results/me",
        headers=user_result_context["user_a_headers"],
    )

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["id"] == str(user_result_context["approved_revision_a"].id)
    assert data[0]["patient_id"] == str(user_result_context["patient_a"].id)
    assert data[0]["patient_name"] == user_result_context["patient_a"].name
    assert data[0]["result"] == user_result_context["approved_result_a"]
    assert "original-only" not in str(data[0])
    assert "Unapproved draft" not in str(data[0])
    assert_user_result_response_is_safe(data[0])


def test_user_can_get_own_approved_result_detail(user_result_context) -> None:
    db = SessionLocal()
    result_id = user_result_context["approved_revision_a"].id

    try:
        response = client.get(
            f"/api/results/{result_id}",
            headers=user_result_context["user_a_headers"],
        )

        assert response.status_code == 200
        data = response.json()
        assert data["id"] == str(result_id)
        assert data["patient_id"] == str(user_result_context["patient_a"].id)
        assert data["patient_name"] == user_result_context["patient_a"].name
        assert data["survey_response_id"] == str(
            user_result_context["approved_revision_a"].survey_response_id
        )
        assert data["ai_report_id"] == str(user_result_context["approved_revision_a"].ai_report_id)
        assert data["result"] == user_result_context["approved_result_a"]
        assert data["approved_at"] is not None
        assert_user_result_response_is_safe(data)

        audit_log = (
            db.query(AuditLog)
            .filter(
                AuditLog.action == AuditLogAction.USER_VIEWED_FINAL_RESULT.value,
                AuditLog.target_id == result_id,
            )
            .first()
        )
        assert audit_log is not None
        assert audit_log.actor_role == "USER"
        assert audit_log.target_type == AuditTargetType.FINAL_RESULT.value
        assert audit_log.target_user_id == audit_log.actor_user_id
        assert audit_log.event_metadata == {
            "endpoint": "get_final_result",
            "success": True,
            "result_id": str(result_id),
            "report_revision_id": str(result_id),
        }
    finally:
        db.close()


def test_user_cannot_get_unapproved_result(user_result_context) -> None:
    result_id = user_result_context["unapproved_revision_a"].id

    response = client.get(
        f"/api/results/{result_id}",
        headers=user_result_context["user_a_headers"],
    )

    assert response.status_code == 404


def test_user_cannot_get_another_users_approved_result(user_result_context) -> None:
    result_id = user_result_context["approved_revision_b"].id

    response = client.get(
        f"/api/results/{result_id}",
        headers=user_result_context["user_a_headers"],
    )

    assert response.status_code == 404


def test_unauthenticated_user_cannot_access_results(user_result_context) -> None:
    list_response = client.get("/api/results/me")
    detail_response = client.get(f"/api/results/{user_result_context['approved_revision_a'].id}")

    assert list_response.status_code == 401
    assert detail_response.status_code == 401
