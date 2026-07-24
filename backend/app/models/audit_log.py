import enum
import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class AuditActorRole(str, enum.Enum):
    USER = "USER"
    ADMIN = "ADMIN"
    SYSTEM = "SYSTEM"


class AuditLogAction(str, enum.Enum):
    USER_REGISTERED = "USER_REGISTERED"
    USER_LOGGED_IN = "USER_LOGGED_IN"
    SURVEY_RESPONSE_SUBMITTED = "SURVEY_RESPONSE_SUBMITTED"
    ADMIN_CREATED_AI_REPORT = "ADMIN_CREATED_AI_REPORT"
    ADMIN_TRIGGERED_AI_GENERATION = "ADMIN_TRIGGERED_AI_GENERATION"
    ADMIN_VIEWED_AI_REPORT = "ADMIN_VIEWED_AI_REPORT"
    ADMIN_CREATED_REPORT_REVISION = "ADMIN_CREATED_REPORT_REVISION"
    ADMIN_UPDATED_REPORT_REVISION = "ADMIN_UPDATED_REPORT_REVISION"
    ADMIN_APPROVED_REPORT_REVISION = "ADMIN_APPROVED_REPORT_REVISION"
    USER_VIEWED_FINAL_RESULT = "USER_VIEWED_FINAL_RESULT"
    USER_LOGIN_FAILED = "USER_LOGIN_FAILED"
    AI_GENERATION_FAILED = "AI_GENERATION_FAILED"
    ADMIN_VIEWED_SURVEY_RESPONSE = "ADMIN_VIEWED_SURVEY_RESPONSE"
    ADMIN_VIEWED_AUDIT_LOG = "ADMIN_VIEWED_AUDIT_LOG"
    USER_ACCOUNT_DISABLED = "USER_ACCOUNT_DISABLED"
    USER_REQUESTED_AI_REPORT = "USER_REQUESTED_AI_REPORT"
    ADMIN_DELETED_AI_REQUEST = "ADMIN_DELETED_AI_REQUEST"


class AuditTargetType(str, enum.Enum):
    USER = "USER"
    SURVEY_RESPONSE = "SURVEY_RESPONSE"
    AI_REPORT = "AI_REPORT"
    REPORT_REVISION = "REPORT_REVISION"
    FINAL_RESULT = "FINAL_RESULT"
    SYSTEM = "SYSTEM"


class AuditLog(Base):
    __tablename__ = "audit_logs"
    __table_args__ = (
        CheckConstraint(
            "actor_role IN ('USER', 'ADMIN', 'SYSTEM')",
            name="ck_audit_logs_actor_role_valid",
        ),
        CheckConstraint(
            "action IN ("
            "'USER_REGISTERED', 'USER_LOGGED_IN', 'SURVEY_RESPONSE_SUBMITTED', "
            "'ADMIN_CREATED_AI_REPORT', 'ADMIN_TRIGGERED_AI_GENERATION', "
            "'ADMIN_VIEWED_AI_REPORT', 'ADMIN_CREATED_REPORT_REVISION', "
            "'ADMIN_UPDATED_REPORT_REVISION', 'ADMIN_APPROVED_REPORT_REVISION', "
            "'USER_VIEWED_FINAL_RESULT', 'USER_LOGIN_FAILED', 'AI_GENERATION_FAILED', "
            "'ADMIN_VIEWED_SURVEY_RESPONSE', 'ADMIN_VIEWED_AUDIT_LOG', "
            "'USER_ACCOUNT_DISABLED', 'USER_REQUESTED_AI_REPORT', "
            "'ADMIN_DELETED_AI_REQUEST'"
            ")",
            name="ck_audit_logs_action_valid",
        ),
        CheckConstraint(
            "target_type IN ("
            "'USER', 'SURVEY_RESPONSE', 'AI_REPORT', 'REPORT_REVISION', "
            "'FINAL_RESULT', 'SYSTEM'"
            ")",
            name="ck_audit_logs_target_type_valid",
        ),
        Index("ix_audit_logs_actor_user_id", "actor_user_id"),
        Index("ix_audit_logs_target_user_id", "target_user_id"),
        Index("ix_audit_logs_action", "action"),
        Index("ix_audit_logs_target_type", "target_type"),
        Index("ix_audit_logs_target_id", "target_id"),
        Index("ix_audit_logs_created_at", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    actor_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    actor_role: Mapped[str] = mapped_column(String(30), nullable=False)
    action: Mapped[str] = mapped_column(String(80), nullable=False)
    target_type: Mapped[str] = mapped_column(String(50), nullable=False)
    target_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    target_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    request_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    ip_address: Mapped[str | None] = mapped_column(String(100), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(Text, nullable=True)
    event_metadata: Mapped[dict[str, Any] | None] = mapped_column(
        "metadata",
        JSONB,
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    actor = relationship("User", foreign_keys=[actor_user_id])
    target_user = relationship("User", foreign_keys=[target_user_id])
