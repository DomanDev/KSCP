import uuid
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.audit_log import AuditLog, AuditLogAction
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
from app.services.email_provider import EmailProviderResponse
from app.services.notification_service import NotificationService

client = TestClient(app)


class FailingEndpointEmailProvider:
    provider_name = "failing"

    def send_email(
        self,
        *,
        to: str,
        subject: str,
        body: str,
    ) -> EmailProviderResponse:
        raise RuntimeError("smtp password=secret sk-test raw provider failure")


@pytest.fixture()
def admin_notification_context():
    db = SessionLocal()
    user_email = f"notification-user-{uuid.uuid4()}@example.com"
    admin_email = f"notification-admin-{uuid.uuid4()}@example.com"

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
        title=f"Admin Notification Test Survey {uuid.uuid4()}",
        description="Test survey metadata only.",
        version=1,
        is_active=True,
    )

    try:
        db.add_all([user, admin, survey])
        db.flush()

        patient = Patient(guardian_id=user.id, name="Notification Test Patient", profile={})
        db.add(patient)
        db.flush()

        survey_response = SurveyResponse(
            user_id=user.id,
            survey_id=survey.id,
            patient_id=patient.id,
            answers={"additional_notes": "sensitive free text"},
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=datetime.now(timezone.utc),
        )
        db.add(survey_response)
        db.flush()

        ai_report = AIReport(
            survey_response_id=survey_response.id,
            user_id=user.id,
            provider="placeholder",
            model_name="placeholder-model",
            prompt_version="care_report_v1",
            original_result={"summary": "internal ai result"},
            generation_status=AIReportGenerationStatus.GENERATED.value,
            generated_at=datetime.now(timezone.utc),
        )
        db.add(ai_report)
        db.flush()

        revision = ReportRevision(
            ai_report_id=ai_report.id,
            survey_response_id=survey_response.id,
            user_id=user.id,
            revised_result={"summary": "final sensitive result"},
            review_status=ReportRevisionStatus.APPROVED.value,
        )
        db.add(revision)
        db.flush()

        notification = NotificationService.create_final_result_ready_notification(
            db,
            revision,
        )
        db.commit()
        db.refresh(user)
        db.refresh(admin)
        db.refresh(notification)

        yield {
            "db": db,
            "user": user,
            "admin": admin,
            "notification": notification,
            "user_headers": {"Authorization": f"Bearer {create_access_token(user.id)}"},
            "admin_headers": {
                "Authorization": f"Bearer {create_access_token(admin.id)}"
            },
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
        db.query(ReportRevision).filter(ReportRevision.user_id == user.id).delete(
            synchronize_session=False
        )
        db.query(AIReport).filter(AIReport.user_id == user.id).delete(
            synchronize_session=False
        )
        db.query(SurveyResponse).filter(SurveyResponse.user_id == user.id).delete(
            synchronize_session=False
        )
        db.query(Patient).filter(Patient.id == patient.id).delete()
        db.query(Survey).filter(Survey.id == survey.id).delete(
            synchronize_session=False
        )
        db.query(User).filter(User.email.in_([user_email, admin_email])).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()


def test_admin_can_send_notification_with_placeholder_provider(
    admin_notification_context,
) -> None:
    db = admin_notification_context["db"]
    notification = admin_notification_context["notification"]

    response = client.post(
        f"/api/admin/notifications/{notification.id}/send",
        headers=admin_notification_context["admin_headers"],
    )

    assert response.status_code == 200
    data = response.json()
    assert data["id"] == str(notification.id)
    assert data["user_id"] == str(notification.user_id)
    assert data["report_revision_id"] == str(notification.report_revision_id)
    assert data["notification_type"] == NotificationType.FINAL_RESULT_READY.value
    assert data["channel"] == NotificationChannel.EMAIL.value
    assert data["status"] == NotificationStatus.SENT.value
    assert data["subject"] == "Your care report is ready"
    assert data["message_template"] == "final_result_ready_v1"
    assert data["provider"] == "placeholder"
    assert data["provider_message_id"] == "placeholder-message-id"
    assert data["error_message"] is None
    assert data["sent_at"] is not None
    assert "recipient" not in data
    assert "final sensitive result" not in str(data)
    assert "internal ai result" not in str(data)
    assert admin_notification_context["user"].email not in str(data)

    db.refresh(notification)
    assert notification.status == NotificationStatus.SENT.value
    assert notification.provider == "placeholder"


def test_admin_can_list_notifications_with_safe_filters(
    admin_notification_context,
) -> None:
    notification = admin_notification_context["notification"]
    user = admin_notification_context["user"]

    response = client.get(
        "/api/admin/notifications",
        headers=admin_notification_context["admin_headers"],
        params={
            "user_id": str(user.id),
            "report_revision_id": str(notification.report_revision_id),
            "notification_type": NotificationType.FINAL_RESULT_READY.value,
            "channel": NotificationChannel.EMAIL.value,
            "status": NotificationStatus.PENDING.value,
            "skip": 0,
            "limit": 100,
        },
    )

    assert response.status_code == 200
    data = response.json()
    matching = [item for item in data if item["id"] == str(notification.id)]
    assert len(matching) == 1
    item = matching[0]
    assert item["user_id"] == str(user.id)
    assert item["report_revision_id"] == str(notification.report_revision_id)
    assert item["notification_type"] == NotificationType.FINAL_RESULT_READY.value
    assert item["channel"] == NotificationChannel.EMAIL.value
    assert item["status"] == NotificationStatus.PENDING.value
    assert "recipient" not in item
    assert user.email not in str(item)
    assert "final sensitive result" not in str(item)
    assert "internal ai result" not in str(item)


def test_admin_notification_list_pagination_is_limited(
    admin_notification_context,
) -> None:
    user = admin_notification_context["user"]

    response = client.get(
        "/api/admin/notifications",
        headers=admin_notification_context["admin_headers"],
        params={"user_id": str(user.id), "limit": 1},
    )

    assert response.status_code == 200
    assert len(response.json()) <= 1


def test_admin_can_get_notification_detail_without_recipient(
    admin_notification_context,
) -> None:
    notification = admin_notification_context["notification"]
    user = admin_notification_context["user"]

    response = client.get(
        f"/api/admin/notifications/{notification.id}",
        headers=admin_notification_context["admin_headers"],
    )

    assert response.status_code == 200
    data = response.json()
    assert data["id"] == str(notification.id)
    assert data["user_id"] == str(user.id)
    assert data["status"] == NotificationStatus.PENDING.value
    assert data["subject"] == "Your care report is ready"
    assert data["message_template"] == "final_result_ready_v1"
    assert "recipient" not in data
    assert user.email not in str(data)
    assert "final sensitive result" not in str(data)
    assert "internal ai result" not in str(data)


def test_normal_user_cannot_send_notification(admin_notification_context) -> None:
    notification = admin_notification_context["notification"]

    response = client.post(
        f"/api/admin/notifications/{notification.id}/send",
        headers=admin_notification_context["user_headers"],
    )

    assert response.status_code == 403


def test_normal_user_cannot_read_notifications(admin_notification_context) -> None:
    notification = admin_notification_context["notification"]

    list_response = client.get(
        "/api/admin/notifications",
        headers=admin_notification_context["user_headers"],
    )
    detail_response = client.get(
        f"/api/admin/notifications/{notification.id}",
        headers=admin_notification_context["user_headers"],
    )

    assert list_response.status_code == 403
    assert detail_response.status_code == 403


def test_get_missing_notification_returns_404(admin_notification_context) -> None:
    response = client.get(
        f"/api/admin/notifications/{uuid.uuid4()}",
        headers=admin_notification_context["admin_headers"],
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Notification not found."


@pytest.mark.parametrize(
    ("filter_name", "filter_value", "expected_detail"),
    [
        ("notification_type", "UNKNOWN", "Invalid notification_type filter."),
        ("channel", "UNKNOWN", "Invalid channel filter."),
        ("status", "UNKNOWN", "Invalid status filter."),
    ],
)
def test_notification_list_rejects_invalid_filters(
    admin_notification_context,
    filter_name: str,
    filter_value: str,
    expected_detail: str,
) -> None:
    response = client.get(
        "/api/admin/notifications",
        headers=admin_notification_context["admin_headers"],
        params={filter_name: filter_value},
    )

    assert response.status_code == 400
    assert response.json()["detail"] == expected_detail


def test_send_missing_notification_returns_404(admin_notification_context) -> None:
    response = client.post(
        f"/api/admin/notifications/{uuid.uuid4()}/send",
        headers=admin_notification_context["admin_headers"],
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Notification not found."


def test_send_non_pending_notification_returns_409(
    admin_notification_context,
) -> None:
    db = admin_notification_context["db"]
    notification = admin_notification_context["notification"]
    notification.status = NotificationStatus.SENT.value
    db.commit()

    response = client.post(
        f"/api/admin/notifications/{notification.id}/send",
        headers=admin_notification_context["admin_headers"],
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Only PENDING notifications can be sent."


def test_send_notification_missing_recipient_marks_failed(
    admin_notification_context,
) -> None:
    db = admin_notification_context["db"]
    notification = admin_notification_context["notification"]
    notification.recipient = None
    db.commit()

    response = client.post(
        f"/api/admin/notifications/{notification.id}/send",
        headers=admin_notification_context["admin_headers"],
    )

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == NotificationStatus.FAILED.value
    assert data["provider"] == "placeholder"
    assert data["error_message"] == "Notification recipient is missing."
    assert data["sent_at"] is None
    assert "recipient" not in data

    failure_log = (
        db.query(AuditLog)
        .filter(
            AuditLog.action
            == AuditLogAction.NOTIFICATION_DELIVERY_FAILED.value,
            AuditLog.target_id == notification.id,
        )
        .one()
    )
    assert failure_log.event_metadata == {
        "endpoint": "send_notification",
        "success": False,
        "notification_id": str(notification.id),
        "safe_failure_category": "delivery_failed",
        "status_after": NotificationStatus.FAILED.value,
    }
    assert admin_notification_context["user"].email not in str(
        failure_log.event_metadata
    )


def test_send_notification_provider_failure_returns_safe_response(
    admin_notification_context,
    monkeypatch,
) -> None:
    from app.api.endpoints import admin_notifications

    db = admin_notification_context["db"]
    notification = admin_notification_context["notification"]

    monkeypatch.setattr(
        admin_notifications,
        "get_configured_email_provider",
        lambda: FailingEndpointEmailProvider(),
    )

    response = client.post(
        f"/api/admin/notifications/{notification.id}/send",
        headers=admin_notification_context["admin_headers"],
    )

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == NotificationStatus.FAILED.value
    assert data["provider"] == "failing"
    assert data["error_message"] == "Email provider request failed."
    assert data["sent_at"] is None
    assert "secret" not in str(data)
    assert "sk-test" not in str(data)

    db.refresh(notification)
    assert notification.status == NotificationStatus.FAILED.value


def test_admin_can_retry_failed_notification_with_placeholder_provider(
    admin_notification_context,
) -> None:
    db = admin_notification_context["db"]
    notification = admin_notification_context["notification"]
    notification.status = NotificationStatus.FAILED.value
    notification.provider = "failing"
    notification.error_message = "Email provider request failed."
    notification.provider_message_id = "old-message-id"
    notification.sent_at = None
    db.commit()

    response = client.post(
        f"/api/admin/notifications/{notification.id}/retry",
        headers=admin_notification_context["admin_headers"],
    )

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == NotificationStatus.SENT.value
    assert data["provider"] == "placeholder"
    assert data["provider_message_id"] == "placeholder-message-id"
    assert data["error_message"] is None
    assert data["sent_at"] is not None
    assert "recipient" not in data
    assert admin_notification_context["user"].email not in str(data)

    db.refresh(notification)
    assert notification.status == NotificationStatus.SENT.value
    assert notification.provider == "placeholder"

    retry_log = (
        db.query(AuditLog)
        .filter(
            AuditLog.action
            == AuditLogAction.NOTIFICATION_RETRY_SUCCEEDED.value,
            AuditLog.target_id == notification.id,
        )
        .one()
    )
    assert retry_log.event_metadata["success"] is True
    assert "recipient" not in str(retry_log.event_metadata)


def test_normal_user_cannot_retry_notification(admin_notification_context) -> None:
    db = admin_notification_context["db"]
    notification = admin_notification_context["notification"]
    notification.status = NotificationStatus.FAILED.value
    db.commit()

    response = client.post(
        f"/api/admin/notifications/{notification.id}/retry",
        headers=admin_notification_context["user_headers"],
    )

    assert response.status_code == 403


def test_retry_missing_notification_returns_404(admin_notification_context) -> None:
    response = client.post(
        f"/api/admin/notifications/{uuid.uuid4()}/retry",
        headers=admin_notification_context["admin_headers"],
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Notification not found."


@pytest.mark.parametrize(
    "notification_status",
    [
        NotificationStatus.PENDING.value,
        NotificationStatus.SENDING.value,
        NotificationStatus.SENT.value,
        NotificationStatus.SKIPPED.value,
    ],
)
def test_retry_rejects_non_failed_notifications(
    admin_notification_context,
    notification_status: str,
) -> None:
    db = admin_notification_context["db"]
    notification = admin_notification_context["notification"]
    notification.status = notification_status
    db.commit()

    response = client.post(
        f"/api/admin/notifications/{notification.id}/retry",
        headers=admin_notification_context["admin_headers"],
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Only FAILED notifications can be retried."


def test_retry_failed_notification_missing_recipient_remains_failed(
    admin_notification_context,
) -> None:
    db = admin_notification_context["db"]
    notification = admin_notification_context["notification"]
    notification.status = NotificationStatus.FAILED.value
    notification.recipient = None
    notification.error_message = "Previous safe error."
    db.commit()

    response = client.post(
        f"/api/admin/notifications/{notification.id}/retry",
        headers=admin_notification_context["admin_headers"],
    )

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == NotificationStatus.FAILED.value
    assert data["provider"] == "placeholder"
    assert data["error_message"] == "Notification recipient is missing."
    assert data["sent_at"] is None
    assert "recipient" not in data


def test_retry_provider_failure_returns_safe_response(
    admin_notification_context,
    monkeypatch,
) -> None:
    from app.api.endpoints import admin_notifications

    db = admin_notification_context["db"]
    notification = admin_notification_context["notification"]
    notification.status = NotificationStatus.FAILED.value
    notification.error_message = "Previous safe error."
    db.commit()

    monkeypatch.setattr(
        admin_notifications,
        "get_configured_email_provider",
        lambda: FailingEndpointEmailProvider(),
    )

    response = client.post(
        f"/api/admin/notifications/{notification.id}/retry",
        headers=admin_notification_context["admin_headers"],
    )

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == NotificationStatus.FAILED.value
    assert data["provider"] == "failing"
    assert data["error_message"] == "Email provider request failed."
    assert data["sent_at"] is None
    assert "secret" not in str(data)
    assert "sk-test" not in str(data)
