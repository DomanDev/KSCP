from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_guardian
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.models.report_revision import ReportRevision
from app.models.user import User
from app.schemas.result import UserResultRead, UserResultSummary
from app.services.audit_service import AuditService
from app.services.result_service import ResultService

router = APIRouter()


def _to_user_result(
    revision: ReportRevision,
) -> UserResultRead:
    """
    최종 승인된 ReportRevision을
    보호자용 케어 스케줄 응답으로 변환합니다.
    """

    survey_response = revision.survey_response

    patient = (
        survey_response.patient
        if survey_response is not None
        else None
    )

    # AIRequest가 존재하면 그때 선택된 스케줄 유형을 그대로 전달
    schedule_type_ids = (
        revision.ai_request.schedule_type_ids
        if revision.ai_request is not None
        else []
    )

    return UserResultRead(
        id=revision.id,

        patient_id=(
            patient.id
            if patient is not None
            else None
        ),
        patient_name=(
            patient.name
            if patient is not None
            else None
        ),

        survey_response_id=revision.survey_response_id,
        ai_report_id=revision.ai_report_id,

        schedule_type_ids=schedule_type_ids,

        result=revision.revised_result or {},

        approved_at=revision.approved_at,
        created_at=revision.created_at,
        updated_at=revision.updated_at,
    )


@router.get("/me", response_model=list[UserResultSummary])
def get_my_results(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_guardian),
) -> list[UserResultSummary]:
    revisions = ResultService.list_approved_results_for_user(
        db,
        current_user.id,
    )

    return [
        _to_user_result(revision)
        for revision in revisions
    ]

@router.get("/{result_id}", response_model=UserResultRead)
def get_my_result(
    result_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_guardian),
) -> UserResultRead:
    revision = ResultService.get_approved_result_for_user(
        db,
        current_user.id,
        result_id,
    )

    if revision is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Result not found.",
        )

    AuditService.create_audit_log(
        db,
        actor_user_id=current_user.id,
        actor_role=AuditActorRole.USER,
        action=AuditLogAction.USER_VIEWED_FINAL_RESULT,
        target_type=AuditTargetType.FINAL_RESULT,
        target_id=revision.id,
        target_user_id=current_user.id,
        metadata={
            "endpoint": "get_final_result",
            "success": True,
            "result_id": revision.id,
            "report_revision_id": revision.id,
        },
        request=request,
    )

    return _to_user_result(revision)