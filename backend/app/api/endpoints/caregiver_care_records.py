from datetime import date
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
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
from app.schemas.care_record import (
    CareRecordRead,
    CareRecordUpsert,
)
from app.services.caregiver_service import (
    CaregiverService,
)
from app.services.care_record_service import (
    CareRecordService,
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

    return (
        CareRecordService
        .upsert_daily_record(
            db,
            assignment=assignment,
            caregiver_id=caregiver.id,
            payload=record_in,
        )
    )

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