from datetime import datetime, timezone
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Request,
    Response,
    status,
)
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.ai_report import AIReportGenerationStatus
from app.models.ai_request import AIRequest, AIRequestStatus
from app.models.audit_log import (
    AuditActorRole,
    AuditLogAction,
    AuditTargetType,
)
from app.models.user import User
from app.schemas.ai_report import AIApprovalAdminSummary
from app.schemas.ai_request import (
    AIApproveAndGenerateRead,
    AIRequestRead,
)
from app.services.ai_approval_service import (
    AIApprovalDeleteConflictError,
    AIApprovalNotFoundError,
    AIApprovalService,
)
from app.services.ai_provider import AIProvider
from app.services.ai_provider_factory import (
    AIProviderConfigurationError,
    get_configured_ai_provider,
)
from app.services.ai_report_service import AIReportService
from app.services.audit_service import AuditService
from app.services.operational_event_service import OperationalEventService
from app.services.report_revision_service import (
    ReportRevisionService,
)
from app.schemas.ai_report import (
    AIApprovalAdminSummary,
    AIReportAdminDetail,
)

router = APIRouter()

@router.get("", response_model=list[AIApprovalAdminSummary])
def list_ai_approval_items(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    generation_status: AIReportGenerationStatus | None = None,
    status: AIRequestStatus | None = None,
    user_id: UUID | None = None,
    survey_response_id: UUID | None = None,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> list[AIApprovalAdminSummary]:
    return AIApprovalService.list_approval_items(
        db,
        skip=skip,
        limit=limit,
        generation_status=generation_status,
        status=status,
        user_id=user_id,
        survey_response_id=survey_response_id,
    )


@router.delete(
    "/{request_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_failed_or_rejected_ai_request(
    request_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> Response:
    try:
        deleted = AIApprovalService.delete_failed_or_rejected_request(
            db,
            request_id,
        )
    except AIApprovalNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="AI request not found.",
        )
    except AIApprovalDeleteConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )

    # 삭제된 내용 대신 식별자와 상태만 남겨 민감한 AI 결과가 audit에 유입되지 않게 한다.
    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=AuditLogAction.ADMIN_DELETED_AI_REQUEST,
        target_type=AuditTargetType.AI_REPORT,
        target_id=deleted.ai_report_id,
        target_user_id=deleted.target_user_id,
        metadata={
            "endpoint": "delete_failed_or_rejected_ai_request",
            "success": True,
            "status_before": deleted.status_before,
            "status_after": "DELETED",
            "safe_failure_category": (
                deleted.safe_failure_category
            ),
            "ai_request_id": deleted.ai_request_id,
            "ai_report_id": deleted.ai_report_id,
            "survey_response_id": deleted.survey_response_id,
        },
        request=request,
    )

    return Response(status_code=status.HTTP_204_NO_CONTENT)


def get_ai_provider() -> AIProvider:
    try:
        return get_configured_ai_provider()
    except AIProviderConfigurationError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="AI provider is not configured.",
        )
    
@router.post(
    "/{request_id}/approve-and-generate",
    response_model=AIApproveAndGenerateRead,
)
def approve_and_generate_ai_report(
    request_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
    provider: AIProvider = Depends(get_ai_provider),
) -> AIApproveAndGenerateRead:
    ai_request = (
        db.query(AIRequest)
        .filter(AIRequest.id == request_id)
        .with_for_update()
        .first()
    )

    if ai_request is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="AI request not found.",
        )

    if (
        ai_request.status
        != AIRequestStatus.REQUESTED.value
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Only REQUESTED AI requests "
                "can be approved."
            ),
        )

    report = AIReportService.get_report_by_id(
        db,
        ai_request.ai_report_id,
    )

    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Linked AI report not found.",
        )

    if (
        report.survey_response_id
        != ai_request.survey_response_id
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="AI request and report do not match.",
        )

    if (
        report.generation_status
        != AIReportGenerationStatus.PENDING.value
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Only PENDING AI reports "
                "can be generated."
            ),
        )

    revision = None
    status_before = ai_request.status

    try:
        now = datetime.now(timezone.utc)

        # 보호자의 요청을 관리자가 1차 승인합니다.
        ai_request.status = (
            AIRequestStatus.APPROVED.value
        )
        ai_request.approved_by = current_admin.id
        ai_request.approved_at = now

        db.flush()

        # 승인된 요청에 연결된 AI 보고서를 생성합니다.
        report = (
            AIReportService.generate_report_with_provider(
                db=db,
                report_id=report.id,
                provider=provider,
            )
        )

        # AI 생성에 성공한 경우에만 관리자 검토 초안을
        # 자동으로 생성합니다.
        if (
            report.generation_status
            == AIReportGenerationStatus.GENERATED.value
        ):
            revision = (
                ReportRevisionService
                .create_revision_from_report(
                    db,
                    report.id,
                    reviewed_by=current_admin.id,
                )
            )

            db.flush()

        db.commit()

        db.refresh(ai_request)
        db.refresh(report)

        if revision is not None:
            db.refresh(revision)

    except Exception:
        db.rollback()
        raise

    OperationalEventService.track_ai_generation_outcome_safely(
        db,
        ai_report_id=report.id,
        survey_response_id=report.survey_response_id,
        target_user_id=report.user_id,
        generated=(
            report.generation_status
            == AIReportGenerationStatus.GENERATED.value
        ),
        safe_error_message=report.error_message,
        actor_user_id=current_admin.id,
        request_id=request.headers.get("x-request-id"),
    )

    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=(
            AuditLogAction
            .ADMIN_TRIGGERED_AI_GENERATION
        ),
        target_type=AuditTargetType.AI_REPORT,
        target_id=report.id,
        target_user_id=report.user_id,
        metadata={
            "endpoint": (
                "approve_and_generate_ai_report"
            ),
            "success": (
                report.generation_status
                == AIReportGenerationStatus
                .GENERATED.value
            ),
            "status_before": status_before,
            "status_after": ai_request.status,
            "ai_report_id": report.id,
            "survey_response_id": (
                report.survey_response_id
            ),
        },
        request=request,
    )

    if revision is not None:
        AuditService.create_audit_log(
            db,
            actor_user_id=current_admin.id,
            actor_role=AuditActorRole.ADMIN,
            action=(
                AuditLogAction
                .ADMIN_CREATED_REPORT_REVISION
            ),
            target_type=(
                AuditTargetType.REPORT_REVISION
            ),
            target_id=revision.id,
            target_user_id=revision.user_id,
            metadata={
                "endpoint": (
                    "approve_and_generate_ai_report"
                ),
                "success": True,
                "status_after": (
                    revision.review_status
                ),
                "ai_report_id": revision.ai_report_id,
                "survey_response_id": (
                    revision.survey_response_id
                ),
                "report_revision_id": revision.id,
            },
            request=request,
        )

    return AIApproveAndGenerateRead(
        ai_request=AIRequestRead.model_validate(
            ai_request
        ),
        ai_report=AIReportAdminDetail.model_validate(
            report
        ),
    )
