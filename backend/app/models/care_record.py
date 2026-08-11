import uuid
from datetime import date, datetime
from typing import Any

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class CareRecord(Base):
    __tablename__ = "care_records"

    __table_args__ = (
        UniqueConstraint(
            "assignment_id",
            "care_date",
            name="uq_care_records_assignment_date",
        ),
        CheckConstraint(
            "risk_level IN ('NORMAL', 'HIGH')",
            name="ck_care_records_risk_level_valid",
        ),
        CheckConstraint(
            "risk_category IS NULL OR risk_category IN ("
            "'FALL', 'MEDICATION', 'VITAL_CHANGE', 'BEHAVIOR', 'OTHER'"
            ")",
            name="ck_care_records_risk_category_valid",
        ),
        CheckConstraint(
            "work_minutes >= 0",
            name="ck_care_records_work_minutes_nonnegative",
        ),
        CheckConstraint(
            "night_minutes >= 0",
            name="ck_care_records_night_minutes_nonnegative",
        ),
        CheckConstraint(
            "holiday_minutes >= 0",
            name="ck_care_records_holiday_minutes_nonnegative",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    assignment_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey(
            "caregiver_assignments.id",
            ondelete="CASCADE",
        ),
        nullable=False,
        index=True,
    )

    patient_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey(
            "patients.id",
            ondelete="CASCADE",
        ),
        nullable=False,
        index=True,
    )

    caregiver_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey(
            "caregivers.id",
            ondelete="RESTRICT",
        ),
        nullable=False,
        index=True,
    )

    care_date: Mapped[date] = mapped_column(
        Date,
        nullable=False,
        index=True,
    )

    work_minutes: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default="0",
    )

    night_minutes: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default="0",
    )

    holiday_minutes: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default="0",
    )

    checklist: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
    )

    schedule_checklist: Mapped[
        dict[str, Any]
    ] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
    )

    observation: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
    )

    meals: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
    )

    bowel_sleep: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
    )

    handover: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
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
    risk_level: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="NORMAL",
        server_default="NORMAL",
    )
    risk_category: Mapped[str | None] = mapped_column(
        String(30),
        nullable=True,
    )
