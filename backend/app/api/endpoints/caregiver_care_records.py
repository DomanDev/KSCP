from datetime import date
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Request,
    status,
)
from sqlalchemy.orm import Session

from app.api.deps import (
    get_db,
    require_caregiver,
)
from app.core.service_time import (
    get_service_today,
)
from app.models.caregiver import Caregiver
from app.models.caregiver_assignment import (
    CaregiverAssignmentStatus,
)
from app.models.user import User
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.services.caregiver_service import (
    CaregiverService,
)
from app.services.care_record_service import (
    CareRecordService,
)
from app.services.audit_service import AuditService

from app.schemas.care_record import (
    CareRecordRead,
    CareRecordUpsert,
    ScheduleChecklistUpsert,
)

router = APIRouter()


def get_current_caregiver_or_404(
    db: Session,
    current_user: User,
) -> Caregiver:
    caregiver = (
        CaregiverService
        .get_caregiver_by_user_id(
            db,
            current_user.id,
        )
    )

    if caregiver is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail=(
                "Caregiver profile not found."
            ),
        )

    return caregiver


@router.get(
    "",
    response_model=list[CareRecordRead],
)
def list_my_care_records(
    patient_id: UUID | None = Query(
        default=None
    ),
    date_from: date | None = Query(
        default=None
    ),
    date_to: date | None = Query(
        default=None
    ),
    skip: int = Query(
        default=0,
        ge=0,
    ),
    limit: int = Query(
        default=50,
        ge=1,
        le=100,
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_caregiver
    ),
) -> list[CareRecordRead]:
    caregiver = (
        get_current_caregiver_or_404(
            db,
            current_user,
        )
    )

    if (
        date_from is not None
        and date_to is not None
        and date_to < date_from
    ):
        raise HTTPException(
            status_code=(
                status
                .HTTP_422_UNPROCESSABLE_CONTENT
            ),
            detail=(
                "date_to cannot be before "
                "date_from."
            ),
        )

    return CareRecordService.list_records(
        db,
        caregiver_id=caregiver.id,
        patient_id=patient_id,
        date_from=date_from,
        date_to=date_to,
        skip=skip,
        limit=limit,
    )

@router.get(
    "/daily",
    response_model=CareRecordRead,
)
def get_my_daily_care_record(
    assignment_id: UUID = Query(...),
    care_date: date = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_caregiver
    ),
) -> CareRecordRead:
    caregiver = (
        get_current_caregiver_or_404(
            db,
            current_user,
        )
    )

    assignment = (
        CareRecordService
        .get_assignment_for_caregiver(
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

    record = (
        CareRecordService
        .get_daily_record(
            db,
            assignment_id=assignment.id,
            care_date=care_date,
            caregiver_id=caregiver.id,
        )
    )

    if record is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail=(
                "Daily care record not found."
            ),
        )

    return record

@router.put(
    "/daily",
    response_model=CareRecordRead,
)
def upsert_my_daily_care_record(
    record_in: CareRecordUpsert,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_caregiver
    ),
) -> CareRecordRead:
    caregiver = (
        get_current_caregiver_or_404(
            db,
            current_user,
        )
    )

    assignment = (
        CareRecordService
        .get_assignment_for_caregiver(
            db,
            assignment_id=(
                record_in.assignment_id
            ),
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

    if (
        assignment.status
        != CaregiverAssignmentStatus
        .ACTIVE.value
    ):
        raise HTTPException(
            status_code=(
                status.HTTP_409_CONFLICT
            ),
            detail=(
                "Care records can only be "
                "saved for active assignments."
            ),
        )

    if (
        assignment
        .caregiver_completion_requested_at
        is not None
    ):
        raise HTTPException(
            status_code=(
                status.HTTP_409_CONFLICT
            ),
            detail=(
                "Care records cannot be "
                "modified after care "
                "completion has been requested."
            ),
        )
    
    if not (
        assignment.start_date
        <= record_in.care_date
        <= assignment.end_date
    ):
        raise HTTPException(
            status_code=(
                status.HTTP_409_CONFLICT
            ),
            detail=(
                "Care date is outside the "
                "assignment period."
            ),
        )

    if (record_in.care_date > get_service_today()):
        raise HTTPException(
            status_code=(
                status
                .HTTP_422_UNPROCESSABLE_CONTENT
            ),
            detail=(
                "Future care records cannot "
                "be saved."
            ),
        )

    existing_record = CareRecordService.get_daily_record(
        db,
        assignment_id=assignment.id,
        care_date=record_in.care_date,
        caregiver_id=caregiver.id,
    )
    audit_action = (
        AuditLogAction.CARE_RECORD_UPDATED
        if existing_record is not None
        else AuditLogAction.CARE_RECORD_CREATED
    )
    record = (
        CareRecordService
        .upsert_daily_record(
            db,
            assignment=assignment,
            caregiver_id=caregiver.id,
            actor_user_id=current_user.id,
            payload=record_in,
        )
    )
    AuditService.create_audit_log(
        db,
        actor_user_id=current_user.id,
        actor_role=AuditActorRole.USER,
        action=audit_action,
        target_type=AuditTargetType.CARE_RECORD,
        target_id=record.id,
        target_user_id=assignment.guardian_id,
        metadata={
            "endpoint": "upsert_my_daily_care_record",
            "success": True,
            "care_record_id": record.id,
            "assignment_id": assignment.id,
            "patient_id": assignment.patient_id,
        },
        request=request,
    )
    return record

@router.put(
    "/daily/schedule-checklist",
    response_model=CareRecordRead,
)
def upsert_my_daily_schedule_checklist(
    checklist_in: (
        ScheduleChecklistUpsert
    ),
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_caregiver
    ),
) -> CareRecordRead:
    caregiver = (
        get_current_caregiver_or_404(
            db,
            current_user,
        )
    )

    assignment = (
        CareRecordService
        .get_assignment_for_caregiver(
            db,
            assignment_id=(
                checklist_in
                .assignment_id
            ),
            caregiver_id=(
                caregiver.id
            ),
        )
    )

    if assignment is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail=(
                "Assignment not found."
            ),
        )

    if (
        assignment.status
        != CaregiverAssignmentStatus
        .ACTIVE.value
    ):
        raise HTTPException(
            status_code=(
                status.HTTP_409_CONFLICT
            ),
            detail=(
                "돌봄 진행 중인 배정에서만 "
                "체크리스트를 저장할 수 "
                "있습니다."
            ),
        )

    if (
        assignment
        .caregiver_completion_requested_at
        is not None
    ):
        raise HTTPException(
            status_code=(
                status.HTTP_409_CONFLICT
            ),
            detail=(
                "Care records cannot be "
                "modified after care "
                "completion has been requested."
            ),
        )
    
    if not (
        assignment.start_date
        <= checklist_in.care_date
        <= assignment.end_date
    ):
        raise HTTPException(
            status_code=(
                status.HTTP_409_CONFLICT
            ),
            detail=(
                "배정 기간에 포함되지 않은 "
                "날짜입니다."
            ),
        )

    if (
        checklist_in.care_date
        != get_service_today()
    ):
        raise HTTPException(
            status_code=(
                status.HTTP_409_CONFLICT
            ),
            detail=(
                "오늘의 체크리스트만 "
                "저장할 수 있습니다."
            ),
        )

    if (
        assignment.report_revision_id
        != checklist_in
        .report_revision_id
    ):
        raise HTTPException(
            status_code=(
                status.HTTP_409_CONFLICT
            ),
            detail=(
                "최종 승인 케어 계획이 "
                "변경되었습니다. 화면을 "
                "새로고침해 주세요."
            ),
        )

    record = (
        CareRecordService
        .upsert_daily_schedule_checklist(
            db,
            assignment=assignment,
            caregiver_id=(
                caregiver.id
            ),
            payload=checklist_in,
        )
    )
    AuditService.create_audit_log(
        db,
        actor_user_id=current_user.id,
        actor_role=AuditActorRole.USER,
        action=AuditLogAction.CARE_CHECKLIST_UPDATED,
        target_type=AuditTargetType.CARE_RECORD,
        target_id=record.id,
        target_user_id=assignment.guardian_id,
        metadata={
            "endpoint": "upsert_my_daily_schedule_checklist",
            "success": True,
            "care_record_id": record.id,
            "assignment_id": assignment.id,
            "patient_id": assignment.patient_id,
            "report_revision_id": checklist_in.report_revision_id,
        },
        request=request,
    )
    return record
    
@router.get(
    "/{record_id}",
    response_model=CareRecordRead,
)
def get_my_care_record(
    record_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_caregiver
    ),
) -> CareRecordRead:
    caregiver = (
        get_current_caregiver_or_404(
            db,
            current_user,
        )
    )

    record = CareRecordService.get_record(
        db,
        record_id=record_id,
        caregiver_id=caregiver.id,
    )

    if record is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail="Care record not found.",
        )

    return record
