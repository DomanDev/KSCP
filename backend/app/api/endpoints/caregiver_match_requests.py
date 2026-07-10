from datetime import datetime, timezone
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.api.deps import (
    get_db,
    require_caregiver,
    require_guardian,
)
from app.schemas.caregiver_match_request import (
    CaregiverMatchRequestCreate,
    CaregiverMatchRequestRead,
    CaregiverMatchRequestRespond,
    CaregiverMatchResponseDecision,
    CaregiverReceivedMatchRequestRead,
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

def normalize_optional_message(
    value: str | None,
) -> str | None:
    if value is None:
        return None

    normalized_value = value.strip()

    return normalized_value or None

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

def get_received_match_request_or_404(
    request_id: UUID,
    db: Session,
    current_caregiver: User,
) -> CaregiverMatchRequest:
    match_request = (
        db.query(CaregiverMatchRequest)
        .filter(
            CaregiverMatchRequest.id == request_id,
            CaregiverMatchRequest.caregiver_id
            == current_caregiver.id,
        )
        .first()
    )

    if match_request is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="매칭 요청을 찾을 수 없습니다.",
        )

    return match_request


@router.patch(
    "/{request_id}/response",
    response_model=CaregiverMatchRequestRead,
)
def respond_to_caregiver_match_request(
    request_id: UUID,
    response_in: CaregiverMatchRequestRespond,
    db: Session = Depends(get_db),
    current_caregiver: User = Depends(require_caregiver),
) -> CaregiverMatchRequest:
    initial_match_request = get_received_match_request_or_404(
        request_id,
        db,
        current_caregiver,
    )

    patient = (
        db.query(Patient)
        .filter(
            Patient.id == initial_match_request.patient_id
        )
        .with_for_update()
        .first()
    )

    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="매칭 요청의 환자를 찾을 수 없습니다.",
        )

    patient_match_requests = (
        db.query(CaregiverMatchRequest)
        .filter(
            CaregiverMatchRequest.patient_id == patient.id
        )
        .order_by(CaregiverMatchRequest.id)
        .with_for_update()
        .all()
    )

    match_request = next(
        (
            item
            for item in patient_match_requests
            if item.id == request_id
            and item.caregiver_id == current_caregiver.id
        ),
        None,
    )

    if match_request is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="매칭 요청을 찾을 수 없습니다.",
        )

    if (
        match_request.status
        != CaregiverMatchRequestStatus.PENDING.value
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="이미 처리된 매칭 요청입니다.",
        )

    response_message = normalize_optional_message(
        response_in.response_message
    )
    responded_at = datetime.now(timezone.utc)

    if (
        response_in.decision
        == CaregiverMatchResponseDecision.ACCEPTED
    ):
        existing_accepted_request = next(
            (
                item
                for item in patient_match_requests
                if item.id != match_request.id
                and item.status
                == CaregiverMatchRequestStatus.ACCEPTED.value
            ),
            None,
        )

        if existing_accepted_request is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="이미 다른 간병인과 매칭이 완료된 환자입니다.",
            )

        match_request.status = (
            CaregiverMatchRequestStatus.ACCEPTED.value
        )
        patient.care_status = "MATCHED"

        for other_request in patient_match_requests:
            if (
                other_request.id != match_request.id
                and other_request.status
                == CaregiverMatchRequestStatus.PENDING.value
            ):
                other_request.status = (
                    CaregiverMatchRequestStatus.CANCELED.value
                )

    else:
        match_request.status = (
            CaregiverMatchRequestStatus.REJECTED.value
        )

        has_accepted_request = any(
            item.id != match_request.id
            and item.status
            == CaregiverMatchRequestStatus.ACCEPTED.value
            for item in patient_match_requests
        )

        has_other_pending_request = any(
            item.id != match_request.id
            and item.status
            == CaregiverMatchRequestStatus.PENDING.value
            for item in patient_match_requests
        )

        if has_accepted_request:
            patient.care_status = "MATCHED"
        elif has_other_pending_request:
            patient.care_status = "MATCHING"
        else:
            patient.care_status = "REGISTERED"

    match_request.response_message = response_message
    match_request.responded_at = responded_at

    try:
        db.commit()
        db.refresh(match_request)
    except IntegrityError as error:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="매칭 요청 처리 중 상태 충돌이 발생했습니다.",
        ) from error

    return match_request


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

    request_message = normalize_optional_message(
        request_in.request_message
    )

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