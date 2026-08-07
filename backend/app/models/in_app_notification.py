import enum
import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    false,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import (
    JSONB,
    UUID,
)
from sqlalchemy.orm import (
    Mapped,
    mapped_column,
)

from app.db.base import Base


class InAppNotificationType(
    str,
    enum.Enum,
):
    ASSIGNMENT_REQUESTED = (
        "ASSIGNMENT_REQUESTED"
    )
    ASSIGNMENT_ACCEPTED = (
        "ASSIGNMENT_ACCEPTED"
    )
    ASSIGNMENT_REJECTED = (
        "ASSIGNMENT_REJECTED"
    )
    ASSIGNMENT_STARTED = (
        "ASSIGNMENT_STARTED"
    )
    ASSIGNMENT_CANCELLED = (
        "ASSIGNMENT_CANCELLED"
    )
    ASSIGNMENT_COMPLETION_REQUESTED = (
        "ASSIGNMENT_COMPLETION_REQUESTED"
    )
    ASSIGNMENT_COMPLETED = (
        "ASSIGNMENT_COMPLETED"
    )
    CARE_RECORD_CREATED = (
        "CARE_RECORD_CREATED"
    )
    AI_REQUESTED = "AI_REQUESTED"
    AI_PLAN_APPROVED = (
        "AI_PLAN_APPROVED"
    )


class InAppNotificationCategory(
    str,
    enum.Enum,
):
    ASSIGNMENT = "ASSIGNMENT"
    AI_PLAN = "AI_PLAN"
    CARE_RECORD = "CARE_RECORD"
    SYSTEM = "SYSTEM"


class InAppNotificationPriority(
    str,
    enum.Enum,
):
    HIGH = "HIGH"
    NORMAL = "NORMAL"
    LOW = "LOW"


class InAppNotification(Base):
    __tablename__ = (
        "in_app_notifications"
    )

    __table_args__ = (
        CheckConstraint(
            (
                "notification_type IN ("
                "'ASSIGNMENT_REQUESTED', "
                "'ASSIGNMENT_ACCEPTED', "
                "'ASSIGNMENT_REJECTED', "
                "'ASSIGNMENT_STARTED', "
                "'ASSIGNMENT_CANCELLED', "
                "'ASSIGNMENT_COMPLETION_REQUESTED', "
                "'ASSIGNMENT_COMPLETED', "
                "'CARE_RECORD_CREATED', "
                "'AI_REQUESTED', "
                "'AI_PLAN_APPROVED'"
                ")"
            ),
            name=(
                "ck_in_app_notifications_"
                "notification_type_valid"
            ),
        ),
        CheckConstraint(
            (
                "category IN ("
                "'ASSIGNMENT', "
                "'AI_PLAN', "
                "'CARE_RECORD', "
                "'SYSTEM'"
                ")"
            ),
            name=(
                "ck_in_app_notifications_"
                "category_valid"
            ),
        ),
        CheckConstraint(
            (
                "priority IN ("
                "'HIGH', "
                "'NORMAL', "
                "'LOW'"
                ")"
            ),
            name=(
                "ck_in_app_notifications_"
                "priority_valid"
            ),
        ),
        UniqueConstraint(
            "dedupe_key",
            name=(
                "uq_in_app_notifications_"
                "dedupe_key"
            ),
        ),
        Index(
            (
                "ix_in_app_notifications_"
                "recipient_created"
            ),
            "recipient_user_id",
            "created_at",
        ),
        Index(
            (
                "ix_in_app_notifications_"
                "recipient_read"
            ),
            "recipient_user_id",
            "is_read",
        ),
    )

    id: Mapped[
        uuid.UUID
    ] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    recipient_user_id: Mapped[
        uuid.UUID
    ] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey(
            "users.id",
            ondelete="CASCADE",
        ),
        nullable=False,
        index=True,
    )

    actor_user_id: Mapped[
        uuid.UUID | None
    ] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey(
            "users.id",
            ondelete="SET NULL",
        ),
        nullable=True,
        index=True,
    )

    notification_type: Mapped[
        str
    ] = mapped_column(
        String(50),
        nullable=False,
        index=True,
    )

    category: Mapped[
        str
    ] = mapped_column(
        String(30),
        nullable=False,
        index=True,
    )

    priority: Mapped[
        str
    ] = mapped_column(
        String(20),
        nullable=False,
        default=(
            InAppNotificationPriority
            .NORMAL.value
        ),
        index=True,
    )

    title: Mapped[
        str
    ] = mapped_column(
        String(255),
        nullable=False,
    )

    description: Mapped[
        str
    ] = mapped_column(
        Text,
        nullable=False,
    )

    action_url: Mapped[
        str
    ] = mapped_column(
        String(500),
        nullable=False,
    )

    dedupe_key: Mapped[
        str
    ] = mapped_column(
        String(255),
        nullable=False,
    )

    payload: Mapped[
        dict[str, Any]
    ] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
        server_default=text(
            "'{}'::jsonb"
        ),
    )

    is_read: Mapped[
        bool
    ] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=false(),
        index=True,
    )

    read_at: Mapped[
        datetime | None
    ] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    created_at: Mapped[
        datetime
    ] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    updated_at: Mapped[
        datetime
    ] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )