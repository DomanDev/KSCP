from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status,
)
from sqlalchemy.orm import Session

from app.api.deps import (
    get_db,
    require_guardian,
)
from app.models.user import User
from app.schemas.patient_registration_draft import (
    PatientRegistrationDraftRead,
    PatientRegistrationDraftUpsert,
)
from app.services.patient_registration_draft_service import (
    PatientRegistrationDraftService,
)


router = APIRouter()


DRAFT_NOT_FOUND_MESSAGE = (
    "Patient registration draft "
    "not found."
)


@router.get(
    "/me",
    response_model=(
        PatientRegistrationDraftRead
    ),
)
def get_my_patient_registration_draft(
    db: Session = Depends(get_db),
    current_guardian: User = Depends(
        require_guardian
    ),
) -> PatientRegistrationDraftRead:
    draft = (
        PatientRegistrationDraftService
        .get_my_draft(
            db,
            current_guardian,
        )
    )

    if draft is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail=(
                DRAFT_NOT_FOUND_MESSAGE
            ),
        )

    return (
        PatientRegistrationDraftRead
        .model_validate(draft)
    )


@router.put(
    "/me",
    response_model=(
        PatientRegistrationDraftRead
    ),
)
def upsert_my_patient_registration_draft(
    draft_in:
        PatientRegistrationDraftUpsert,
    db: Session = Depends(get_db),
    current_guardian: User = Depends(
        require_guardian
    ),
) -> PatientRegistrationDraftRead:
    draft = (
        PatientRegistrationDraftService
        .upsert_my_draft(
            db,
            current_guardian=(
                current_guardian
            ),
            payload=draft_in,
        )
    )

    db.commit()
    db.refresh(draft)

    return (
        PatientRegistrationDraftRead
        .model_validate(draft)
    )


@router.delete(
    "/me",
    status_code=(
        status.HTTP_204_NO_CONTENT
    ),
)
def delete_my_patient_registration_draft(
    db: Session = Depends(get_db),
    current_guardian: User = Depends(
        require_guardian
    ),
) -> None:
    deleted = (
        PatientRegistrationDraftService
        .delete_my_draft(
            db,
            current_guardian,
        )
    )

    if not deleted:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail=(
                DRAFT_NOT_FOUND_MESSAGE
            ),
        )

    db.commit()