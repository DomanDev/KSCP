import enum
import uuid
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID,JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class AIRequestStatus(str, enum.Enum):
    REQUESTED = "REQUESTED"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    COMPLETED = "COMPLETED"


class AIRequest(Base):
    __tablename__ = "ai_requests"
    __table_args__ = (
        CheckConstraint(
            "status IN ('REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED')",
            name="ck_ai_requests_status_valid",
        ),
        UniqueConstraint(
            "ai_report_id",
            name="uq_ai_requests_ai_report_id",
        ),
        Index(
            "uq_ai_requests_active_survey_response",
            "survey_response_id",
            unique=True,
            postgresql_where=text(
                "status IN ('REQUESTED', 'APPROVED')"
            ),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True,
    )

    schedule_type_ids: Mapped[list[str]] = mapped_column(
        JSON,
        nullable=False,
        default=list,
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    survey_response_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("survey_responses.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    ai_report_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("ai_reports.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    ai_report = relationship("AIReport")

    status: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
        default=AIRequestStatus.REQUESTED.value,
    )

    approved_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    approved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
    )


    user = relationship(
        "User",
        foreign_keys=[user_id],
    )

    survey_response = relationship(
        "SurveyResponse"
    )

    approver = relationship(
        "User",
        foreign_keys=[approved_by],
    )