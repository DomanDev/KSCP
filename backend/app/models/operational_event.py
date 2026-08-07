import enum
import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class OperationalEventType(str, enum.Enum):
    AI_GENERATION_FAILED = "AI_GENERATION_FAILED"
    NOTIFICATION_DELIVERY_FAILED = "NOTIFICATION_DELIVERY_FAILED"
    CARE_RECORD_RISK_DETECTED = "CARE_RECORD_RISK_DETECTED"


class OperationalEventCategory(str, enum.Enum):
    AI = "AI"
    NOTIFICATION = "NOTIFICATION"
    CARE = "CARE"


class OperationalEventSeverity(str, enum.Enum):
    INFO = "INFO"
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class OperationalEventStatus(str, enum.Enum):
    OPEN = "OPEN"
    ACKNOWLEDGED = "ACKNOWLEDGED"
    RESOLVED = "RESOLVED"


class OperationalEventTargetType(str, enum.Enum):
    SURVEY_RESPONSE = "SURVEY_RESPONSE"
    AI_REPORT = "AI_REPORT"
    NOTIFICATION = "NOTIFICATION"
    CARE_RECORD = "CARE_RECORD"


class OperationalEventOccurrenceType(str, enum.Enum):
    EVENT_OCCURRED = "EVENT_OCCURRED"
    EVENT_ACKNOWLEDGED = "EVENT_ACKNOWLEDGED"
    EVENT_RESOLVED = "EVENT_RESOLVED"
    RETRY_SUCCEEDED = "RETRY_SUCCEEDED"


class OperationalEvent(Base):
    __tablename__ = "operational_events"
    __table_args__ = (
        CheckConstraint(
            "event_type IN ('AI_GENERATION_FAILED', "
            "'NOTIFICATION_DELIVERY_FAILED', 'CARE_RECORD_RISK_DETECTED')",
            name="ck_operational_events_event_type_valid",
        ),
        CheckConstraint(
            "category IN ('AI', 'NOTIFICATION', 'CARE')",
            name="ck_operational_events_category_valid",
        ),
        CheckConstraint(
            "severity IN ('INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL')",
            name="ck_operational_events_severity_valid",
        ),
        CheckConstraint(
            "status IN ('OPEN', 'ACKNOWLEDGED', 'RESOLVED')",
            name="ck_operational_events_status_valid",
        ),
        CheckConstraint(
            "target_type IN ('SURVEY_RESPONSE', 'AI_REPORT', "
            "'NOTIFICATION', 'CARE_RECORD')",
            name="ck_operational_events_target_type_valid",
        ),
        CheckConstraint(
            "occurrence_count >= 1",
            name="ck_operational_events_occurrence_count_positive",
        ),
        Index(
            "uq_operational_events_active_dedupe_key",
            "dedupe_key",
            unique=True,
            postgresql_where=text("status IN ('OPEN', 'ACKNOWLEDGED')"),
        ),
        Index(
            "ix_operational_events_status_severity_last_occurred",
            "status",
            "severity",
            "last_occurred_at",
        ),
        Index(
            "ix_operational_events_category_status",
            "category",
            "status",
        ),
        Index(
            "ix_operational_events_target",
            "target_type",
            "target_id",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    event_type: Mapped[str] = mapped_column(String(80), nullable=False)
    category: Mapped[str] = mapped_column(String(30), nullable=False)
    severity: Mapped[str] = mapped_column(String(20), nullable=False)
    status: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
        default=OperationalEventStatus.OPEN.value,
        server_default=OperationalEventStatus.OPEN.value,
    )
    target_type: Mapped[str] = mapped_column(String(50), nullable=False)
    target_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    target_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    dedupe_key: Mapped[str] = mapped_column(String(255), nullable=False)
    occurrence_count: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=1,
        server_default="1",
    )
    first_occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    last_occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    acknowledged_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    acknowledged_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    resolved_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    resolved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    occurrences = relationship(
        "OperationalEventOccurrence",
        back_populates="operational_event",
        cascade="all, delete-orphan",
        order_by="OperationalEventOccurrence.occurred_at",
    )


class OperationalEventOccurrence(Base):
    __tablename__ = "operational_event_occurrences"
    __table_args__ = (
        CheckConstraint(
            "occurrence_type IN ('EVENT_OCCURRED', 'EVENT_ACKNOWLEDGED', "
            "'EVENT_RESOLVED', 'RETRY_SUCCEEDED')",
            name="ck_operational_event_occurrences_type_valid",
        ),
        CheckConstraint(
            "actor_role IS NULL OR actor_role IN ('USER', 'ADMIN', 'SYSTEM')",
            name="ck_operational_event_occurrences_actor_role_valid",
        ),
        CheckConstraint(
            "status_before IS NULL OR "
            "status_before IN ('OPEN', 'ACKNOWLEDGED', 'RESOLVED')",
            name="ck_operational_event_occurrences_status_before_valid",
        ),
        CheckConstraint(
            "status_after IS NULL OR "
            "status_after IN ('OPEN', 'ACKNOWLEDGED', 'RESOLVED')",
            name="ck_operational_event_occurrences_status_after_valid",
        ),
        Index(
            "ix_operational_event_occurrences_event_occurred",
            "operational_event_id",
            "occurred_at",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    operational_event_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("operational_events.id", ondelete="CASCADE"),
        nullable=False,
    )
    occurrence_type: Mapped[str] = mapped_column(String(40), nullable=False)
    actor_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    actor_role: Mapped[str | None] = mapped_column(String(30), nullable=True)
    request_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    safe_failure_category: Mapped[str | None] = mapped_column(
        String(80),
        nullable=True,
    )
    status_before: Mapped[str | None] = mapped_column(String(30), nullable=True)
    status_after: Mapped[str | None] = mapped_column(String(30), nullable=True)
    safe_metadata: Mapped[dict[str, Any] | None] = mapped_column(
        JSONB,
        nullable=True,
    )
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    operational_event = relationship(
        "OperationalEvent",
        back_populates="occurrences",
    )
