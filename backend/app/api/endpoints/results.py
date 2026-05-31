from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_active_user
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.models.report_revision import ReportRevision
from app.models.user import User
from app.schemas.result import UserResultRead, UserResultSummary
from app.services.audit_service import AuditService
from app.services.result_service import ResultService

router = APIRouter()


def _to_user_result(revision: ReportRevision) -> UserResultRead:
    # user-facing result는 승인된 ReportRevision.revised_result만 노출한다.
    return UserResultRead(
        id=revision.id,
        survey_response_id=revision.survey_response_id,
        ai_report_id=revision.ai_report_id,
        result=revision.revised_result or {},
        approved_at=revision.approved_at,
        created_at=revision.created_at,
        updated_at=revision.updated_at,
    )


@router.get("/me", response_model=list[UserResultSummary])
def get_my_results(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_active_user),
) -> list[UserResultSummary]:
    # ADMIN token으로 호출해도 admin lookup이 아니며 current_user.id 기준으로만 필터링한다.
    revisions = ResultService.list_approved_results_for_user(db, current_user.id)
    return [_to_user_result(revision) for revision in revisions]


@router.get("/{result_id}", response_model=UserResultRead)
def get_my_result(
    result_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_active_user),
) -> UserResultRead:
    revision = ResultService.get_approved_result_for_user(
        db,
        current_user.id,
        result_id,
    )
    # 존재하지 않음과 소유권 실패를 모두 404로 처리해 다른 사용자의 result 존재를 숨긴다.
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
