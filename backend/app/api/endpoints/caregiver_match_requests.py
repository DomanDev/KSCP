from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.api.deps import (
    get_db,
    require_caregiver,
    require_guardian,
)
from app.models.caregiver_match_request import (
    CaregiverMatchRequest,
    CaregiverMatchRequestStatus,
)
from app.models.patient import Patient
from app.models.user import User, UserRole
from app.schemas.caregiver_match_request import (
    CaregiverMatchRequestCreate,
    CaregiverMatchRequestRead,
    CaregiverReceivedMatchRequestRead,
)


router = APIRouter()

MATCH_REQUEST_ALLOWED_PATIENT_STATUSES = {
    "REGISTERED",
    "MATCHING",
}

@router.get(
    "/received",
    response_model=list[CaregiverReceivedMatchRequestRead],
)
def list_received_caregiver_match_requests(
    status_filter: CaregiverMatchRequestStatus | None = Query(
        default=None,
        alias="status",
    ),
    db: Session = Depends(get_db),
    current_caregiver: User = Depends(require_caregiver),
) -> list[CaregiverMatchRequest]:
    query = (
        db.query(CaregiverMatchRequest)
        .options(
            joinedload(CaregiverMatchRequest.patient),
            joinedload(CaregiverMatchRequest.guardian),
        )
        .filter(
            CaregiverMatchRequest.caregiver_id
            == current_caregiver.id
        )
    )

    if status_filter is not None:
        query = query.filter(
            CaregiverMatchRequest.status
            == status_filter.value
        )

    return (
        query.order_by(
            CaregiverMatchRequest.created_at.desc()
        )
        .all()
    )


def get_guardian_patient_or_404(
    patient_id,
    db: Session,
    current_guardian: User,
) -> Patient:
    patient = (
        db.query(Patient)
        .filter(
            Patient.id == patient_id,
            Patient.guardian_id == current_guardian.id,
        )
        .first()
    )

    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="환자를 찾을 수 없습니다.",
        )

    return patient


def get_available_caregiver_or_404(
    caregiver_id,
    db: Session,
) -> User:
    caregiver = (
        db.query(User)
        .filter(
            User.id == caregiver_id,
            User.role == UserRole.CAREGIVER.value,
            User.is_active.is_(True),
        )
        .first()
    )

    if caregiver is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="신청 가능한 간병인을 찾을 수 없습니다.",
        )

    return caregiver


@router.post(
    "/",
    response_model=CaregiverMatchRequestRead,
    status_code=status.HTTP_201_CREATED,
)
def create_caregiver_match_request(
    request_in: CaregiverMatchRequestCreate,
    db: Session = Depends(get_db),
    current_guardian: User = Depends(require_guardian),
) -> CaregiverMatchRequest:
    patient = get_guardian_patient_or_404(
        request_in.patient_id,
        db,
        current_guardian,
    )

    if patient.care_status not in MATCH_REQUEST_ALLOWED_PATIENT_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="현재 상태의 환자에게는 간병인 매칭을 신청할 수 없습니다.",
        )

    caregiver = get_available_caregiver_or_404(
        request_in.caregiver_id,
        db,
    )

    accepted_request = (
        db.query(CaregiverMatchRequest)
        .filter(
            CaregiverMatchRequest.patient_id == patient.id,
            CaregiverMatchRequest.status
            == CaregiverMatchRequestStatus.ACCEPTED.value,
        )
        .first()
    )

    if accepted_request is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="이미 간병인 매칭이 완료된 환자입니다.",
        )

    existing_pending_request = (
        db.query(CaregiverMatchRequest)
        .filter(
            CaregiverMatchRequest.patient_id == patient.id,
            CaregiverMatchRequest.caregiver_id == caregiver.id,
            CaregiverMatchRequest.status
            == CaregiverMatchRequestStatus.PENDING.value,
        )
        .first()
    )

    if existing_pending_request is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="해당 간병인에게 대기 중인 신청이 이미 존재합니다.",
        )

    request_message = (
        request_in.request_message.strip()
        if request_in.request_message
        else None
    )

    if request_message == "":
        request_message = None

    match_request = CaregiverMatchRequest(
        patient_id=patient.id,
        guardian_id=current_guardian.id,
        caregiver_id=caregiver.id,
        status=CaregiverMatchRequestStatus.PENDING.value,
        request_message=request_message,
    )

    patient.care_status = "MATCHING"

    try:
        db.add(match_request)
        db.commit()
        db.refresh(match_request)
    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="이미 처리 중인 매칭 신청이 존재합니다.",
        )

    return match_request