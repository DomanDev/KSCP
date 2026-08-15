import enum
import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String, Text, func, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class ReportRevisionStatus(str, enum.Enum):
    DRAFT = "DRAFT"
    UNDER_REVIEW = "UNDER_REVIEW"
    REVISED = "REVISED"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"


class ReportRevision(Base):
    __tablename__ = "report_revisions"
    __table_args__ = (
        CheckConstraint(
            "review_status IN ('DRAFT', 'UNDER_REVIEW', 'REVISED', 'APPROVED', 'REJECTED')",
            name="ck_report_revisions_review_status_valid",
        ),
        Index("ix_report_revisions_ai_report_id", "ai_report_id"),
        Index("ix_report_revisions_survey_response_id", "survey_response_id"),
        Index("ix_report_revisions_user_id", "user_id"),
        Index("ix_report_revisions_review_status", "review_status"),
        Index("ix_report_revisions_reviewed_by", "reviewed_by"),
        Index("ix_report_revisions_approved_by", "approved_by"),
        Index(
            "uq_report_revisions_one_approved_per_ai_report",
            "ai_report_id",
            unique=True,
            postgresql_where=text("review_status = 'APPROVED'"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True,
    )
    ai_report_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("ai_reports.id", ondelete="CASCADE"),
        nullable=False,
    )
    survey_response_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("survey_responses.id", ondelete="CASCADE"),
        nullable=False,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    revised_result: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    revision_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    review_status: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
        default=ReportRevisionStatus.DRAFT.value,
    )
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    approved_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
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

    ai_report = relationship("AIReport")
    survey_response = relationship("SurveyResponse")
    user = relationship("User", foreign_keys=[user_id])
    reviewer = relationship("User", foreign_keys=[reviewed_by])
    approver = relationship("User", foreign_keys=[approved_by])

    # AIRequest는 ReportRevision을 직접 FK로 참조하지 않지만,
    # 둘 다 같은 ai_report_id를 가리키고 AIRequest.ai_report_id는 unique하므로
    # ai_report_id를 기준으로 1:1 관계를 명시적으로 연결한다. (읽기 전용)
    ai_request = relationship(
        "AIRequest",
        primaryjoin="foreign(AIRequest.ai_report_id) == ReportRevision.ai_report_id",
        uselist=False,
        viewonly=True,
    )