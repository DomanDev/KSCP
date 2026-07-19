from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.user import User
from app.schemas.caregiver import (
    AdminCaregiverRead,
    AdminCaregiverUpdate,
    CaregiverAssignmentCreate,
    CaregiverAssignmentRead,
    CaregiverAssignmentUpdate,
)
from app.services.caregiver_service import CaregiverService

router = APIRouter()


@router.get("/caregivers", response_model=list[AdminCaregiverRead])
def list_admin_caregivers(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    search: str | None = Query(default=None, min_length=1, max_length=100),
    status_filter: str | None = Query(default=None, alias="status", max_length=30),
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> list[AdminCaregiverRead]:
    return CaregiverService.list_admin_caregivers(
        db,
        skip=skip,
        limit=limit,
        search=search,
        status=status_filter,
    )


@router.get("/caregivers/{caregiver_id}", response_model=AdminCaregiverRead)
def get_admin_caregiver(
    caregiver_id: UUID,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> AdminCaregiverRead:
    caregiver = CaregiverService.get_caregiver(db, caregiver_id)
    if caregiver is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Caregiver not found.",
        )
    return caregiver


@router.patch("/caregivers/{caregiver_id}", response_model=AdminCaregiverRead)
def update_admin_caregiver(
    caregiver_id: UUID,
    caregiver_in: AdminCaregiverUpdate,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> AdminCaregiverRead:
    caregiver = CaregiverService.get_caregiver(db, caregiver_id)
    if caregiver is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Caregiver not found.",
        )

    try:
        return CaregiverService.update_caregiver(
            db,
            caregiver,
            caregiver_in.model_dump(exclude_unset=True),
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )


@router.get("/caregiver-assignments", response_model=list[CaregiverAssignmentRead])
def list_admin_caregiver_assignments(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    status_filter: str | None = Query(default=None, alias="status", max_length=30),
    patient_id: UUID | None = None,
    guardian_id: UUID | None = None,
    caregiver_id: UUID | None = None,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> list[CaregiverAssignmentRead]:
    return CaregiverService.list_admin_assignments(
        db,
        skip=skip,
        limit=limit,
        status=status_filter,
        patient_id=patient_id,
        guardian_id=guardian_id,
        caregiver_id=caregiver_id,
    )


@router.post(
    "/caregiver-assignments",
    response_model=CaregiverAssignmentRead,
    status_code=status.HTTP_201_CREATED,
)
def create_admin_caregiver_assignment(
    assignment_in: CaregiverAssignmentCreate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> CaregiverAssignmentRead:
    patient = CaregiverService.get_patient(db, assignment_in.patient_id)
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found.",
        )

    approved_schedule = (
    CaregiverService.get_owned_approved_schedule(
        db,
        report_revision_id=(
            assignment_in.report_revision_id
        ),
        patient_id=assignment_in.patient_id,
        guardian_id=patient.guardian_id,
    )
)

    if approved_schedule is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=(
                "Approved care schedule not found."
            ),
        )

    caregiver = CaregiverService.get_active_caregiver(db, assignment_in.caregiver_id)
    if caregiver is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Caregiver not found.",
        )

    active_assignment = (
        CaregiverService.get_active_assignment_for_pair(
            db,
            patient_id=assignment_in.patient_id,
            caregiver_id=assignment_in.caregiver_id,
        )
    )

    if active_assignment is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "An active caregiver assignment already "
                "exists for this patient and caregiver."
            ),
        )

    assignment = CaregiverService.create_assignment(
        db,
        patient=patient,
        caregiver=caregiver,
        report_revision_id=approved_schedule.id,
        guardian_id=patient.guardian_id,
        requested_by=current_admin.id,
        hourly_rate=assignment_in.hourly_rate,
        start_date=assignment_in.start_date,
        end_date=assignment_in.end_date,
        memo=assignment_in.memo,
    )

    result = CaregiverService.get_assignment_read(
        db,
        assignment.id,
    )

    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment not found.",
        )

    return result


@router.get(
    "/caregiver-assignments/{assignment_id}",
    response_model=CaregiverAssignmentRead,
)
def get_admin_caregiver_assignment(
    assignment_id: UUID,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(
        require_admin
    ),
) -> CaregiverAssignmentRead:
    result = CaregiverService.get_assignment_read(
        db,
        assignment_id,
    )

    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment not found.",
        )

    return result


@router.patch(
    "/caregiver-assignments/{assignment_id}",
    response_model=CaregiverAssignmentRead,
)
def update_admin_caregiver_assignment(
    assignment_id: UUID,
    assignment_in: CaregiverAssignmentUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(
        require_admin
    ),
) -> CaregiverAssignmentRead:
    assignment = (
        CaregiverService
        .get_assignment_for_update(
            db,
            assignment_id,
        )
    )

    if assignment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment not found.",
        )

    try:
        updated = (
            CaregiverService
            .update_admin_assignment(
                db,
                assignment,
                current_admin,
                assignment_in.model_dump(
                    exclude_unset=True
                ),
            )
        )

    except ValueError as exc:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )

    result = CaregiverService.get_assignment_read(
        db,
        updated.id,
    )

    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment not found.",
        )

    return result
