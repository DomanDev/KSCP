from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_guardian
from app.models.caregiver import Caregiver
from app.models.caregiver_assignment import CaregiverAssignment
from app.models.care_record import CareRecord
from app.models.patient import Patient
from app.models.user import User
from app.schemas.guardian_billing import (
    GuardianBillingCostPreviewRead,
)


router = APIRouter()


@router.get(
    "/cost-previews",
    response_model=list[GuardianBillingCostPreviewRead],
)
def list_guardian_billing_cost_previews(
    patient_id: UUID | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=200),
    db: Session = Depends(get_db),
    current_guardian: User = Depends(require_guardian),
) -> list[GuardianBillingCostPreviewRead]:
    care_record_count_subquery = (
        db.query(
            CareRecord.assignment_id.label("assignment_id"),
            func.count(CareRecord.id).label("care_record_count"),
        )
        .group_by(CareRecord.assignment_id)
        .subquery()
    )

    query = (
        db.query(
            CaregiverAssignment,
            Patient,
            Caregiver,
            care_record_count_subquery.c.care_record_count,
        )
        .join(
            Patient,
            Patient.id == CaregiverAssignment.patient_id,
        )
        .join(
            Caregiver,
            Caregiver.id == CaregiverAssignment.caregiver_id,
        )
        .outerjoin(
            care_record_count_subquery,
            care_record_count_subquery.c.assignment_id
            == CaregiverAssignment.id,
        )
        .filter(
            CaregiverAssignment.guardian_id == current_guardian.id,
        )
    )

    if patient_id is not None:
        query = query.filter(
            CaregiverAssignment.patient_id == patient_id,
        )

    rows = (
        query.order_by(
            CaregiverAssignment.created_at.desc(),
        )
        .offset(skip)
        .limit(limit)
        .all()
    )

    return [
        GuardianBillingCostPreviewRead(
            id=assignment.id,
            assignment_id=assignment.id,
            patient_id=assignment.patient_id,
            caregiver_id=assignment.caregiver_id,
            patient_name=patient.name,
            caregiver_name=caregiver.name,
            hourly_rate=assignment.hourly_rate,
            start_date=assignment.start_date,
            end_date=assignment.end_date,
            status=assignment.status,
            memo=assignment.memo,
            care_record_count=int(care_record_count or 0),
            recorded_minutes=None,
            needs_manual_hours=True,
            created_at=assignment.created_at,
            updated_at=assignment.updated_at,
        )
        for (
            assignment,
            patient,
            caregiver,
            care_record_count,
        ) in rows
    ]
