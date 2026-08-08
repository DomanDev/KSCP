from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.user import User
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.schemas.caregiver import (
    AdminCaregiverRead,
    AdminCaregiverUpdate,
    CaregiverAssignmentRead,
    CaregiverAssignmentScheduleRead,
)
from app.services.caregiver_service import CaregiverService
from app.services.audit_service import AuditService
from app.models.caregiver_assignment import (
    CaregiverAssignmentStatus,
)
from app.schemas.care_completion_history import (
    CompletedCareHistoryRead,
)
from app.services.care_completion_history_service import (
    CareCompletionHistoryService,
)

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


@router.get(
    "/caregiver-assignments/{assignment_id}/schedule",
    response_model=CaregiverAssignmentScheduleRead,
)
def get_admin_caregiver_assignment_schedule(
    assignment_id: UUID,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> CaregiverAssignmentScheduleRead:
    assignment = CaregiverService.get_assignment(
        db,
        assignment_id,
    )

    if assignment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment not found.",
        )

    # 관리자 화면에도 원본 AI 결과가 아닌 최종 승인된 검토본만 제공한다.
    schedule_row = (
        CaregiverService.get_approved_schedule_for_assignment(
            db,
            assignment=assignment,
        )
    )

    if schedule_row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Approved care schedule not found.",
        )

    revision, patient = schedule_row

    if not isinstance(revision.revised_result, dict):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Approved care schedule result is unavailable.",
        )

    return CaregiverAssignmentScheduleRead(
        assignment_id=assignment.id,
        patient_id=patient.id,
        patient_name=patient.name,
        report_revision_id=revision.id,
        assignment_status=assignment.status,
        start_date=assignment.start_date,
        end_date=assignment.end_date,
        result=revision.revised_result,
        approved_at=revision.approved_at,
    )


@router.patch(
    "/caregiver-assignments/"
    "{assignment_id}/cancel",
    response_model=(
        CaregiverAssignmentRead
    ),
)
def cancel_admin_caregiver_assignment(
    assignment_id: UUID,
    request: Request,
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
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail="Assignment not found.",
        )

    status_before = assignment.status

    completion_requested_at = (
        assignment
        .caregiver_completion_requested_at
    )

    completion_pending = (
        assignment.status
        == CaregiverAssignmentStatus.ACTIVE.value
        and completion_requested_at is not None
    )

    try:
        cancelled = (
            CaregiverService
            .cancel_admin_assignment(
                db,
                assignment,
                current_admin,
            )
        )

    except ValueError as exc:
        db.rollback()

        raise HTTPException(
            status_code=(
                status.HTTP_409_CONFLICT
            ),
            detail=str(exc),
        )

    result = (
        CaregiverService
        .get_assignment_read(
            db,
            cancelled.id,
        )
    )

    if result is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail="Assignment not found.",
        )

    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=AuditLogAction.CAREGIVER_ASSIGNMENT_CANCELLED,
        target_type=AuditTargetType.CAREGIVER_ASSIGNMENT,
        target_id=result.id,
        target_user_id=result.guardian_id,
        metadata={
            "endpoint": (
                "cancel_admin_caregiver_assignment"
            ),
            "success": True,
            "assignment_id": result.id,
            "patient_id": result.patient_id,
            "status_before": status_before,
            "status_after": result.status,

            "forced_by_admin": True,

            "completion_pending": (
                completion_pending
            ),

            "completion_requested_at": (
                completion_requested_at.isoformat()
                if completion_requested_at
                is not None
                else None
            ),
        },
        request=request,
    )

    return result

@router.patch(
    "/caregiver-assignments/"
    "{assignment_id}/activate",
    response_model=(
        CaregiverAssignmentRead
    ),
)
def activate_admin_caregiver_assignment(
    assignment_id: UUID,
    request: Request,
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
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail="Assignment not found.",
        )

    status_before = assignment.status

    try:
        activated = (
            CaregiverService
            .update_admin_assignment(
                db,
                assignment,
                current_admin,
                {
                    "status": (
                        CaregiverAssignmentStatus
                        .ACTIVE.value
                    )
                },
            )
        )

    except ValueError as exc:
        db.rollback()

        raise HTTPException(
            status_code=(
                status.HTTP_409_CONFLICT
            ),
            detail=str(exc),
        ) from exc

    result = (
        CaregiverService
        .get_assignment_read(
            db,
            activated.id,
        )
    )

    if result is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail="Assignment not found.",
        )

    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=AuditLogAction.ADMIN_ACTIVATED_CAREGIVER_ASSIGNMENT,
        target_type=AuditTargetType.CAREGIVER_ASSIGNMENT,
        target_id=result.id,
        target_user_id=result.guardian_id,
        metadata={
            "endpoint": "activate_admin_caregiver_assignment",
            "success": True,
            "assignment_id": result.id,
            "patient_id": result.patient_id,
            "status_before": status_before,
            "status_after": result.status,
        },
        request=request,
    )

    return result

@router.get(
    "/caregiver-assignments/"
    "{assignment_id}/completed-history",
    response_model=(
        CompletedCareHistoryRead
    ),
)
def get_admin_completed_care_history(
    assignment_id: UUID,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(
        require_admin
    ),
) -> CompletedCareHistoryRead:
    history = (
        CareCompletionHistoryService
        .get_for_admin(
            db,
            assignment_id=(
                assignment_id
            ),
        )
    )

    if history is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail=(
                "Completed care history "
                "not found."
            ),
        )

    return history
