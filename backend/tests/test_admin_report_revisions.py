import uuid
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.ai_request import AIRequest, AIRequestStatus
from app.models.audit_log import AuditLog, AuditLogAction, AuditTargetType
from app.models.notification import (
    Notification,
    NotificationChannel,
    NotificationStatus,
    NotificationType,
)
from app.models.patient import Patient
from app.models.report_revision import ReportRevision, ReportRevisionStatus
from app.models.survey import Survey, SurveyResponse, SurveyResponseStatus
from app.models.user import User, UserRole
from app.services.auth_service import AuthService
from app.services.notification_service import NotificationService

client = TestClient(app)


@pytest.fixture()
def report_revision_context():
    db = SessionLocal()
    user_email = f"revision-user-{uuid.uuid4()}@example.com"
    admin_email = f"revision-admin-{uuid.uuid4()}@example.com"

    user = User(
        email=user_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    admin = User(
        email=admin_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.ADMIN.value,
    )
    survey = Survey(
        title=f"Revision Test Survey {uuid.uuid4()}",
        description="Test survey metadata only.",
        version=1,
        is_active=True,
    )

    try:
        db.add_all([user, admin, survey])
        db.flush()

        patient = Patient(guardian_id=user.id, name="Revision Test Patient", profile={})
        db.add(patient)
        db.flush()

        survey_response = SurveyResponse(
            user_id=user.id,
            survey_id=survey.id,
            patient_id=patient.id,
            answers={"mobility_level": "needs_support"},
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=datetime.now(timezone.utc),
        )
        db.add(survey_response)
        db.flush()

        original_result = {
            "format": "structured_care_report_v1",
            "summary": "Original internal AI result.",
            "risk_level": "low",
            "care_needs": {"mobility": "needs_support"},
            "recommendations": ["Original recommendation."],
            "next_steps": ["Admin review required."],
            "disclaimer": "This AI-generated result requires admin review before user access.",
        }
        report = AIReport(
            survey_response_id=survey_response.id,
            user_id=user.id,
            provider="openai",
            model_name="test-model",
            prompt_version="care_report_v1",
            prompt_input_summary={"answer_keys": ["mobility_level"]},
            original_result=original_result,
            generation_status=AIReportGenerationStatus.GENERATED.value,
            generated_at=datetime.now(timezone.utc),
        )
        db.add(report)
        db.flush()
        ai_request = AIRequest(
            user_id=user.id,
            survey_response_id=survey_response.id,
            ai_report_id=report.id,
            status=AIRequestStatus.APPROVED.value,
            approved_by=admin.id,
            approved_at=datetime.now(timezone.utc),
        )
        db.add(ai_request)
        db.commit()
        db.refresh(user)
        db.refresh(admin)
        db.refresh(survey_response)
        db.refresh(report)

        yield {
            "db": db,
            "user": user,
            "admin": admin,
            "survey": survey,
            "survey_response": survey_response,
            "report": report,
            "ai_request": ai_request,
            "original_result": original_result,
            "user_headers": {"Authorization": f"Bearer {create_access_token(user.id)}"},
            "admin_headers": {"Authorization": f"Bearer {create_access_token(admin.id)}"},
        }
    finally:
        db.rollback()
        db.query(AuditLog).filter(
            AuditLog.actor_user_id.in_([user.id, admin.id])
            | AuditLog.target_user_id.in_([user.id, admin.id])
        ).delete(synchronize_session=False)
        db.query(Notification).filter(Notification.user_id == user.id).delete(
            synchronize_session=False
        )
        db.query(ReportRevision).filter(ReportRevision.ai_report_id == report.id).delete()
        db.query(AIRequest).filter(AIRequest.ai_report_id == report.id).delete()
        db.query(AIReport).filter(AIReport.id == report.id).delete()
        db.query(SurveyResponse).filter(SurveyResponse.id == survey_response.id).delete()
        db.query(Patient).filter(Patient.id == patient.id).delete()
        db.query(Survey).filter(Survey.id == survey.id).delete()
        db.query(User).filter(User.email.in_([user_email, admin_email])).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()


def test_admin_can_create_report_revision(report_revision_context) -> None:
    report = report_revision_context["report"]
    admin = report_revision_context["admin"]
    revised_result = {
        **report_revision_context["original_result"],
        "summary": "Admin revised result.",
        "recommendations": ["Admin revised recommendation."],
    }

    response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={
            "revised_result": revised_result,
            "revision_note": "Reviewed by admin.",
            "user_id": str(uuid.uuid4()),
            "ai_report_id": str(uuid.uuid4()),
            "approved_by": str(uuid.uuid4()),
        },
    )

    assert response.status_code == 201
    data = response.json()
    assert data["ai_report_id"] == str(report.id)
    assert data["survey_response_id"] == str(report.survey_response_id)
    assert data["user_id"] == str(report.user_id)
    assert data["revised_result"] == revised_result
    assert data["revision_note"] == "Reviewed by admin."
    assert data["review_status"] == ReportRevisionStatus.DRAFT.value
    assert data["reviewed_by"] == str(admin.id)
    assert data["reviewed_at"] is not None
    assert data["approved_by"] is None
    assert data["approved_at"] is None

    report_revision_context["db"].refresh(report)
    assert report.original_result == report_revision_context["original_result"]

    audit_log = (
        report_revision_context["db"]
        .query(AuditLog)
        .filter(
            AuditLog.action == AuditLogAction.ADMIN_CREATED_REPORT_REVISION.value,
            AuditLog.target_id == uuid.UUID(data["id"]),
        )
        .first()
    )
    assert audit_log is not None
    assert audit_log.actor_user_id == admin.id
    assert audit_log.actor_role == "ADMIN"
    assert audit_log.target_type == AuditTargetType.REPORT_REVISION.value
    assert audit_log.target_user_id == report.user_id
    assert audit_log.event_metadata == {
        "endpoint": "create_report_revision",
        "success": True,
        "status_after": ReportRevisionStatus.DRAFT.value,
        "ai_report_id": str(report.id),
        "survey_response_id": str(report.survey_response_id),
        "report_revision_id": data["id"],
    }
    assert "Admin revised result" not in str(audit_log.event_metadata)
    assert "Reviewed by admin" not in str(audit_log.event_metadata)
    assert "original_result" not in str(audit_log.event_metadata)
    assert "revised_result" not in str(audit_log.event_metadata)


def test_admin_can_create_revision_defaulting_from_original_result(
    report_revision_context,
) -> None:
    report = report_revision_context["report"]

    response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={"revision_note": "Start from AI draft."},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["revised_result"] == report_revision_context["original_result"]
    assert data["review_status"] == ReportRevisionStatus.DRAFT.value


def test_create_revision_requires_generated_ai_report(report_revision_context) -> None:
    db = report_revision_context["db"]
    survey_response = report_revision_context["survey_response"]
    pending_report = AIReport(
        survey_response_id=survey_response.id,
        user_id=survey_response.user_id,
        provider="placeholder",
        prompt_version="care_report_v1",
        generation_status=AIReportGenerationStatus.PENDING.value,
    )
    db.add(pending_report)
    db.commit()

    response = client.post(
        f"/api/admin/ai-reports/{pending_report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={"revised_result": {"summary": "Should not be accepted."}},
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Only GENERATED AI reports can be revised."


def test_create_revision_missing_report_returns_404(report_revision_context) -> None:
    response = client.post(
        f"/api/admin/ai-reports/{uuid.uuid4()}/revisions",
        headers=report_revision_context["admin_headers"],
        json={"revised_result": {"summary": "Missing report."}},
    )

    assert response.status_code == 404


def test_admin_can_list_report_revisions_without_full_result_in_summary(
    report_revision_context,
) -> None:
    report = report_revision_context["report"]
    create_response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={"revision_note": "List summary test."},
    )
    revision_id = create_response.json()["id"]

    response = client.get(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
    )

    assert response.status_code == 200
    revisions = response.json()
    listed = [item for item in revisions if item["id"] == revision_id]
    assert len(listed) == 1
    assert listed[0]["ai_report_id"] == str(report.id)
    assert "revised_result" not in listed[0]
    assert "revision_note" not in listed[0]


def test_admin_can_get_report_revision_detail(report_revision_context) -> None:
    report = report_revision_context["report"]
    create_response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={"revision_note": "Detail test."},
    )
    revision_id = create_response.json()["id"]

    response = client.get(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["admin_headers"],
    )

    assert response.status_code == 200
    data = response.json()
    assert data["id"] == revision_id
    assert data["revised_result"] == report_revision_context["original_result"]
    assert data["revision_note"] == "Detail test."
    assert data["approved_by"] is None
    assert data["approved_at"] is None


def test_admin_can_update_report_revision(report_revision_context) -> None:
    db = report_revision_context["db"]
    report = report_revision_context["report"]
    admin = report_revision_context["admin"]
    revised_result = {
        **report_revision_context["original_result"],
        "summary": "Updated admin revision.",
    }
    create_response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={"revision_note": "Initial note."},
    )
    revision_id = create_response.json()["id"]

    response = client.patch(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["admin_headers"],
        json={
            "revised_result": revised_result,
            "revision_note": "Updated note.",
            "review_status": ReportRevisionStatus.UNDER_REVIEW.value,
            "user_id": str(uuid.uuid4()),
            "approved_by": str(uuid.uuid4()),
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["revised_result"] == revised_result
    assert data["revision_note"] == "Updated note."
    assert data["review_status"] == ReportRevisionStatus.UNDER_REVIEW.value
    assert data["reviewed_by"] == str(admin.id)
    assert data["reviewed_at"] is not None
    assert data["approved_by"] is None
    assert data["approved_at"] is None
    assert data["ai_report_id"] == str(report.id)
    assert data["survey_response_id"] == str(report.survey_response_id)
    assert data["user_id"] == str(report.user_id)

    db.refresh(report)
    assert report.original_result == report_revision_context["original_result"]

    audit_log = (
        db.query(AuditLog)
        .filter(
            AuditLog.action == AuditLogAction.ADMIN_UPDATED_REPORT_REVISION.value,
            AuditLog.target_id == uuid.UUID(revision_id),
        )
        .first()
    )
    assert audit_log is not None
    assert audit_log.actor_user_id == admin.id
    assert audit_log.actor_role == "ADMIN"
    assert audit_log.target_type == AuditTargetType.REPORT_REVISION.value
    assert audit_log.target_user_id == report.user_id
    assert audit_log.event_metadata == {
        "endpoint": "update_report_revision",
        "success": True,
        "status_before": ReportRevisionStatus.DRAFT.value,
        "status_after": ReportRevisionStatus.UNDER_REVIEW.value,
        "ai_report_id": str(report.id),
        "survey_response_id": str(report.survey_response_id),
        "report_revision_id": revision_id,
    }
    assert "Updated admin revision" not in str(audit_log.event_metadata)
    assert "Updated note" not in str(audit_log.event_metadata)
    assert "original_result" not in str(audit_log.event_metadata)
    assert "revised_result" not in str(audit_log.event_metadata)


def test_admin_can_move_revision_between_under_review_and_revised(
    report_revision_context,
) -> None:
    report = report_revision_context["report"]
    create_response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={"revision_note": "Transition setup."},
    )
    revision_id = create_response.json()["id"]

    under_review = client.patch(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["admin_headers"],
        json={"review_status": ReportRevisionStatus.UNDER_REVIEW.value},
    )
    revised = client.patch(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["admin_headers"],
        json={"review_status": ReportRevisionStatus.REVISED.value},
    )
    back_to_review = client.patch(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["admin_headers"],
        json={"review_status": ReportRevisionStatus.UNDER_REVIEW.value},
    )

    assert under_review.status_code == 200
    assert revised.status_code == 200
    assert revised.json()["review_status"] == ReportRevisionStatus.REVISED.value
    assert back_to_review.status_code == 200
    assert back_to_review.json()["review_status"] == ReportRevisionStatus.UNDER_REVIEW.value


def test_update_report_revision_rejects_approval_status(
    report_revision_context,
) -> None:
    report = report_revision_context["report"]
    create_response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={"revision_note": "Approval attempt setup."},
    )
    revision_id = create_response.json()["id"]

    response = client.patch(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["admin_headers"],
        json={"review_status": ReportRevisionStatus.APPROVED.value},
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Approval must use the approval endpoint."


def test_update_report_revision_rejects_approved_revision(
    report_revision_context,
) -> None:
    db = report_revision_context["db"]
    report = report_revision_context["report"]
    admin = report_revision_context["admin"]
    revision = ReportRevision(
        ai_report_id=report.id,
        survey_response_id=report.survey_response_id,
        user_id=report.user_id,
        revised_result=report_revision_context["original_result"],
        review_status=ReportRevisionStatus.APPROVED.value,
        reviewed_by=admin.id,
        approved_by=admin.id,
        reviewed_at=datetime.now(timezone.utc),
        approved_at=datetime.now(timezone.utc),
    )
    db.add(revision)
    db.commit()
    db.refresh(revision)

    response = client.patch(
        f"/api/admin/report-revisions/{revision.id}",
        headers=report_revision_context["admin_headers"],
        json={"revision_note": "Should not update."},
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "APPROVED report revisions cannot be modified."


def test_update_report_revision_rejects_invalid_transition(
    report_revision_context,
) -> None:
    db = report_revision_context["db"]
    report = report_revision_context["report"]
    admin = report_revision_context["admin"]
    revision = ReportRevision(
        ai_report_id=report.id,
        survey_response_id=report.survey_response_id,
        user_id=report.user_id,
        revised_result=report_revision_context["original_result"],
        review_status=ReportRevisionStatus.REJECTED.value,
        reviewed_by=admin.id,
        reviewed_at=datetime.now(timezone.utc),
    )
    db.add(revision)
    db.commit()
    db.refresh(revision)

    response = client.patch(
        f"/api/admin/report-revisions/{revision.id}",
        headers=report_revision_context["admin_headers"],
        json={"review_status": ReportRevisionStatus.UNDER_REVIEW.value},
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "REJECTED report revisions cannot be modified."


def test_update_report_revision_rejects_empty_body(report_revision_context) -> None:
    report = report_revision_context["report"]
    create_response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={"revision_note": "Empty update setup."},
    )
    revision_id = create_response.json()["id"]

    response = client.patch(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["admin_headers"],
        json={},
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Update body must include at least one field."


def test_update_report_revision_rejects_null_revised_result(
    report_revision_context,
) -> None:
    report = report_revision_context["report"]
    create_response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={"revision_note": "Null result setup."},
    )
    revision_id = create_response.json()["id"]

    response = client.patch(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["admin_headers"],
        json={"revised_result": None},
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "revised_result must be a JSON object."


def test_update_report_revision_missing_revision_returns_404(
    report_revision_context,
) -> None:
    response = client.patch(
        f"/api/admin/report-revisions/{uuid.uuid4()}",
        headers=report_revision_context["admin_headers"],
        json={"revision_note": "Missing revision."},
    )

    assert response.status_code == 404


def test_admin_can_approve_revised_report_revision(report_revision_context) -> None:
    db = report_revision_context["db"]
    report = report_revision_context["report"]
    admin = report_revision_context["admin"]
    create_response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={"revision_note": "Approval setup."},
    )
    revision_id = create_response.json()["id"]
    revise_response = client.patch(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["admin_headers"],
        json={"review_status": ReportRevisionStatus.REVISED.value},
    )
    assert revise_response.status_code == 200

    response = client.post(
        f"/api/admin/report-revisions/{revision_id}/approve",
        headers=report_revision_context["admin_headers"],
        json={
            "approved_by": str(uuid.uuid4()),
            "approved_at": datetime.now(timezone.utc).isoformat(),
            "user_id": str(uuid.uuid4()),
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["review_status"] == ReportRevisionStatus.APPROVED.value
    assert data["approved_by"] == str(admin.id)
    assert data["approved_at"] is not None
    assert data["reviewed_by"] == str(admin.id)
    assert data["reviewed_at"] is not None
    assert data["ai_report_id"] == str(report.id)
    assert data["survey_response_id"] == str(report.survey_response_id)
    assert data["user_id"] == str(report.user_id)
    assert data["revised_result"] == report_revision_context["original_result"]

    db.refresh(report)
    assert report.original_result == report_revision_context["original_result"]
    db.refresh(report_revision_context["ai_request"])
    assert (
        report_revision_context["ai_request"].status
        == AIRequestStatus.COMPLETED.value
    )

    notification = (
        db.query(Notification)
        .filter(
            Notification.report_revision_id == uuid.UUID(revision_id),
            Notification.notification_type == NotificationType.FINAL_RESULT_READY.value,
            Notification.channel == NotificationChannel.EMAIL.value,
        )
        .first()
    )
    assert notification is not None
    assert notification.user_id == report.user_id
    assert notification.status == NotificationStatus.PENDING.value
    assert notification.recipient == report_revision_context["user"].email
    assert notification.subject == "Your care report is ready"
    assert notification.message_template == "final_result_ready_v1"
    assert notification.provider is None
    assert notification.provider_message_id is None
    assert notification.error_message is None
    assert notification.sent_at is None
    assert "Original internal AI result" not in str(notification.__dict__)
    assert "needs_support" not in str(notification.__dict__)
    assert "recommendation" not in str(notification.__dict__).lower()

    audit_log = (
        db.query(AuditLog)
        .filter(
            AuditLog.action == AuditLogAction.ADMIN_APPROVED_REPORT_REVISION.value,
            AuditLog.target_id == uuid.UUID(revision_id),
        )
        .first()
    )
    assert audit_log is not None
    assert audit_log.actor_user_id == admin.id
    assert audit_log.actor_role == "ADMIN"
    assert audit_log.target_type == AuditTargetType.REPORT_REVISION.value
    assert audit_log.target_user_id == report.user_id
    assert audit_log.event_metadata == {
        "endpoint": "approve_report_revision",
        "success": True,
        "status_before": ReportRevisionStatus.REVISED.value,
        "status_after": ReportRevisionStatus.APPROVED.value,
        "ai_report_id": str(report.id),
        "survey_response_id": str(report.survey_response_id),
        "report_revision_id": revision_id,
    }
    assert report_revision_context["user"].email not in str(audit_log.event_metadata)


def test_approval_does_not_create_duplicate_final_result_notification(
    report_revision_context,
) -> None:
    db = report_revision_context["db"]
    report = report_revision_context["report"]
    user = report_revision_context["user"]
    create_response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={"revision_note": "Duplicate notification setup."},
    )
    revision_id = create_response.json()["id"]
    revise_response = client.patch(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["admin_headers"],
        json={"review_status": ReportRevisionStatus.REVISED.value},
    )
    assert revise_response.status_code == 200
    existing_notification = Notification(
        user_id=user.id,
        report_revision_id=uuid.UUID(revision_id),
        notification_type=NotificationType.FINAL_RESULT_READY.value,
        channel=NotificationChannel.EMAIL.value,
        status=NotificationStatus.PENDING.value,
        recipient=user.email,
        subject="Your care report is ready",
        message_template="final_result_ready_v1",
    )
    db.add(existing_notification)
    db.commit()

    response = client.post(
        f"/api/admin/report-revisions/{revision_id}/approve",
        headers=report_revision_context["admin_headers"],
    )

    assert response.status_code == 200
    notifications = (
        db.query(Notification)
        .filter(
            Notification.report_revision_id == uuid.UUID(revision_id),
            Notification.notification_type == NotificationType.FINAL_RESULT_READY.value,
            Notification.channel == NotificationChannel.EMAIL.value,
        )
        .all()
    )
    assert len(notifications) == 1
    assert notifications[0].id == existing_notification.id


def test_notification_creation_failure_does_not_break_approval(
    report_revision_context,
    monkeypatch,
) -> None:
    db = report_revision_context["db"]
    report = report_revision_context["report"]
    admin = report_revision_context["admin"]
    create_response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={"revision_note": "Notification failure setup."},
    )
    revision_id = create_response.json()["id"]
    revise_response = client.patch(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["admin_headers"],
        json={"review_status": ReportRevisionStatus.REVISED.value},
    )
    assert revise_response.status_code == 200

    def fail_notification_creation(_db, _revision):
        _db.rollback()
        return None

    monkeypatch.setattr(
        NotificationService,
        "create_final_result_ready_notification_safely",
        fail_notification_creation,
    )

    response = client.post(
        f"/api/admin/report-revisions/{revision_id}/approve",
        headers=report_revision_context["admin_headers"],
    )

    assert response.status_code == 200
    data = response.json()
    assert data["review_status"] == ReportRevisionStatus.APPROVED.value
    assert data["approved_by"] == str(admin.id)
    assert (
        db.query(Notification)
        .filter(Notification.report_revision_id == uuid.UUID(revision_id))
        .first()
        is None
    )


def test_approve_revision_requires_revised_status(report_revision_context) -> None:
    report = report_revision_context["report"]
    create_response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={"revision_note": "Draft approval setup."},
    )
    revision_id = create_response.json()["id"]

    draft_response = client.post(
        f"/api/admin/report-revisions/{revision_id}/approve",
        headers=report_revision_context["admin_headers"],
    )
    under_review_response = client.patch(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["admin_headers"],
        json={"review_status": ReportRevisionStatus.UNDER_REVIEW.value},
    )
    assert under_review_response.status_code == 200
    under_review_approve_response = client.post(
        f"/api/admin/report-revisions/{revision_id}/approve",
        headers=report_revision_context["admin_headers"],
    )

    assert draft_response.status_code == 409
    assert draft_response.json()["detail"] == "Only REVISED report revisions can be approved."
    assert under_review_approve_response.status_code == 409
    assert (
        under_review_approve_response.json()["detail"]
        == "Only REVISED report revisions can be approved."
    )


def test_approve_revision_rejects_rejected_or_already_approved_revision(
    report_revision_context,
) -> None:
    db = report_revision_context["db"]
    report = report_revision_context["report"]
    admin = report_revision_context["admin"]
    rejected_revision = ReportRevision(
        ai_report_id=report.id,
        survey_response_id=report.survey_response_id,
        user_id=report.user_id,
        revised_result=report_revision_context["original_result"],
        review_status=ReportRevisionStatus.REJECTED.value,
        reviewed_by=admin.id,
        reviewed_at=datetime.now(timezone.utc),
    )
    approved_revision = ReportRevision(
        ai_report_id=report.id,
        survey_response_id=report.survey_response_id,
        user_id=report.user_id,
        revised_result=report_revision_context["original_result"],
        review_status=ReportRevisionStatus.APPROVED.value,
        reviewed_by=admin.id,
        approved_by=admin.id,
        reviewed_at=datetime.now(timezone.utc),
        approved_at=datetime.now(timezone.utc),
    )
    db.add_all([rejected_revision, approved_revision])
    db.commit()
    db.refresh(rejected_revision)
    db.refresh(approved_revision)

    rejected_response = client.post(
        f"/api/admin/report-revisions/{rejected_revision.id}/approve",
        headers=report_revision_context["admin_headers"],
    )
    approved_response = client.post(
        f"/api/admin/report-revisions/{approved_revision.id}/approve",
        headers=report_revision_context["admin_headers"],
    )

    assert rejected_response.status_code == 409
    assert rejected_response.json()["detail"] == "REJECTED report revisions cannot be approved."
    assert approved_response.status_code == 409
    assert (
        approved_response.json()["detail"]
        == "APPROVED report revisions cannot be approved again."
    )


def test_approve_revision_rejects_missing_revised_result(
    report_revision_context,
) -> None:
    db = report_revision_context["db"]
    report = report_revision_context["report"]
    admin = report_revision_context["admin"]
    revision = ReportRevision(
        ai_report_id=report.id,
        survey_response_id=report.survey_response_id,
        user_id=report.user_id,
        revised_result=None,
        review_status=ReportRevisionStatus.REVISED.value,
        reviewed_by=admin.id,
        reviewed_at=datetime.now(timezone.utc),
    )
    db.add(revision)
    db.commit()
    db.refresh(revision)

    response = client.post(
        f"/api/admin/report-revisions/{revision.id}/approve",
        headers=report_revision_context["admin_headers"],
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "revised_result must be a JSON object before approval."


def test_approve_revision_rejects_duplicate_approved_revision(
    report_revision_context,
) -> None:
    db = report_revision_context["db"]
    report = report_revision_context["report"]
    admin = report_revision_context["admin"]
    approved_revision = ReportRevision(
        ai_report_id=report.id,
        survey_response_id=report.survey_response_id,
        user_id=report.user_id,
        revised_result=report_revision_context["original_result"],
        review_status=ReportRevisionStatus.APPROVED.value,
        reviewed_by=admin.id,
        approved_by=admin.id,
        reviewed_at=datetime.now(timezone.utc),
        approved_at=datetime.now(timezone.utc),
    )
    revised_revision = ReportRevision(
        ai_report_id=report.id,
        survey_response_id=report.survey_response_id,
        user_id=report.user_id,
        revised_result={**report_revision_context["original_result"], "summary": "Second revision."},
        review_status=ReportRevisionStatus.REVISED.value,
        reviewed_by=admin.id,
        reviewed_at=datetime.now(timezone.utc),
    )
    db.add_all([approved_revision, revised_revision])
    db.commit()
    db.refresh(revised_revision)

    response = client.post(
        f"/api/admin/report-revisions/{revised_revision.id}/approve",
        headers=report_revision_context["admin_headers"],
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "An APPROVED revision already exists for this AI report."


def test_approve_revision_missing_revision_returns_404(report_revision_context) -> None:
    response = client.post(
        f"/api/admin/report-revisions/{uuid.uuid4()}/approve",
        headers=report_revision_context["admin_headers"],
    )

    assert response.status_code == 404


def test_missing_report_revision_detail_returns_404(report_revision_context) -> None:
    response = client.get(
        f"/api/admin/report-revisions/{uuid.uuid4()}",
        headers=report_revision_context["admin_headers"],
    )

    assert response.status_code == 404


def test_normal_user_cannot_access_report_revision_endpoints(
    report_revision_context,
) -> None:
    report = report_revision_context["report"]
    create_response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={"revision_note": "Access control setup."},
    )
    revision_id = create_response.json()["id"]

    create_as_user = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["user_headers"],
        json={"revision_note": "Normal user should fail."},
    )
    list_as_user = client.get(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["user_headers"],
    )
    detail_as_user = client.get(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["user_headers"],
    )
    update_as_user = client.patch(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["user_headers"],
        json={"revision_note": "Normal user should fail."},
    )
    approve_as_user = client.post(
        f"/api/admin/report-revisions/{revision_id}/approve",
        headers=report_revision_context["user_headers"],
    )

    assert create_as_user.status_code == 403
    assert list_as_user.status_code == 403
    assert detail_as_user.status_code == 403
    assert update_as_user.status_code == 403
    assert approve_as_user.status_code == 403

def test_admin_can_save_revision_draft_without_status_change(
    report_revision_context,
) -> None:
    report = report_revision_context["report"]

    create_response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={
            "revision_note": "Initial draft.",
        },
    )

    assert create_response.status_code == 201

    revision_id = create_response.json()["id"]

    saved_result = {
        **report_revision_context["original_result"],
        "summary": "Temporarily saved admin draft.",
    }

    response = client.patch(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["admin_headers"],
        json={
            "revised_result": saved_result,
            "revision_note": "Temporary save.",
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["revised_result"] == saved_result
    assert data["revision_note"] == "Temporary save."
    assert (
        data["review_status"]
        == ReportRevisionStatus.DRAFT.value
    )
    assert data["approved_by"] is None
    assert data["approved_at"] is None

def test_admin_can_save_final_edit_and_complete_review(
    report_revision_context,
) -> None:
    report = report_revision_context["report"]

    create_response = client.post(
        f"/api/admin/ai-reports/{report.id}/revisions",
        headers=report_revision_context["admin_headers"],
        json={
            "revision_note": "Initial draft.",
        },
    )

    assert create_response.status_code == 201

    revision_id = create_response.json()["id"]

    final_revised_result = {
        **report_revision_context["original_result"],
        "summary": "Final reviewed admin result.",
        "recommendations": [
            "Final reviewed recommendation."
        ],
    }

    response = client.patch(
        f"/api/admin/report-revisions/{revision_id}",
        headers=report_revision_context["admin_headers"],
        json={
            "revised_result": final_revised_result,
            "revision_note": "Admin review completed.",
            "review_status": (
                ReportRevisionStatus.REVISED.value
            ),
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert (
        data["revised_result"]
        == final_revised_result
    )
    assert (
        data["revision_note"]
        == "Admin review completed."
    )
    assert (
        data["review_status"]
        == ReportRevisionStatus.REVISED.value
    )
    assert data["approved_by"] is None
    assert data["approved_at"] is None