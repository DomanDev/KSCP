import enum
import uuid
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class CaregiverMatchRequestStatus(str, enum.Enum):
    PENDING = "PENDING"
    ACCEPTED = "ACCEPTED"
    REJECTED = "REJECTED"
    CANCELED = "CANCELED"


class CaregiverMatchRequest(Base):
    __tablename__ = "caregiver_match_requests"
    __table_args__ = (
        CheckConstraint(
            "status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELED')",
            name="ck_caregiver_match_requests_status_valid",
        ),
        CheckConstraint(
            "guardian_id <> caregiver_id",
            name="ck_caregiver_match_requests_different_users",
        ),
        Index(
            "ix_caregiver_match_requests_patient_id",
            "patient_id",
        ),
        Index(
            "ix_caregiver_match_requests_guardian_id",
            "guardian_id",
        ),
        Index(
            "ix_caregiver_match_requests_caregiver_id",
            "caregiver_id",
        ),
        Index(
            "ix_caregiver_match_requests_status",
            "status",
        ),
        Index(
            "uq_caregiver_match_requests_pending_pair",
            "patient_id",
            "caregiver_id",
            unique=True,
            postgresql_where=text("status = 'PENDING'"),
        ),
        Index(
            "uq_caregiver_match_requests_one_accepted_per_patient",
            "patient_id",
            unique=True,
            postgresql_where=text("status = 'ACCEPTED'"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    patient_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("patients.id", ondelete="CASCADE"),
        nullable=False,
    )

    guardian_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )

    caregiver_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )

    status: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
        default=CaregiverMatchRequestStatus.PENDING.value,
    )

    request_message: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    response_message: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    responded_at: Mapped[datetime | None] = mapped_column(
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

    patient = relationship("Patient")

    guardian = relationship(
        "User",
        foreign_keys=[guardian_id],
    )

    caregiver = relationship(
        "User",
        foreign_keys=[caregiver_id],
    )