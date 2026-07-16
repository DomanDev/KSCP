import uuid
from datetime import datetime, timezone

import pytest

from app.db.session import SessionLocal
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.notification import Notification, NotificationStatus
from app.models.patient import Patient
from app.models.report_revision import ReportRevision, ReportRevisionStatus
from app.models.survey import Survey, SurveyResponse, SurveyResponseStatus
from app.models.user import User, UserRole
from app.services.auth_service import AuthService
from app.services.email_provider import EmailProviderResponse
from app.services.notification_service import NotificationService


class CapturingEmailProvider:
    provider_name = "capture"

    def __init__(self) -> None:
        self.sent_payload = None

    def send_email(
        self,
        *,
        to: str,
        subject: str,
        body: str,
    ) -> EmailProviderResponse:
        self.sent_payload = {"to": to, "subject": subject, "body": body}
        return EmailProviderResponse(provider_message_id="capture-message-id")


class FailingEmailProvider:
    provider_name = "failing"

    def send_email(
        self,
        *,
        to: str,
        subject: str,
        body: str,
    ) -> EmailProviderResponse:
        raise RuntimeError("smtp password=secret sk-test raw provider failure")


class UnexpectedCallEmailProvider:
    provider_name = "unexpected"

    def send_email(
        self,
        *,
        to: str,
        subject: str,
        body: str,
    ) -> EmailProviderResponse:
        raise AssertionError("Provider should not be called.")


@pytest.fixture()
def notification_context():
    db = SessionLocal()
    user_email = f"notification-user-{uuid.uuid4()}@example.com"

    user = User(
        email=user_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    survey = Survey(
        title=f"Notification Test Survey {uuid.uuid4()}",
        description="Test survey metadata only.",
        version=1,
        is_active=True,
    )

    try:
        db.add_all([user, survey])
        db.flush()

        patient = Patient(guardian_id=user.id, name="Notification Service Patient", profile={})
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
            original_result={
                "summary": "internal ai result",
                "risk_level": "high",
                "recommendations": ["internal recommendation"],
                "diagnosis": "internal diagnosis",
            },
            generation_status=AIReportGenerationStatus.GENERATED.value,
            generated_at=datetime.now(timezone.utc),
        )
        db.add(ai_report)
        db.flush()

        revision = ReportRevision(
            ai_report_id=ai_report.id,
            survey_response_id=survey_response.id,
            user_id=user.id,
            revised_result={
                "summary": "final sensitive result",
                "recommendations": ["final recommendation"],
                "api_key": "sk-finalresult",
                "token": "final-token",
            },
            review_status=ReportRevisionStatus.APPROVED.value,
        )
        db.add(revision)
        db.flush()

        notification = NotificationService.create_final_result_ready_notification(
            db, revision
        )
        db.commit()
        db.refresh(notification)
        db.refresh(user)

        yield {"db": db, "user": user, "notification": notification}
    finally:
        db.rollback()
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
        db.query(User).filter(User.id == user.id).delete(synchronize_session=False)
        db.commit()
        db.close()


def test_send_pending_notification_marks_sent_with_safe_body(
    notification_context,
) -> None:
    db = notification_context["db"]
    user = notification_context["user"]
    notification = notification_context["notification"]
    provider = CapturingEmailProvider()

    sent_notification = NotificationService.send_notification(
        db, notification.id, provider
    )

    assert sent_notification.status == NotificationStatus.SENT.value
    assert sent_notification.provider == "capture"
    assert sent_notification.provider_message_id == "capture-message-id"
    assert sent_notification.sent_at is not None
    assert sent_notification.error_message is None
    assert provider.sent_payload == {
        "to": user.email,
        "subject": "Your care report is ready",
        "body": "Your care report is ready. Please log in to your account to view it.",
    }
    assert "final sensitive result" not in provider.sent_payload["body"]
    assert "internal ai result" not in provider.sent_payload["body"]
    assert "sensitive free text" not in provider.sent_payload["body"]
    assert "risk" not in provider.sent_payload["body"].lower()
    assert "recommendation" not in provider.sent_payload["body"].lower()
    assert "diagnosis" not in provider.sent_payload["body"].lower()
    assert "token" not in provider.sent_payload["body"].lower()
    assert "api_key" not in provider.sent_payload["body"].lower()
    assert "sk-" not in provider.sent_payload["body"].lower()


def test_send_notification_provider_failure_marks_failed_safely(
    notification_context,
) -> None:
    db = notification_context["db"]
    notification = notification_context["notification"]

    failed_notification = NotificationService.send_notification(
        db, notification.id, FailingEmailProvider()
    )
    fresh_notification = (
        db.query(Notification).filter(Notification.id == notification.id).first()
    )

    assert failed_notification.status == NotificationStatus.FAILED.value
    assert fresh_notification.status == NotificationStatus.FAILED.value
    assert failed_notification.provider == "failing"
    assert failed_notification.sent_at is None
    assert failed_notification.provider_message_id is None
    assert failed_notification.error_message == "Email provider request failed."
    assert "secret" not in failed_notification.error_message
    assert "sk-test" not in failed_notification.error_message


def test_send_notification_rejects_non_pending_notification(
    notification_context,
) -> None:
    db = notification_context["db"]
    notification = notification_context["notification"]
    notification.status = NotificationStatus.SENT.value
    db.commit()

    with pytest.raises(ValueError, match="Only PENDING notifications can be sent."):
        NotificationService.send_notification(
            db, notification.id, CapturingEmailProvider()
        )


@pytest.mark.parametrize(
    "status",
    [
        NotificationStatus.SENDING.value,
        NotificationStatus.SENT.value,
        NotificationStatus.FAILED.value,
        NotificationStatus.SKIPPED.value,
    ],
)
def test_send_notification_blocks_non_pending_statuses(
    notification_context,
    status: str,
) -> None:
    db = notification_context["db"]
    notification = notification_context["notification"]
    notification.status = status
    db.commit()

    with pytest.raises(ValueError, match="Only PENDING notifications can be sent."):
        NotificationService.send_notification(
            db, notification.id, UnexpectedCallEmailProvider()
        )

    db.refresh(notification)
    assert notification.status == status


def test_send_notification_with_disabled_provider_fails_safely(
    notification_context,
) -> None:
    from app.services.email_provider import DisabledEmailProvider

    db = notification_context["db"]
    notification = notification_context["notification"]

    failed_notification = NotificationService.send_notification(
        db, notification.id, DisabledEmailProvider(provider_name="smtp")
    )

    assert failed_notification.status == NotificationStatus.FAILED.value
    assert failed_notification.provider == "smtp"
    assert failed_notification.error_message == "Email provider request failed."
    assert "not implemented" not in failed_notification.error_message.lower()
    assert failed_notification.sent_at is None


def test_send_notification_marks_missing_recipient_failed_without_provider_call(
    notification_context,
) -> None:
    db = notification_context["db"]
    notification = notification_context["notification"]
    notification.recipient = None
    db.commit()

    failed_notification = NotificationService.send_notification(
        db, notification.id, UnexpectedCallEmailProvider()
    )

    assert failed_notification.status == NotificationStatus.FAILED.value
    assert failed_notification.provider == "unexpected"
    assert failed_notification.sent_at is None
    assert failed_notification.error_message == "Notification recipient is missing."


def test_send_notification_missing_id_returns_safe_error() -> None:
    db = SessionLocal()
    try:
        with pytest.raises(ValueError, match="Notification not found."):
            NotificationService.send_notification(
                db, uuid.uuid4(), CapturingEmailProvider()
            )
    finally:
        db.close()
