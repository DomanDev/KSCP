import uuid

from fastapi.testclient import TestClient

from app.api.endpoints.admin_ai_approvals import get_ai_provider
from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.ai_report import AIReportGenerationStatus, AIReport
from app.models.ai_request import AIRequest, AIRequestStatus
from app.models.audit_log import AuditLog, AuditLogAction
from app.models.notification import Notification, NotificationStatus
from app.models.patient import Patient
from app.models.report_revision import ReportRevision, ReportRevisionStatus
from app.models.survey import (
    Survey,
    SurveyQuestion,
    SurveyQuestionType,
    SurveyResponse,
)
from app.models.user import User, UserRole
from app.services.auth_service import AuthService
from app.services.fake_ai_provider import DevelopmentFakeAIProvider

client = TestClient(app)


def _auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_backend_mvp_happy_path_approval_gate_notification_and_audit() -> None:
    db = SessionLocal()
    user_email = f"mvp-user-{uuid.uuid4()}@example.com"
    admin_email = f"mvp-admin-{uuid.uuid4()}@example.com"
    password = "test-password-123"
    user: User | None = None
    admin: User | None = None
    survey: Survey | None = None

    try:
        user = User(
            email=user_email,
            password_hash=AuthService.hash_password(password),
            role=UserRole.GUARDIAN.value,
        )
        admin = User(
            email=admin_email,
            password_hash=AuthService.hash_password(password),
            role=UserRole.ADMIN.value,
        )
        survey = Survey(
            title=f"MVP Happy Path Survey {uuid.uuid4()}",
            description="Test survey metadata only.",
            version=999,
            is_active=True,
        )
        db.add_all([user, admin, survey])
        db.flush()
        db.add_all(
            [
                SurveyQuestion(
                    survey_id=survey.id,
                    question_key="care_needed_reason",
                    question_text="Care reason",
                    question_type=SurveyQuestionType.TEXTAREA.value,
                    is_required=True,
                    display_order=1,
                ),
                SurveyQuestion(
                    survey_id=survey.id,
                    question_key="mobility_level",
                    question_text="Mobility level",
                    question_type=SurveyQuestionType.SINGLE_CHOICE.value,
                    options={"choices": ["independent", "needs_support"]},
                    is_required=True,
                    display_order=2,
                ),
            ]
        )
        db.commit()
        db.refresh(user)
        db.refresh(admin)
        db.refresh(survey)

        login_response = client.post(
            "/api/auth/login",
            json={"email": user_email, "password": password},
        )
        assert login_response.status_code == 200
        user_headers = _auth_headers(login_response.json()["access_token"])
        admin_headers = _auth_headers(create_access_token(admin.id))

        me_response = client.get("/api/auth/me", headers=user_headers)
        assert me_response.status_code == 200
        assert me_response.json()["email"] == user_email

        patient_response = client.post(
            "/api/patients/",
            headers=user_headers,
            json={"name": "MVP Test Patient", "profile": {}},
        )
        assert patient_response.status_code == 201
        patient_id = patient_response.json()["id"]

        active_survey_response = client.get("/api/surveys/active", headers=user_headers)
        assert active_survey_response.status_code == 200
        active_survey = active_survey_response.json()
        assert active_survey["id"] == str(survey.id)

        answers = {
            "care_needed_reason": "Sensitive free text should not enter audit logs.",
            "mobility_level": "needs_support",
        }
        submit_response = client.post(
            "/api/survey-responses",
            headers=user_headers,
            json={
                "survey_id": active_survey["id"],
                "patient_id": patient_id,
                "answers": answers,
            },
        )
        assert submit_response.status_code == 201
        survey_response_id = submit_response.json()["id"]

        user_admin_response = client.get("/api/admin/ai-reports", headers=user_headers)
        assert user_admin_response.status_code == 403

        create_request_response = client.post(
            f"/api/ai-requests/from-response/{survey_response_id}",
            headers=user_headers,
        )
        assert create_request_response.status_code == 201
        ai_request_id = create_request_response.json()["id"]
        ai_report_id = create_request_response.json()["ai_report_id"]

        app.dependency_overrides[get_ai_provider] = lambda: DevelopmentFakeAIProvider()
        try:
            generate_response = client.post(
                f"/api/admin/ai-approvals/{ai_request_id}/approve-and-generate",
                headers=admin_headers,
            )
        finally:
            app.dependency_overrides.pop(get_ai_provider, None)
        assert generate_response.status_code == 200
        generated_report = generate_response.json()["ai_report"]
        assert generated_report["generation_status"] == AIReportGenerationStatus.GENERATED.value
        assert generated_report["original_result"]["format"] == "structured_care_report_v1"
        assert len(generated_report["original_result"]["weeklySchedule"]) == 7
        assert generate_response.json()["ai_request"]["status"] == AIRequestStatus.APPROVED.value

        final_result = {
            "summary": "Approved final summary.",
            "risk_level": "low",
            "recommendations": ["Use the approved final guidance."],
        }
        create_revision_response = client.post(
            f"/api/admin/ai-reports/{ai_report_id}/revisions",
            headers=admin_headers,
            json={"revised_result": final_result, "revision_note": "Internal note"},
        )
        assert create_revision_response.status_code == 201
        revision_id = create_revision_response.json()["id"]

        create_unapproved_revision_response = client.post(
            f"/api/admin/ai-reports/{ai_report_id}/revisions",
            headers=admin_headers,
            json={
                "revised_result": {"summary": "Unapproved draft result."},
                "revision_note": "Internal draft",
            },
        )
        assert create_unapproved_revision_response.status_code == 201
        unapproved_revision_id = create_unapproved_revision_response.json()["id"]

        update_revision_response = client.patch(
            f"/api/admin/report-revisions/{revision_id}",
            headers=admin_headers,
            json={"review_status": ReportRevisionStatus.REVISED.value},
        )
        assert update_revision_response.status_code == 200
        assert update_revision_response.json()["review_status"] == ReportRevisionStatus.REVISED.value

        approve_response = client.post(
            f"/api/admin/report-revisions/{revision_id}/approve",
            headers=admin_headers,
        )
        assert approve_response.status_code == 200
        assert approve_response.json()["review_status"] == ReportRevisionStatus.APPROVED.value
        db.expire_all()
        completed_request = db.query(AIRequest).filter(AIRequest.id == ai_request_id).one()
        assert completed_request.status == AIRequestStatus.COMPLETED.value

        unapproved_result_response = client.get(
            f"/api/results/{unapproved_revision_id}",
            headers=user_headers,
        )
        assert unapproved_result_response.status_code == 404

        result_list_response = client.get("/api/results/me", headers=user_headers)
        assert result_list_response.status_code == 200
        result_list = result_list_response.json()
        assert [item["id"] for item in result_list] == [revision_id]
        assert "Internal generated summary" not in str(result_list)
        assert "Unapproved draft result" not in str(result_list)

        result_detail_response = client.get(f"/api/results/{revision_id}", headers=user_headers)
        assert result_detail_response.status_code == 200
        result_detail = result_detail_response.json()
        assert result_detail["result"] == final_result
        assert "original_result" not in result_detail
        assert "prompt_input_summary" not in result_detail
        assert "token_usage" not in result_detail
        assert "revision_note" not in result_detail

        notification_list_response = client.get(
            "/api/admin/notifications",
            headers=admin_headers,
            params={"report_revision_id": revision_id},
        )
        assert notification_list_response.status_code == 200
        notifications = notification_list_response.json()
        assert len(notifications) == 1
        notification = notifications[0]
        assert notification["status"] == NotificationStatus.PENDING.value
        assert "recipient" not in notification
        assert user_email not in str(notification)
        assert "Approved final summary" not in str(notification)

        send_notification_response = client.post(
            f"/api/admin/notifications/{notification['id']}/send",
            headers=admin_headers,
        )
        assert send_notification_response.status_code == 200
        sent_notification = send_notification_response.json()
        assert sent_notification["status"] == NotificationStatus.SENT.value
        assert sent_notification["provider"] == "placeholder"
        assert sent_notification["provider_message_id"] == "placeholder-message-id"
        assert "recipient" not in sent_notification
        assert user_email not in str(sent_notification)
        assert "Approved final summary" not in str(sent_notification)

        audit_actions = {
            row.action: row
            for row in db.query(AuditLog)
            .filter(
                AuditLog.action.in_(
                    [
                        AuditLogAction.SURVEY_RESPONSE_SUBMITTED.value,
                        AuditLogAction.ADMIN_APPROVED_REPORT_REVISION.value,
                        AuditLogAction.USER_VIEWED_FINAL_RESULT.value,
                    ]
                ),
                AuditLog.target_user_id == user.id,
            )
            .all()
        }
        assert AuditLogAction.SURVEY_RESPONSE_SUBMITTED.value in audit_actions
        assert AuditLogAction.ADMIN_APPROVED_REPORT_REVISION.value in audit_actions
        assert AuditLogAction.USER_VIEWED_FINAL_RESULT.value in audit_actions

        for audit_log in audit_actions.values():
            metadata_text = str(audit_log.event_metadata)
            assert "Sensitive free text" not in metadata_text
            assert "Internal generated summary" not in metadata_text
            assert "Approved final summary" not in metadata_text
            assert "answers" not in metadata_text
            assert "original_result" not in metadata_text
            assert "revised_result" not in metadata_text
    finally:
        app.dependency_overrides.pop(get_ai_provider, None)
        db.rollback()
        if user is not None:
            db.query(AuditLog).filter(
                (AuditLog.actor_user_id == user.id)
                | (AuditLog.target_user_id == user.id)
            ).delete(synchronize_session=False)
            db.query(Notification).filter(Notification.user_id == user.id).delete(
                synchronize_session=False
            )
            db.query(ReportRevision).filter(ReportRevision.user_id == user.id).delete(
                synchronize_session=False
            )
            db.query(AIRequest).filter(AIRequest.user_id == user.id).delete(
                synchronize_session=False
            )
            db.query(AIReport).filter(AIReport.user_id == user.id).delete(
                synchronize_session=False
            )
            db.query(SurveyResponse).filter(SurveyResponse.user_id == user.id).delete(
                synchronize_session=False
            )
            db.query(Patient).filter(Patient.guardian_id == user.id).delete(
                synchronize_session=False
            )
        if survey is not None:
            db.query(SurveyQuestion).filter(SurveyQuestion.survey_id == survey.id).delete(
                synchronize_session=False
            )
            db.query(Survey).filter(Survey.id == survey.id).delete(
                synchronize_session=False
            )
        if user is not None and admin is not None:
            db.query(User).filter(User.email.in_([user_email, admin_email])).delete(
                synchronize_session=False
            )
        db.commit()
        db.close()
