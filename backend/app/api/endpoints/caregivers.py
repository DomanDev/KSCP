from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_guardian, require_caregiver
from app.models.user import User
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.schemas.caregiver import (
    CaregiverAssignedPatientRead,
    CaregiverAssignmentCreate,
    CaregiverAssignmentRead,
    CaregiverAssignmentScheduleRead,
    CaregiverSelfRead,
    CaregiverSelfUpdate,
    CaregiverSummary,
    CaregiverPatientSurveySummaryRead,
    CaregiverAssignmentCompleteRequest,
)
from app.schemas.caregiver_review import (
    CaregiverReviewListRead,
)
from app.services.caregiver_review_service import (
    CaregiverReviewService,
)
from app.services.caregiver_service import CaregiverService
from app.services.audit_service import AuditService
from app.models.caregiver import Caregiver
from app.schemas.care_completion_history import (
    CompletedCareHistoryRead,
)
from app.services.care_completion_history_service import (
    CareCompletionHistoryService,
)

router = APIRouter()

def get_current_caregiver_or_404(
    db: Session,
    current_user: User,
) -> Caregiver:
    caregiver = (
        CaregiverService.get_caregiver_by_user_id(
            db,
            current_user.id,
        )
    )

    if caregiver is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Caregiver profile not found.",
        )

    return caregiver


def build_assigned_patient_read(
    assignment,
    patient,
    guardian,
) -> CaregiverAssignedPatientRead:
    return CaregiverAssignedPatientRead(
        assignment_id=assignment.id,
        assignment_status=assignment.status,
        assignment_start_date=assignment.start_date,
        assignment_end_date=assignment.end_date,
        assignment_work_days=assignment.work_days,
        assignment_daily_start_time=assignment.daily_start_time,
        assignment_daily_end_time=assignment.daily_end_time,
        assignment_daily_work_minutes=assignment.daily_work_minutes,
        caregiver_completion_requested_at=(
            assignment
            .caregiver_completion_requested_at
        ),
        hourly_rate=assignment.hourly_rate,
        assignment_memo=assignment.memo,

        patient_id=patient.id,
        patient_name=patient.name,
        birth_date=patient.birth_date,
        gender=patient.gender,
        relation=patient.relation,
        patient_phone=patient.phone,
        diagnosis=patient.diagnosis,
        cognitive_status=patient.cognitive_status,
        mobility_status=patient.mobility_status,
        address=patient.address,
        patient_memo=patient.memo,
        care_status=patient.care_status,
        profile=patient.profile,

        guardian_id=guardian.id,
        guardian_name=guardian.name,
        guardian_phone=guardian.phone,
    )

@router.get(
    "/me",
    response_model=CaregiverSelfRead,
)
def read_my_caregiver_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_caregiver
    ),
) -> Caregiver:
    return get_current_caregiver_or_404(
        db,
        current_user,
    )


@router.patch(
    "/me",
    response_model=CaregiverSelfRead,
)
def update_my_caregiver_profile(
    profile_in: CaregiverSelfUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_caregiver
    ),
) -> Caregiver:
    caregiver = get_current_caregiver_or_404(
        db,
        current_user,
    )

    update_data = profile_in.model_dump(
        exclude_unset=True
    )

    for field, value in update_data.items():
        setattr(
            caregiver,
            field,
            value,
        )

    if "name" in update_data:
        current_user.name = update_data["name"]

    if "phone" in update_data:
        current_user.phone = update_data["phone"]

    if "gender" in update_data:
        current_user.gender = update_data["gender"]

    if "birth_date" in update_data:
        current_user.birth_date = (
            update_data["birth_date"]
        )

    db.commit()
    db.refresh(caregiver)
    db.refresh(current_user)

    return caregiver

@router.get(
    "/me/reviews",
    response_model=(
        CaregiverReviewListRead
    ),
)
def read_my_caregiver_reviews(
    skip: int = Query(
        default=0,
        ge=0,
    ),
    limit: int = Query(
        default=50,
        ge=1,
        le=100,
    ),
    db: Session = Depends(
        get_db
    ),
    current_user: User = Depends(
        require_caregiver
    ),
) -> CaregiverReviewListRead:
    caregiver = (
        get_current_caregiver_or_404(
            db,
            current_user,
        )
    )

    return (
        CaregiverReviewService
        .list_caregiver_reviews(
            db,
            caregiver_id=(
                caregiver.id
            ),
            skip=skip,
            limit=limit,
        )
    )

@router.get(
    "/patients",
    response_model=list[
        CaregiverAssignedPatientRead
    ],
)
def list_my_assigned_patients(
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_caregiver
    ),
) -> list[CaregiverAssignedPatientRead]:
    caregiver = get_current_caregiver_or_404(
        db,
        current_user,
    )

    rows = (
        CaregiverService
        .list_assigned_patient_rows(
            db,
            caregiver_id=caregiver.id,
        )
    )

    return [
        build_assigned_patient_read(
            assignment,
            patient,
            guardian,
        )
        for (
            assignment,
            patient,
            guardian,
        ) in rows
    ]


@router.get(
    "/patients/{patient_id}",
    response_model=CaregiverAssignedPatientRead,
)
def get_my_assigned_patient(
    patient_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_caregiver
    ),
) -> CaregiverAssignedPatientRead:
    caregiver = get_current_caregiver_or_404(
        db,
        current_user,
    )

    row = (
        CaregiverService
        .get_assigned_patient_row(
            db,
            caregiver_id=caregiver.id,
            patient_id=patient_id,
        )
    )

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assigned patient not found.",
        )

    assignment, patient, guardian = row

    return build_assigned_patient_read(
        assignment,
        patient,
        guardian,
    )

@router.get(
    "/patients/{patient_id}/survey-summary",
    response_model=(
        CaregiverPatientSurveySummaryRead
    ),
)
def get_my_assigned_patient_survey_summary(
    patient_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_caregiver
    ),
) -> CaregiverPatientSurveySummaryRead:
    caregiver = (
        get_current_caregiver_or_404(
            db,
            current_user,
        )
    )

    assigned_row = (
        CaregiverService
        .get_assigned_patient_row(
            db,
            caregiver_id=caregiver.id,
            patient_id=patient_id,
        )
    )

    if assigned_row is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail=(
                "Assigned patient not found."
            ),
        )

    (
        _assignment,
        patient,
        guardian,
    ) = assigned_row

    survey_response = (
        CaregiverService
        .get_latest_patient_survey_response(
            db,
            patient_id=patient.id,
            guardian_id=guardian.id,
        )
    )

    if survey_response is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail=(
                "Patient survey information "
                "not found."
            ),
        )

    sections = (
        CaregiverService
        .build_caregiver_survey_sections(
            survey_response.answers
        )
    )

    return (
        CaregiverPatientSurveySummaryRead(
            patient_id=patient.id,
            patient_name=patient.name,
            survey_response_id=(
                survey_response.id
            ),
            submitted_at=(
                survey_response
                .submitted_at
            ),
            sections=sections,
        )
    )

@router.get("/available", response_model=list[CaregiverSummary])
def list_available_caregivers(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    search: str | None = Query(default=None, min_length=1, max_length=100),
    service: str | None = Query(default=None, min_length=1, max_length=100),
    region: str | None = Query(default=None, min_length=1, max_length=100),
    db: Session = Depends(get_db),
    _current_guardian: User = Depends(require_guardian),
) -> list[CaregiverSummary]:
    return CaregiverService.list_available_caregivers(
        db,
        skip=skip,
        limit=limit,
        search=search,
        service=service,
        region=region,
    )


@router.post(
    "/assignments",
    response_model=CaregiverAssignmentRead,
    status_code=status.HTTP_201_CREATED,
)
def create_caregiver_assignment(
    assignment_in: CaregiverAssignmentCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_guardian: User = Depends(require_guardian),
) -> CaregiverAssignmentRead:
    patient = CaregiverService.get_owned_patient(
        db,
        assignment_in.patient_id,
        current_guardian.id,
    )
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
            guardian_id=current_guardian.id,
        )
    )

    if approved_schedule is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Approved care schedule not found.",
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
                "An active caregiver assignment already exists "
                "for this patient and caregiver."
            ),
        )

    schedule_conflict = (
        CaregiverService
        .find_caregiver_schedule_conflict(
            db,
            caregiver_id=(
                assignment_in.caregiver_id
            ),
            report_revision_id=(
                approved_schedule.id
            ),
            start_date=(
                assignment_in.start_date
            ),
            end_date=(
                assignment_in.end_date
            ),
        )
    )

    if schedule_conflict is not None:
        raise HTTPException(
            status_code=(
                status.HTTP_409_CONFLICT
            ),
            detail=(
                "선택한 배정 기간의 케어 시간이 "
                "해당 간병인의 확정된 다른 일정과 "
                "겹칩니다. 다른 간병인 또는 "
                "기간을 선택해 주세요."
            ),
        )
    
    assignment = CaregiverService.create_assignment(
        db,
        patient=patient,
        caregiver=caregiver,
        report_revision_id=(
            approved_schedule.id
        ),
        guardian_id=current_guardian.id,
        requested_by=current_guardian.id,
        hourly_rate=assignment_in.hourly_rate,
        start_date=assignment_in.start_date,
        end_date=assignment_in.end_date,
        memo=assignment_in.memo,
    )

    assignment.work_days = assignment_in.work_days
    assignment.daily_start_time = assignment_in.daily_start_time
    assignment.daily_end_time = assignment_in.daily_end_time
    assignment.daily_work_minutes = assignment_in.daily_work_minutes
    db.commit()
    db.refresh(assignment)

    AuditService.create_audit_log(
        db,
        actor_user_id=current_guardian.id,
        actor_role=AuditActorRole.USER,
        action=AuditLogAction.CAREGIVER_ASSIGNMENT_REQUESTED,
        target_type=AuditTargetType.CAREGIVER_ASSIGNMENT,
        target_id=assignment.id,
        target_user_id=current_guardian.id,
        metadata={
            "endpoint": "create_caregiver_assignment",
            "success": True,
            "assignment_id": assignment.id,
            "patient_id": assignment.patient_id,
            "status_after": assignment.status,
            "work_days": assignment.work_days,
            "daily_start_time": str(assignment.daily_start_time)
            if assignment.daily_start_time
            else None,
            "daily_end_time": str(assignment.daily_end_time)
            if assignment.daily_end_time
            else None,
            "daily_work_minutes": assignment.daily_work_minutes,
        },
        request=request,
    )
    return CaregiverAssignmentRead.model_validate(
        assignment,
        from_attributes=True,
    ).model_copy(
        update={
            "patient_name": patient.name,
            "patient_gender": patient.gender,
            "guardian_name": current_guardian.name,
            "caregiver_name": caregiver.name,
        }
    )

@router.get(
    "/assignments/received",
    response_model=list[CaregiverAssignmentRead],
)
def list_received_assignments(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_caregiver: User = Depends(
        require_caregiver
    ),
) -> list[CaregiverAssignmentRead]:
    caregiver = (
        CaregiverService.get_caregiver_by_user_id(
            db,
            current_caregiver.id,
        )
    )

    if caregiver is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Caregiver profile not found.",
        )

    return CaregiverService.list_received_assignments(
        db,
        caregiver_id=caregiver.id,
        skip=skip,
        limit=limit,
    )

@router.get(
    "/assignments/{assignment_id}/schedule",
    response_model=CaregiverAssignmentScheduleRead,
)
def get_received_assignment_schedule(
    assignment_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_caregiver: User = Depends(
        require_caregiver
    ),
) -> CaregiverAssignmentScheduleRead:
    caregiver = (
        CaregiverService.get_caregiver_by_user_id(
            db,
            current_caregiver.id,
        )
    )

    if caregiver is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Caregiver profile not found.",
        )

    assignment = (
        CaregiverService.get_assignment_for_caregiver(
            db,
            assignment_id=assignment_id,
            caregiver_id=caregiver.id,
        )
    )

    if assignment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment not found.",
        )

    if (
        assignment.status
        not in CaregiverService
        .CAREGIVER_SCHEDULE_VISIBLE_ASSIGNMENT_STATUSES
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Care schedule is not available for "
                "rejected or cancelled assignments."
            ),
        )

    schedule_row = (
        CaregiverService
        .get_approved_schedule_for_assignment(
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

    if not isinstance(
        revision.revised_result,
        dict,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Approved care schedule result "
                "is unavailable."
            ),
        )

    AuditService.create_audit_log(
        db,
        actor_user_id=current_caregiver.id,
        actor_role=AuditActorRole.USER,
        action=AuditLogAction.CAREGIVER_VIEWED_APPROVED_SCHEDULE,
        target_type=AuditTargetType.CAREGIVER_ASSIGNMENT,
        target_id=assignment.id,
        target_user_id=assignment.guardian_id,
        metadata={
            "endpoint": "get_received_assignment_schedule",
            "success": True,
            "assignment_id": assignment.id,
            "patient_id": patient.id,
            "report_revision_id": revision.id,
        },
        request=request,
    )
    return CaregiverAssignmentScheduleRead(
        assignment_id=assignment.id,
        patient_id=patient.id,
        patient_name=patient.name,
        report_revision_id=revision.id,
        assignment_status=assignment.status,
        start_date=assignment.start_date,
        end_date=assignment.end_date,
        work_days=assignment.work_days,
        daily_start_time=assignment.daily_start_time,
        daily_end_time=assignment.daily_end_time,
        daily_work_minutes=assignment.daily_work_minutes,
        result=revision.revised_result,
        approved_at=revision.approved_at,
    )

@router.patch(
    "/assignments/{assignment_id}/accept",
    response_model=CaregiverAssignmentRead,
)
def accept_received_assignment(
    assignment_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_caregiver: User = Depends(
        require_caregiver
    ),
) -> CaregiverAssignmentRead:
    caregiver = (
        CaregiverService.get_caregiver_by_user_id(
            db,
            current_caregiver.id,
        )
    )

    if caregiver is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Caregiver profile not found.",
        )

    assignment = (
        CaregiverService.get_received_assignment(
            db,
            assignment_id=assignment_id,
            caregiver_id=caregiver.id,
        )
    )

    if assignment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment request not found.",
        )

    status_before = assignment.status
    try:
        updated_assignment = (
            CaregiverService.accept_received_assignment(
                db,
                assignment=assignment,
                caregiver_user=current_caregiver,
            )
        )
    except ValueError as exc:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )

    result = CaregiverService.get_assignment_read(
        db,
        updated_assignment.id,
    )

    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment not found.",
        )

    AuditService.create_audit_log(
        db,
        actor_user_id=current_caregiver.id,
        actor_role=AuditActorRole.USER,
        action=AuditLogAction.CAREGIVER_ASSIGNMENT_ACCEPTED,
        target_type=AuditTargetType.CAREGIVER_ASSIGNMENT,
        target_id=result.id,
        target_user_id=result.guardian_id,
        metadata={
            "endpoint": "accept_received_assignment",
            "success": True,
            "assignment_id": result.id,
            "patient_id": result.patient_id,
            "status_before": status_before,
            "status_after": result.status,
        },
        request=request,
    )
    return result

@router.patch(
    "/assignments/{assignment_id}/start",
    response_model=(
        CaregiverAssignmentRead
    ),
)
def start_accepted_assignment(
    assignment_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_caregiver: User = Depends(
        require_caregiver
    ),
) -> CaregiverAssignmentRead:
    caregiver = (
        get_current_caregiver_or_404(
            db,
            current_caregiver,
        )
    )

    assignment = (
        CaregiverService
        .get_received_assignment(
            db,
            assignment_id=assignment_id,
            caregiver_id=caregiver.id,
        )
    )

    if assignment is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail=(
                "Assignment request "
                "not found."
            ),
        )

    status_before = assignment.status
    try:
        started_assignment = (
            CaregiverService
            .start_accepted_assignment(
                db,
                assignment=assignment,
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
            started_assignment.id,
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
        actor_user_id=current_caregiver.id,
        actor_role=AuditActorRole.USER,
        action=AuditLogAction.CAREGIVER_ASSIGNMENT_STARTED,
        target_type=AuditTargetType.CAREGIVER_ASSIGNMENT,
        target_id=result.id,
        target_user_id=result.guardian_id,
        metadata={
            "endpoint": "start_accepted_assignment",
            "success": True,
            "assignment_id": result.id,
            "patient_id": result.patient_id,
            "status_before": status_before,
            "status_after": result.status,
        },
        request=request,
    )
    return result

@router.patch(
    "/assignments/{assignment_id}/request-completion",
    response_model=CaregiverAssignmentRead,
)
def request_assignment_completion(
    assignment_id: UUID,
    db: Session = Depends(get_db),
    current_caregiver: User = Depends(
        require_caregiver
    ),
) -> CaregiverAssignmentRead:
    caregiver = (
        get_current_caregiver_or_404(
            db,
            current_caregiver,
        )
    )

    assignment = (
        CaregiverService
        .get_received_assignment(
            db,
            assignment_id=assignment_id,
            caregiver_id=caregiver.id,
        )
    )

    if assignment is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail="Assignment not found.",
        )

    try:
        updated_assignment = (
            CaregiverService
            .request_assignment_completion(
                db,
                assignment=assignment,
                caregiver_user=(
                    current_caregiver
                ),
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
            updated_assignment.id,
        )
    )

    if result is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail="Assignment not found.",
        )

    return result

@router.post(
    "/assignments/{assignment_id}/complete",
    response_model=CaregiverAssignmentRead,
)
def complete_assignment(
    assignment_id: UUID,
    complete_in: CaregiverAssignmentCompleteRequest,
    db: Session = Depends(get_db),
    current_guardian: User = Depends(
        require_guardian
    ),
) -> CaregiverAssignmentRead:
    assignment = (
        CaregiverService
        .get_guardian_assignment_for_update(
            db,
            assignment_id,
            current_guardian.id,
        )
    )

    if assignment is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail="Assignment not found.",
        )

    try:
        updated_assignment = (
            CaregiverService
            .complete_assignment_by_guardian(
                db,
                assignment=assignment,
                guardian=current_guardian,
                rating=complete_in.rating,
                comment=complete_in.comment,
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
            updated_assignment.id,
        )
    )

    if result is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail="Assignment not found.",
        )

    return result

@router.patch(
    "/assignments/{assignment_id}/reject",
    response_model=CaregiverAssignmentRead,
)
def reject_received_assignment(
    assignment_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_caregiver: User = Depends(
        require_caregiver
    ),
) -> CaregiverAssignmentRead:
    caregiver = (
        CaregiverService.get_caregiver_by_user_id(
            db,
            current_caregiver.id,
        )
    )

    if caregiver is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Caregiver profile not found.",
        )

    assignment = (
        CaregiverService.get_received_assignment(
            db,
            assignment_id=assignment_id,
            caregiver_id=caregiver.id,
        )
    )

    if assignment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment request not found.",
        )

    status_before = assignment.status
    try:
        updated_assignment = (
            CaregiverService.reject_received_assignment(
                db,
                assignment=assignment,
                caregiver_user=current_caregiver,
            )
        )
    except ValueError as exc:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )

    result = CaregiverService.get_assignment_read(
        db,
        updated_assignment.id,
    )

    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment not found.",
        )

    AuditService.create_audit_log(
        db,
        actor_user_id=current_caregiver.id,
        actor_role=AuditActorRole.USER,
        action=AuditLogAction.CAREGIVER_ASSIGNMENT_REJECTED,
        target_type=AuditTargetType.CAREGIVER_ASSIGNMENT,
        target_id=result.id,
        target_user_id=result.guardian_id,
        metadata={
            "endpoint": "reject_received_assignment",
            "success": True,
            "assignment_id": result.id,
            "patient_id": result.patient_id,
            "status_before": status_before,
            "status_after": result.status,
        },
        request=request,
    )
    return result

@router.get("/assignments/me", response_model=list[CaregiverAssignmentRead])
def list_my_caregiver_assignments(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_guardian: User = Depends(require_guardian),
) -> list[CaregiverAssignmentRead]:
    return CaregiverService.list_guardian_assignments(
        db,
        guardian_id=current_guardian.id,
        skip=skip,
        limit=limit,
    )


@router.patch(
    "/assignments/{assignment_id}/cancel",
    response_model=CaregiverAssignmentRead,
)
def cancel_my_caregiver_assignment(
    assignment_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_guardian: User = Depends(
        require_guardian
    ),
) -> CaregiverAssignmentRead:
    assignment = (
        CaregiverService
        .get_guardian_assignment_for_update(
            db,
            assignment_id,
            current_guardian.id,
        )
    )

    if assignment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment not found.",
        )

    status_before = assignment.status
    try:
        cancelled = (
            CaregiverService
            .cancel_guardian_assignment(
                db,
                assignment,
                current_guardian,
            )
        )

    except ValueError as exc:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )

    result = CaregiverService.get_assignment_read(
        db,
        cancelled.id,
    )

    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment not found.",
        )

    AuditService.create_audit_log(
        db,
        actor_user_id=current_guardian.id,
        actor_role=AuditActorRole.USER,
        action=AuditLogAction.CAREGIVER_ASSIGNMENT_CANCELLED,
        target_type=AuditTargetType.CAREGIVER_ASSIGNMENT,
        target_id=result.id,
        target_user_id=current_guardian.id,
        metadata={
            "endpoint": "cancel_my_caregiver_assignment",
            "success": True,
            "assignment_id": result.id,
            "patient_id": result.patient_id,
            "status_before": status_before,
            "status_after": result.status,
        },
        request=request,
    )
    return result


@router.get("/{caregiver_id}", response_model=CaregiverSummary)
def get_available_caregiver(
    caregiver_id: UUID,
    db: Session = Depends(get_db),
    _current_guardian: User = Depends(require_guardian),
) -> CaregiverSummary:
    caregiver = CaregiverService.get_active_caregiver(db, caregiver_id)
    if caregiver is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Caregiver not found.",
        )
    return caregiver

@router.get(
    "/available/{caregiver_id}/reviews",
    response_model=(
        CaregiverReviewListRead
    ),
)
def read_available_caregiver_reviews(
    caregiver_id: UUID,
    skip: int = Query(
        default=0,
        ge=0,
    ),
    limit: int = Query(
        default=50,
        ge=1,
        le=100,
    ),
    db: Session = Depends(
        get_db
    ),
    _current_guardian: User = Depends(
        require_guardian
    ),
) -> CaregiverReviewListRead:
    caregiver = (
        CaregiverService
        .get_active_caregiver(
            db,
            caregiver_id,
        )
    )

    if caregiver is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail=(
                "Caregiver not found."
            ),
        )

    return (
        CaregiverReviewService
        .list_caregiver_reviews(
            db,
            caregiver_id=(
                caregiver.id
            ),
            skip=skip,
            limit=limit,
        )
    )

@router.get(
    "/completed-assignments/{assignment_id}",
    response_model=CompletedCareHistoryRead,
)
def read_my_completed_assignment(
    assignment_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_caregiver
    ),
) -> CompletedCareHistoryRead:
    caregiver = (
        get_current_caregiver_or_404(
            db,
            current_user,
        )
    )

    history = (
        CareCompletionHistoryService
        .get_for_caregiver(
            db,
            assignment_id=(
                assignment_id
            ),
            caregiver_id=caregiver.id,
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

@router.get(
    "/assignments/{assignment_id}/completed-history",
    response_model=CompletedCareHistoryRead,
)
def read_guardian_completed_assignment(
    assignment_id: UUID,
    db: Session = Depends(get_db),
    current_guardian: User = Depends(
        require_guardian
    ),
) -> CompletedCareHistoryRead:
    history = (
        CareCompletionHistoryService
        .get_for_guardian(
            db,
            assignment_id=(
                assignment_id
            ),
            guardian_id=(
                current_guardian.id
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
    