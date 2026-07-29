import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    UniqueConstraint,
    func,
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


class PatientRegistrationDraft(Base):
    __tablename__ = (
        "patient_registration_drafts"
    )

    __table_args__ = (
        UniqueConstraint(
            "guardian_id",
            name=(
                "uq_patient_registration_"
                "drafts_guardian_id"
            ),
        ),
        CheckConstraint(
            (
                "current_step >= 0 "
                "AND current_step <= 7"
            ),
            name=(
                "ck_patient_registration_"
                "drafts_current_step"
            ),
        ),
    )

    id: Mapped[uuid.UUID] = (
        mapped_column(
            UUID(as_uuid=True),
            primary_key=True,
            default=uuid.uuid4,
        )
    )

    guardian_id: Mapped[uuid.UUID] = (
        mapped_column(
            UUID(as_uuid=True),
            ForeignKey(
                "users.id",
                ondelete="CASCADE",
            ),
            nullable=False,
        )
    )

    survey_id: Mapped[
        uuid.UUID | None
    ] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey(
            "surveys.id",
            ondelete="SET NULL",
        ),
        nullable=True,
        index=True,
    )

    form_data: Mapped[
        dict[str, Any]
    ] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
    )

    current_step: Mapped[int] = (
        mapped_column(
            Integer,
            nullable=False,
            default=0,
        )
    )

    created_at: Mapped[datetime] = (
        mapped_column(
            DateTime(timezone=True),
            nullable=False,
            server_default=func.now(),
        )
    )

    updated_at: Mapped[datetime] = (
        mapped_column(
            DateTime(timezone=True),
            nullable=False,
            server_default=func.now(),
            onupdate=func.now(),
        )
    )