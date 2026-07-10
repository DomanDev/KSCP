from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_guardian
from app.models.patient import Patient
from app.models.user import User
from app.schemas.patient import PatientCreate, PatientRead, PatientUpdate

router = APIRouter()

DELETABLE_CARE_STATUSES = {"REGISTERED"}

PATIENT_DELETE_BLOCKED_MESSAGE = (
    "케어 기록 또는 간병인 매칭이 진행 중인 환자는 삭제할 수 없습니다."
)


def get_patient_or_404(
    patient_id: UUID,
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
            detail="Patient not found.",
        )

    return patient


def ensure_patient_can_be_deleted(patient: Patient) -> None:
    if patient.care_status not in DELETABLE_CARE_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=PATIENT_DELETE_BLOCKED_MESSAGE,
        )


@router.post("/", response_model=PatientRead, status_code=status.HTTP_201_CREATED)
def create_patient(
    patient_in: PatientCreate,
    db: Session = Depends(get_db),
    current_guardian: User = Depends(require_guardian),
) -> Patient:
    patient = Patient(
        guardian_id=current_guardian.id,
        name=patient_in.name,
        birth_date=patient_in.birth_date,
        gender=patient_in.gender,
        relation=patient_in.relation,
        phone=patient_in.phone,
        diagnosis=patient_in.diagnosis,
        cognitive_status=patient_in.cognitive_status,
        mobility_status=patient_in.mobility_status,
        address=patient_in.address,
        memo=patient_in.memo,
        profile=patient_in.profile,
    )

    db.add(patient)
    db.commit()
    db.refresh(patient)

    return patient


@router.get("/", response_model=list[PatientRead])
def list_my_patients(
    db: Session = Depends(get_db),
    current_guardian: User = Depends(require_guardian),
) -> list[Patient]:
    return (
        db.query(Patient)
        .filter(Patient.guardian_id == current_guardian.id)
        .order_by(Patient.created_at.desc())
        .all()
    )


@router.get("/{patient_id}", response_model=PatientRead)
def get_my_patient(
    patient_id: UUID,
    db: Session = Depends(get_db),
    current_guardian: User = Depends(require_guardian),
) -> Patient:
    return get_patient_or_404(patient_id, db, current_guardian)


@router.patch("/{patient_id}", response_model=PatientRead)
def update_my_patient(
    patient_id: UUID,
    patient_in: PatientUpdate,
    db: Session = Depends(get_db),
    current_guardian: User = Depends(require_guardian),
) -> Patient:
    patient = get_patient_or_404(patient_id, db, current_guardian)

    update_data = patient_in.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        setattr(patient, field, value)

    db.commit()
    db.refresh(patient)

    return patient


@router.delete("/{patient_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_patient(
    patient_id: UUID,
    db: Session = Depends(get_db),
    current_guardian: User = Depends(require_guardian),
) -> None:
    patient = get_patient_or_404(patient_id, db, current_guardian)

    ensure_patient_can_be_deleted(patient)

    db.delete(patient)
    db.commit()
