from datetime import datetime, timezone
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
from app.services.ai_approval_service import AIApprovalService
from app.services.ai_provider import AIProvider
from app.services.ai_provider_factory import (
    AIProviderConfigurationError,
    get_configured_ai_provider,
)
from app.services.ai_report_service import AIReportService
from app.services.audit_service import AuditService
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

    if ai_request.status != AIRequestStatus.REQUESTED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only REQUESTED AI requests can be approved.",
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

    # 요청과 보고서가 같은 설문 응답에서 만들어졌는지 재검증합니다.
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
            detail="Only PENDING AI reports can be generated.",
        )

    try:
        # 내부적으로 1차 승인 상태를 먼저 기록합니다.
        ai_request.status = AIRequestStatus.APPROVED.value
        ai_request.approved_by = current_admin.id
        ai_request.approved_at = datetime.now(timezone.utc)

        db.flush()

        # 승인된 요청에 연결된 보고서만 생성합니다.
        report = AIReportService.generate_report_with_provider(
            db=db,
            report_id=report.id,
            provider=provider,
        )

        db.commit()
        db.refresh(ai_request)
        db.refresh(report)

    except Exception:
        db.rollback()
        raise

    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=AuditLogAction.ADMIN_TRIGGERED_AI_GENERATION,
        target_type=AuditTargetType.AI_REPORT,
        target_id=report.id,
        target_user_id=report.user_id,
        metadata={
            "endpoint": "approve_and_generate_ai_report",
            "success": (
                report.generation_status
                == AIReportGenerationStatus.GENERATED.value
            ),
            "status_before": AIRequestStatus.REQUESTED.value,
            "status_after": ai_request.status,
            "ai_report_id": report.id,
            "survey_response_id": report.survey_response_id,
        },
        request=request,
    )

    return AIApproveAndGenerateRead(
        ai_request=AIRequestRead.model_validate(ai_request),
        ai_report=AIReportAdminDetail.model_validate(report),
    )