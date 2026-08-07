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
)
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
    ADMIN_CREATED_USER = "ADMIN_CREATED_USER"
    ADMIN_UPDATED_USER = "ADMIN_UPDATED_USER"
    USER_ROLE_CHANGED = "USER_ROLE_CHANGED"
    USER_ACCOUNT_ENABLED = "USER_ACCOUNT_ENABLED"
    ADMIN_RESET_USER_PASSWORD = "ADMIN_RESET_USER_PASSWORD"
    USER_CHANGED_PASSWORD = "USER_CHANGED_PASSWORD"
    PATIENT_DELETED = "PATIENT_DELETED"
    ADMIN_VIEWED_PATIENT_DETAIL = "ADMIN_VIEWED_PATIENT_DETAIL"
    CAREGIVER_VIEWED_APPROVED_SCHEDULE = "CAREGIVER_VIEWED_APPROVED_SCHEDULE"
    CAREGIVER_ASSIGNMENT_REQUESTED = "CAREGIVER_ASSIGNMENT_REQUESTED"
    CAREGIVER_ASSIGNMENT_ACCEPTED = "CAREGIVER_ASSIGNMENT_ACCEPTED"
    CAREGIVER_ASSIGNMENT_STARTED = "CAREGIVER_ASSIGNMENT_STARTED"
    CAREGIVER_ASSIGNMENT_REJECTED = "CAREGIVER_ASSIGNMENT_REJECTED"
    CAREGIVER_ASSIGNMENT_CANCELLED = "CAREGIVER_ASSIGNMENT_CANCELLED"
    ADMIN_ACTIVATED_CAREGIVER_ASSIGNMENT = (
        "ADMIN_ACTIVATED_CAREGIVER_ASSIGNMENT"
    )
    CARE_RECORD_CREATED = "CARE_RECORD_CREATED"
    CARE_RECORD_UPDATED = "CARE_RECORD_UPDATED"
    CARE_CHECKLIST_UPDATED = "CARE_CHECKLIST_UPDATED"
    CARE_RECORD_RISK_DETECTED = "CARE_RECORD_RISK_DETECTED"
    NOTIFICATION_DELIVERY_FAILED = "NOTIFICATION_DELIVERY_FAILED"
    NOTIFICATION_RETRY_SUCCEEDED = "NOTIFICATION_RETRY_SUCCEEDED"
    AUDIT_RISK_ACKNOWLEDGED = "AUDIT_RISK_ACKNOWLEDGED"
    REPEATED_LOGIN_FAILURE_DETECTED = "REPEATED_LOGIN_FAILURE_DETECTED"


class AuditTargetType(str, enum.Enum):
    USER = "USER"
    SURVEY_RESPONSE = "SURVEY_RESPONSE"
    AI_REPORT = "AI_REPORT"
    REPORT_REVISION = "REPORT_REVISION"
    FINAL_RESULT = "FINAL_RESULT"
    SYSTEM = "SYSTEM"
    PATIENT = "PATIENT"
    CAREGIVER_ASSIGNMENT = "CAREGIVER_ASSIGNMENT"
    CARE_RECORD = "CARE_RECORD"
    NOTIFICATION = "NOTIFICATION"
    AUDIT_LOG = "AUDIT_LOG"


class AuditRiskLevel(str, enum.Enum):
    INFO = "INFO"
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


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
            "'ADMIN_DELETED_AI_REQUEST', 'ADMIN_CREATED_USER', "
            "'ADMIN_UPDATED_USER', 'USER_ROLE_CHANGED', "
            "'USER_ACCOUNT_ENABLED', 'ADMIN_RESET_USER_PASSWORD', "
            "'USER_CHANGED_PASSWORD', 'PATIENT_DELETED', "
            "'ADMIN_VIEWED_PATIENT_DETAIL', "
            "'CAREGIVER_VIEWED_APPROVED_SCHEDULE', "
            "'CAREGIVER_ASSIGNMENT_REQUESTED', "
            "'CAREGIVER_ASSIGNMENT_ACCEPTED', "
            "'CAREGIVER_ASSIGNMENT_STARTED', "
            "'CAREGIVER_ASSIGNMENT_REJECTED', "
            "'CAREGIVER_ASSIGNMENT_CANCELLED', "
            "'ADMIN_ACTIVATED_CAREGIVER_ASSIGNMENT', "
            "'CARE_RECORD_CREATED', 'CARE_RECORD_UPDATED', "
            "'CARE_CHECKLIST_UPDATED', 'CARE_RECORD_RISK_DETECTED', "
            "'NOTIFICATION_DELIVERY_FAILED', "
            "'NOTIFICATION_RETRY_SUCCEEDED', "
            "'AUDIT_RISK_ACKNOWLEDGED', "
            "'REPEATED_LOGIN_FAILURE_DETECTED'"
            ")",
            name="ck_audit_logs_action_valid",
        ),
        CheckConstraint(
            "target_type IN ("
            "'USER', 'SURVEY_RESPONSE', 'AI_REPORT', 'REPORT_REVISION', "
            "'FINAL_RESULT', 'SYSTEM', 'PATIENT', "
            "'CAREGIVER_ASSIGNMENT', 'CARE_RECORD', "
            "'NOTIFICATION', 'AUDIT_LOG'"
            ")",
            name="ck_audit_logs_target_type_valid",
        ),
        CheckConstraint(
            "risk_level IN ('INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL')",
            name="ck_audit_logs_risk_level_valid",
        ),
        Index("ix_audit_logs_actor_user_id", "actor_user_id"),
        Index("ix_audit_logs_target_user_id", "target_user_id"),
        Index("ix_audit_logs_action", "action"),
        Index("ix_audit_logs_target_type", "target_type"),
        Index("ix_audit_logs_target_id", "target_id"),
        Index("ix_audit_logs_created_at", "created_at"),
        Index("ix_audit_logs_risk_review", "risk_level", "requires_review"),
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
    risk_level: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default=AuditRiskLevel.INFO.value,
        server_default=AuditRiskLevel.INFO.value,
    )
    requires_review: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=false(),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    actor = relationship("User", foreign_keys=[actor_user_id])
    target_user = relationship("User", foreign_keys=[target_user_id])
    acknowledgement = relationship(
        "AuditLogAcknowledgement",
        back_populates="audit_log",
        uselist=False,
        cascade="all, delete-orphan",
    )


class AuditLogAcknowledgement(Base):
    __tablename__ = "audit_log_acknowledgements"
    __table_args__ = (
        UniqueConstraint(
            "audit_log_id",
            name="uq_audit_log_acknowledgements_audit_log_id",
        ),
        Index(
            "ix_audit_log_acknowledgements_acknowledged_at",
            "acknowledged_at",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    audit_log_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("audit_logs.id", ondelete="CASCADE"),
        nullable=False,
    )
    acknowledged_by_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    acknowledged_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    audit_log = relationship("AuditLog", back_populates="acknowledgement")
    acknowledged_by = relationship("User")
