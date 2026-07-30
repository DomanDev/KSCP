from datetime import (
    datetime,
    timezone,
)
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.in_app_notification import (
    InAppNotification,
    InAppNotificationCategory,
    InAppNotificationPriority,
    InAppNotificationType,
)
from app.models.user import (
    User,
    UserRole,
)


class InAppNotificationService:
    @staticmethod
    def create_notification(
        db: Session,
        *,
        recipient_user_id: UUID,
        actor_user_id: UUID | None,
        notification_type:
            InAppNotificationType,
        category:
            InAppNotificationCategory,
        priority:
            InAppNotificationPriority,
        title: str,
        description: str,
        action_url: str,
        dedupe_key: str,
        payload:
            dict[str, Any] | None = None,
    ) -> InAppNotification:
        existing = (
            db.query(
                InAppNotification
            )
            .filter(
                InAppNotification
                .dedupe_key
                == dedupe_key
            )
            .first()
        )

        if existing is not None:
            return existing

        notification = (
            InAppNotification(
                recipient_user_id=(
                    recipient_user_id
                ),
                actor_user_id=(
                    actor_user_id
                ),
                notification_type=(
                    notification_type
                    .value
                ),
                category=(
                    category.value
                ),
                priority=(
                    priority.value
                ),
                title=title.strip(),
                description=(
                    description.strip()
                ),
                action_url=(
                    action_url.strip()
                ),
                dedupe_key=(
                    dedupe_key.strip()
                ),
                payload=dict(
                    payload or {}
                ),
                is_read=False,
                read_at=None,
            )
        )

        db.add(notification)
        db.flush()

        return notification

    @staticmethod
    def create_for_active_admins(
        db: Session,
        *,
        actor_user_id:
            UUID | None,
        notification_type:
            InAppNotificationType,
        category:
            InAppNotificationCategory,
        priority:
            InAppNotificationPriority,
        title: str,
        description: str,
        action_url: str,
        dedupe_prefix: str,
        payload:
            dict[str, Any] | None = None,
    ) -> list[
        InAppNotification
    ]:
        admins = (
            db.query(User)
            .filter(
                User.role
                == UserRole.ADMIN.value,
                User.is_active.is_(
                    True
                ),
            )
            .all()
        )

        notifications: list[
            InAppNotification
        ] = []

        for admin in admins:
            notification = (
                InAppNotificationService
                .create_notification(
                    db,
                    recipient_user_id=(
                        admin.id
                    ),
                    actor_user_id=(
                        actor_user_id
                    ),
                    notification_type=(
                        notification_type
                    ),
                    category=category,
                    priority=priority,
                    title=title,
                    description=(
                        description
                    ),
                    action_url=(
                        action_url
                    ),
                    dedupe_key=(
                        f"{dedupe_prefix}:"
                        f"{admin.id}"
                    ),
                    payload=payload,
                )
            )

            notifications.append(
                notification
            )

        return notifications

    @staticmethod
    def list_for_user(
        db: Session,
        *,
        user_id: UUID,
        skip: int,
        limit: int,
        category:
            InAppNotificationCategory
            | None,
        unread_only: bool,
    ) -> tuple[
        list[InAppNotification],
        int,
        int,
    ]:
        base_query = (
            db.query(
                InAppNotification
            )
            .filter(
                InAppNotification
                .recipient_user_id
                == user_id
            )
        )

        unread_count = (
            base_query.filter(
                InAppNotification
                .is_read.is_(False)
            )
            .count()
        )

        filtered_query = base_query

        if category is not None:
            filtered_query = (
                filtered_query.filter(
                    InAppNotification
                    .category
                    == category.value
                )
            )

        if unread_only:
            filtered_query = (
                filtered_query.filter(
                    InAppNotification
                    .is_read.is_(False)
                )
            )

        total = filtered_query.count()

        items = (
            filtered_query
            .order_by(
                InAppNotification
                .created_at.desc(),
                InAppNotification
                .id.desc(),
            )
            .offset(skip)
            .limit(limit)
            .all()
        )

        return (
            items,
            total,
            unread_count,
        )

    @staticmethod
    def get_for_user(
        db: Session,
        *,
        notification_id: UUID,
        user_id: UUID,
    ) -> InAppNotification | None:
        return (
            db.query(
                InAppNotification
            )
            .filter(
                InAppNotification.id
                == notification_id,
                InAppNotification
                .recipient_user_id
                == user_id,
            )
            .first()
        )

    @staticmethod
    def mark_read(
        db: Session,
        *,
        notification:
            InAppNotification,
    ) -> InAppNotification:
        if not notification.is_read:
            notification.is_read = True
            notification.read_at = (
                datetime.now(
                    timezone.utc
                )
            )

        return notification

    @staticmethod
    def mark_all_read(
        db: Session,
        *,
        user_id: UUID,
    ) -> int:
        now = datetime.now(
            timezone.utc
        )

        return (
            db.query(
                InAppNotification
            )
            .filter(
                InAppNotification
                .recipient_user_id
                == user_id,
                InAppNotification
                .is_read.is_(False),
            )
            .update(
                {
                    InAppNotification
                    .is_read: True,
                    InAppNotification
                    .read_at: now,
                },
                synchronize_session=False,
            )
        )