from __future__ import annotations

import logging
import re
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.notification import (
    Notification,
    NotificationChannel,
    NotificationStatus,
    NotificationType,
)
from app.models.report_revision import ReportRevision
from app.models.user import User
from app.services.email_provider import EmailProvider
from app.services.operational_event_service import OperationalEventService

logger = logging.getLogger(__name__)


class NotificationService:
    FINAL_RESULT_READY_SUBJECT = "Your care report is ready"
    FINAL_RESULT_READY_TEMPLATE = "final_result_ready_v1"
    # notification은 결과 전달이 아니라 로그인 안내만 해야 하므로 report 내용을 넣지 않는다.
    FINAL_RESULT_READY_BODY = (
        "Your care report is ready. Please log in to your account to view it."
    )

    @staticmethod
    def get_final_result_ready_notification(
        db: Session,
        report_revision: ReportRevision,
    ) -> Notification | None:
        return (
            db.query(Notification)
            .filter(
                Notification.report_revision_id == report_revision.id,
                Notification.notification_type == NotificationType.FINAL_RESULT_READY.value,
                Notification.channel == NotificationChannel.EMAIL.value,
            )
            .first()
        )

    @staticmethod
    def create_final_result_ready_notification(
        db: Session,
        report_revision: ReportRevision,
    ) -> Notification:
        existing_notification = NotificationService.get_final_result_ready_notification(
            db,
            report_revision,
        )
        if existing_notification is not None:
            return existing_notification

        user = db.query(User).filter(User.id == report_revision.user_id).first()
        notification = Notification(
            user_id=report_revision.user_id,
            report_revision_id=report_revision.id,
            notification_type=NotificationType.FINAL_RESULT_READY.value,
            channel=NotificationChannel.EMAIL.value,
            status=NotificationStatus.PENDING.value,
            recipient=user.email if user is not None else None,
            subject=NotificationService.FINAL_RESULT_READY_SUBJECT,
            message_template=NotificationService.FINAL_RESULT_READY_TEMPLATE,
            provider=None,
            provider_message_id=None,
            error_message=None,
            sent_at=None,
        )
        db.add(notification)
        return notification

    @staticmethod
    def create_final_result_ready_notification_safely(
        db: Session,
        report_revision: ReportRevision,
    ) -> Notification | None:
        try:
            notification = NotificationService.create_final_result_ready_notification(
                db,
                report_revision,
            )
            db.commit()
            db.refresh(notification)
            return notification
        except Exception:
            db.rollback()
            # notification 생성 실패는 approved final result 접근 가능 상태를 되돌리지 않는다.
            logger.warning("Notification creation failed.", exc_info=False)
            return None

    @staticmethod
    def get_notification_by_id(
        db: Session,
        notification_id: UUID,
    ) -> Notification | None:
        return db.query(Notification).filter(Notification.id == notification_id).first()

    @staticmethod
    def list_notifications(
        db: Session,
        *,
        skip: int = 0,
        limit: int = 50,
        user_id: UUID | None = None,
        report_revision_id: UUID | None = None,
        notification_type: NotificationType | None = None,
        channel: NotificationChannel | None = None,
        status: NotificationStatus | None = None,
        created_from: datetime | None = None,
        created_to: datetime | None = None,
    ) -> list[Notification]:
        query = db.query(Notification)

        if user_id is not None:
            query = query.filter(Notification.user_id == user_id)
        if report_revision_id is not None:
            query = query.filter(Notification.report_revision_id == report_revision_id)
        if notification_type is not None:
            query = query.filter(Notification.notification_type == notification_type.value)
        if channel is not None:
            query = query.filter(Notification.channel == channel.value)
        if status is not None:
            query = query.filter(Notification.status == status.value)
        if created_from is not None:
            query = query.filter(Notification.created_at >= created_from)
        if created_to is not None:
            query = query.filter(Notification.created_at <= created_to)

        return (
            query.order_by(Notification.created_at.desc(), Notification.id.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    @staticmethod
    def build_email_body(notification: Notification) -> str:
        if notification.message_template == NotificationService.FINAL_RESULT_READY_TEMPLATE:
            return NotificationService.FINAL_RESULT_READY_BODY
        raise ValueError("Unsupported notification message template.")

    @staticmethod
    def send_notification(
        db: Session,
        notification_id: UUID,
        provider: EmailProvider,
        *,
        is_retry: bool = False,
    ) -> Notification:
        notification = NotificationService.get_notification_by_id(db, notification_id)
        if notification is None:
            raise ValueError("Notification not found.")
        if notification.status != NotificationStatus.PENDING.value:
            raise ValueError("Only PENDING notifications can be sent.")
        if notification.channel != NotificationChannel.EMAIL.value:
            raise ValueError("Only EMAIL notifications can be sent.")
        if not notification.recipient:
            notification.status = NotificationStatus.FAILED.value
            notification.provider = provider.provider_name
            notification.error_message = "Notification recipient is missing."
            notification.sent_at = None
            db.commit()
            db.refresh(notification)
            OperationalEventService.track_notification_delivery_outcome_safely(
                db,
                notification_id=notification.id,
                target_user_id=notification.user_id,
                delivered=False,
                provider_name=provider.provider_name,
                missing_recipient=True,
            )
            return notification

        subject = notification.subject or NotificationService.FINAL_RESULT_READY_SUBJECT
        body = NotificationService.build_email_body(notification)

        # provider 호출 전에 SENDING을 commit해 실패 후에도 stuck state를 복구할 수 있게 한다.
        notification.status = NotificationStatus.SENDING.value
        notification.provider = provider.provider_name
        notification.error_message = None
        db.commit()
        db.refresh(notification)

        try:
            response = provider.send_email(
                to=notification.recipient,
                subject=subject,
                body=body,
            )
        except Exception as exc:
            notification.status = NotificationStatus.FAILED.value
            notification.error_message = NotificationService.safe_provider_error(exc)
            notification.sent_at = None
            db.commit()
            db.refresh(notification)
            OperationalEventService.track_notification_delivery_outcome_safely(
                db,
                notification_id=notification.id,
                target_user_id=notification.user_id,
                delivered=False,
                provider_name=provider.provider_name,
            )
            return notification

        notification.status = NotificationStatus.SENT.value
        notification.provider = provider.provider_name
        notification.provider_message_id = response.provider_message_id
        notification.error_message = None
        notification.sent_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(notification)
        OperationalEventService.track_notification_delivery_outcome_safely(
            db,
            notification_id=notification.id,
            target_user_id=notification.user_id,
            delivered=True,
            provider_name=provider.provider_name,
            retry_succeeded=is_retry,
        )
        return notification

    @staticmethod
    def retry_notification(
        db: Session,
        notification_id: UUID,
        provider: EmailProvider,
    ) -> Notification:
        notification = NotificationService.get_notification_by_id(db, notification_id)
        if notification is None:
            raise ValueError("Notification not found.")
        if notification.status != NotificationStatus.FAILED.value:
            raise ValueError("Only FAILED notifications can be retried.")

        notification.status = NotificationStatus.PENDING.value
        notification.error_message = None
        notification.provider_message_id = None
        notification.sent_at = None
        db.commit()
        db.refresh(notification)

        return NotificationService.send_notification(
            db,
            notification_id,
            provider,
            is_retry=True,
        )

    @staticmethod
    def safe_provider_error(exc: Exception) -> str:
        # provider 예외 원문 대신 안전한 범주형 오류만 저장한다.
        message = " ".join(str(exc or "").split())
        redacted = re.sub(r"sk-[A-Za-z0-9_-]+", "[redacted-api-key]", message)
        lowered = redacted.lower()

        if "timeout" in lowered:
            return "Email provider request timed out."
        if "connection" in lowered:
            return "Email provider connection failed."
        if "authentication" in lowered or "permission" in lowered:
            return "Email provider authentication failed."
        return "Email provider request failed."
