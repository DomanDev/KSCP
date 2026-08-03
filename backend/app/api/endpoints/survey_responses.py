from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    status,
)
from sqlalchemy.orm import Session

from app.api.deps import (
    get_db,
    require_guardian,
)
from app.models.audit_log import (
    AuditActorRole,
    AuditLogAction,
    AuditTargetType,
)
from app.models.patient import Patient
from app.models.user import User
from app.schemas.patient import (
    PatientRead,
)
from app.schemas.survey import (
    PatientSurveyDetailRead,
    PatientSurveyUpdate,
    SurveyResponseCreate,
    SurveyResponseRead,
    SurveyResponseSummary,
)
from app.services.audit_service import (
    AuditService,
)
from app.services.survey_service import (
    SurveyService,
)


router = APIRouter()


def build_patient_survey_detail(
    db: Session,
    *,
    patient: Patient,
    response,
) -> PatientSurveyDetailRead:
    block_reason = (
        SurveyService
        .get_edit_block_reason(
            db,
            response_id=response.id,
        )
    )

    return PatientSurveyDetailRead(
        patient=(
            PatientRead
            .model_validate(patient)
        ),
        survey_response=(
            SurveyResponseRead
            .model_validate(response)
        ),
        can_edit=(
            block_reason is None
        ),
        edit_block_reason=(
            block_reason
        ),
    )


@router.post(
    "",
    response_model=(
        SurveyResponseRead
    ),
    status_code=(
        status.HTTP_201_CREATED
    ),
)
def submit_survey_response(
    response_in:
        SurveyResponseCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_guardian
    ),
) -> SurveyResponseRead:
    survey = (
        SurveyService
        .get_active_survey_by_id(
            db,
            response_in.survey_id,
        )
    )

    if survey is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail=(
                "Active survey not found."
            ),
        )

    questions = (
        SurveyService
        .get_ordered_questions(
            db,
            survey.id,
        )
    )

    validation_errors = (
        SurveyService
        .validate_answers(
            questions,
            response_in.answers,
        )
    )

    if validation_errors:
        raise HTTPException(
            status_code=(
                status.HTTP_400_BAD_REQUEST
            ),
            detail={
                "message": (
                    "Invalid survey answers."
                ),
                "errors": (
                    validation_errors
                ),
            },
        )

    patient = (
        db.query(Patient)
        .filter(
            Patient.id
            == response_in.patient_id,
            Patient.guardian_id
            == current_user.id,
        )
        .first()
    )

    if patient is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail="Patient not found.",
        )

    response = (
        SurveyService
        .create_or_update_response(
            db,
            current_user,
            response_in,
        )
    )

    db.commit()
    db.refresh(response)

    AuditService.create_audit_log(
        db,
        actor_user_id=(
            current_user.id
        ),
        actor_role=(
            AuditActorRole.USER
        ),
        action=(
            AuditLogAction
            .SURVEY_RESPONSE_SUBMITTED
        ),
        target_type=(
            AuditTargetType
            .SURVEY_RESPONSE
        ),
        target_id=response.id,
        target_user_id=(
            current_user.id
        ),
        metadata={
            "endpoint": (
                "submit_survey_response"
            ),
            "success": True,
            "survey_response_id": (
                response.id
            ),
            "count": len(
                response_in.answers
            ),
        },
        request=request,
    )

    return (
        SurveyResponseRead
        .model_validate(response)
    )


@router.get(
    "/me",
    response_model=list[
        SurveyResponseSummary
    ],
)
def get_my_survey_responses(
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_guardian
    ),
) -> list[
    SurveyResponseSummary
]:
    responses = (
        SurveyService
        .get_my_responses(
            db,
            current_user,
        )
    )

    return [
        SurveyResponseSummary
        .model_validate(response)
        for response in responses
    ]


@router.get(
    "/patients/{patient_id}",
    response_model=(
        PatientSurveyDetailRead
    ),
)
def get_my_patient_survey(
    patient_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_guardian
    ),
) -> PatientSurveyDetailRead:
    row = (
        SurveyService
        .get_my_patient_survey_row(
            db,
            current_user=(
                current_user
            ),
            patient_id=patient_id,
        )
    )

    if row is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail=(
                "Patient survey not found."
            ),
        )

    response, patient = row

    return build_patient_survey_detail(
        db,
        patient=patient,
        response=response,
    )


@router.patch(
    "/{response_id}",
    response_model=(
        PatientSurveyDetailRead
    ),
)
def update_my_patient_survey(
    response_id: UUID,
    update_in:
        PatientSurveyUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_guardian
    ),
) -> PatientSurveyDetailRead:
    row = (
        SurveyService
        .get_my_response_patient_row_for_update(
            db,
            current_user=(
                current_user
            ),
            response_id=response_id,
        )
    )

    if row is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail=(
                "Survey response not found."
            ),
        )

    response, patient = row

    block_reason = (
        SurveyService
        .get_edit_block_reason(
            db,
            response_id=response.id,
        )
    )

    if block_reason is not None:
        raise HTTPException(
            status_code=(
                status.HTTP_409_CONFLICT
            ),
            detail=block_reason,
        )

    survey = (
        SurveyService
        .get_survey_by_id(
            db,
            response.survey_id,
        )
    )

    if survey is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail="Survey not found.",
        )

    questions = (
        SurveyService
        .get_ordered_questions(
            db,
            survey.id,
        )
    )

    validation_errors = (
        SurveyService
        .validate_answers(
            questions,
            update_in.answers,
        )
    )

    if validation_errors:
        raise HTTPException(
            status_code=(
                status.HTTP_400_BAD_REQUEST
            ),
            detail={
                "message": (
                    "Invalid survey answers."
                ),
                "errors": (
                    validation_errors
                ),
            },
        )

    try:
        SurveyService.apply_patient_survey_update(
            patient=patient,
            response=response,
            update_in=update_in,
        )

        db.commit()

        db.refresh(patient)
        db.refresh(response)

    except Exception:
        db.rollback()
        raise

    AuditService.create_audit_log(
        db,
        actor_user_id=(
            current_user.id
        ),
        actor_role=(
            AuditActorRole.USER
        ),
        action=(
            AuditLogAction
            .SURVEY_RESPONSE_SUBMITTED
        ),
        target_type=(
            AuditTargetType
            .SURVEY_RESPONSE
        ),
        target_id=response.id,
        target_user_id=(
            current_user.id
        ),
        metadata={
            "endpoint": (
                "update_patient_"
                "survey_response"
            ),
            "success": True,
            "survey_response_id": (
                response.id
            ),
            "count": len(
                update_in.answers
            ),
        },
        request=request,
    )

    return PatientSurveyDetailRead(
        patient=(
            PatientRead
            .model_validate(patient)
        ),
        survey_response=(
            SurveyResponseRead
            .model_validate(response)
        ),
        can_edit=True,
        edit_block_reason=None,
    )


@router.get(
    "/{response_id}",
    response_model=(
        SurveyResponseRead
    ),
)
def get_my_survey_response(
    response_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_guardian
    ),
) -> SurveyResponseRead:
    response = (
        SurveyService
        .get_my_response_by_id(
            db,
            current_user,
            response_id,
        )
    )

    if response is None:
        raise HTTPException(
            status_code=(
                status.HTTP_404_NOT_FOUND
            ),
            detail=(
                "Survey response not found."
            ),
        )

    return (
        SurveyResponseRead
        .model_validate(response)
    )