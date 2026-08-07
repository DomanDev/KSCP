from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.notification import (
    NotificationChannel,
    NotificationStatus,
    NotificationType,
)
from app.models.user import User
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.schemas.notification import AdminNotificationRead
from app.services.email_provider_factory import get_configured_email_provider
from app.services.notification_service import NotificationService
from app.services.audit_service import AuditService

router = APIRouter()


def _parse_notification_type(value: str | None) -> NotificationType | None:
    if value is None:
        return None
    try:
        return NotificationType(value)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid notification_type filter.",
        )


def _parse_channel(value: str | None) -> NotificationChannel | None:
    if value is None:
        return None
    try:
        return NotificationChannel(value)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid channel filter.",
        )


def _parse_status(value: str | None) -> NotificationStatus | None:
    if value is None:
        return None
    try:
        return NotificationStatus(value)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid status filter.",
        )


@router.get("", response_model=list[AdminNotificationRead])
def list_notifications(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    user_id: UUID | None = None,
    report_revision_id: UUID | None = None,
    notification_type: str | None = None,
    channel: str | None = None,
    status: str | None = None,
    created_from: datetime | None = None,
    created_to: datetime | None = None,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> list[AdminNotificationRead]:
    notifications = NotificationService.list_notifications(
        db,
        skip=skip,
        limit=limit,
        user_id=user_id,
        report_revision_id=report_revision_id,
        notification_type=_parse_notification_type(notification_type),
        channel=_parse_channel(channel),
        status=_parse_status(status),
        created_from=created_from,
        created_to=created_to,
    )
    return [
        AdminNotificationRead.model_validate(notification)
        for notification in notifications
    ]


@router.get("/{notification_id}", response_model=AdminNotificationRead)
def get_notification_detail(
    notification_id: UUID,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> AdminNotificationRead:
    notification = NotificationService.get_notification_by_id(db, notification_id)
    if notification is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )
    return AdminNotificationRead.model_validate(notification)


@router.post("/{notification_id}/send", response_model=AdminNotificationRead)
def send_notification(
    notification_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> AdminNotificationRead:
    if NotificationService.get_notification_by_id(db, notification_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )

    provider = get_configured_email_provider()
    try:
        notification = NotificationService.send_notification(
            db,
            notification_id,
            provider,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )

    if notification.status == NotificationStatus.FAILED.value:
        AuditService.create_audit_log(
            db,
            actor_user_id=current_admin.id,
            actor_role=AuditActorRole.ADMIN,
            action=AuditLogAction.NOTIFICATION_DELIVERY_FAILED,
            target_type=AuditTargetType.NOTIFICATION,
            target_id=notification.id,
            target_user_id=notification.user_id,
            metadata={
                "endpoint": "send_notification",
                "success": False,
                "notification_id": notification.id,
                "safe_failure_category": "delivery_failed",
                "status_after": notification.status,
            },
            request=request,
        )

    return AdminNotificationRead.model_validate(notification)


@router.post("/{notification_id}/retry", response_model=AdminNotificationRead)
def retry_notification(
    notification_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> AdminNotificationRead:
    if NotificationService.get_notification_by_id(db, notification_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )

    provider = get_configured_email_provider()
    try:
        notification = NotificationService.retry_notification(
            db,
            notification_id,
            provider,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )

    action = (
        AuditLogAction.NOTIFICATION_RETRY_SUCCEEDED
        if notification.status == NotificationStatus.SENT.value
        else AuditLogAction.NOTIFICATION_DELIVERY_FAILED
    )
    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=action,
        target_type=AuditTargetType.NOTIFICATION,
        target_id=notification.id,
        target_user_id=notification.user_id,
        metadata={
            "endpoint": "retry_notification",
            "success": notification.status == NotificationStatus.SENT.value,
            "notification_id": notification.id,
            "safe_failure_category": (
                "delivery_failed"
                if notification.status == NotificationStatus.FAILED.value
                else None
            ),
            "status_after": notification.status,
        },
        request=request,
    )

    return AdminNotificationRead.model_validate(notification)
