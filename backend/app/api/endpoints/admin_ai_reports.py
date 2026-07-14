from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.ai_report import AIReportGenerationStatus
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.models.user import User
from app.schemas.ai_report import AIReportAdminDetail, AIReportAdminRead, AIReportAdminSummary
from app.services.ai_provider import AIProvider
from app.services.ai_provider_factory import (
    AIProviderConfigurationError,
    get_configured_ai_provider,
)
from app.models.ai_request import AIRequest, AIRequestStatus
from app.services.ai_report_service import AIReportService
from app.services.audit_service import AuditService

router = APIRouter()


def get_ai_provider() -> AIProvider:
    try:
        # provider 선택은 endpoint가 아니라 factory에 모아 OpenAI/Snowflake 교체 범위를 좁힌다.
        return get_configured_ai_provider()
    except AIProviderConfigurationError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="AI provider is not configured.",
        )
    


@router.get("", response_model=list[AIReportAdminSummary])
def list_ai_reports(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    generation_status: AIReportGenerationStatus | None = None,
    user_id: UUID | None = None,
    survey_response_id: UUID | None = None,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> list[AIReportAdminSummary]:
    reports = AIReportService.list_reports(
        db,
        skip=skip,
        limit=limit,
        generation_status=generation_status,
        user_id=user_id,
        survey_response_id=survey_response_id,
    )
    return [AIReportAdminSummary.model_validate(report) for report in reports]


@router.post(
    "/from-response/{response_id}",
    response_model=AIReportAdminRead,
    status_code=status.HTTP_201_CREATED,
)
def create_pending_ai_report_from_response(
    response_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> AIReportAdminRead:
    #보호자가 이미 요청한 대기실(REQUESTED)에 존재하는지 크로스 체크 가드
    already_requested = db.query(AIRequest).filter(
        AIRequest.survey_response_id == response_id,
        AIRequest.status == AIRequestStatus.REQUESTED.value
    ).first()
    
    if already_requested:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This survey response already has an active caregiver request pending admin approval."
        )
    duplicate_report = AIReportService.get_duplicate_blocking_report(db, response_id)
    if duplicate_report is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An active AI report already exists for this survey response.",
        )

    try:
        report = AIReportService.create_pending_report_from_response(db, response_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Survey response not found.",
        )

    db.commit()
    db.refresh(report)
    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=AuditLogAction.ADMIN_CREATED_AI_REPORT,
        target_type=AuditTargetType.AI_REPORT,
        target_id=report.id,
        target_user_id=report.user_id,
        metadata={
            "endpoint": "create_ai_report_from_response",
            "success": True,
            "ai_report_id": report.id,
            "survey_response_id": report.survey_response_id,
        },
        request=request,
    )
    return AIReportAdminRead.model_validate(report)


@router.post(
    "/{report_id}/generate",
    response_model=AIReportAdminDetail,
)
def generate_ai_report(
    report_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
    provider: AIProvider = Depends(get_ai_provider),
) -> AIReportAdminDetail:
    report = AIReportService.get_report_by_id(
        db,
        report_id,
    )

    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="AI report not found.",
        )

    ai_request = (
        db.query(AIRequest)
        .filter(
            AIRequest.ai_report_id == report.id,
        )
        .one_or_none()
    )

    if (
        ai_request is not None
        and ai_request.status
        != AIRequestStatus.APPROVED.value
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "AI request must be approved "
                "before generation."
            ),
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

    status_before = report.generation_status

    report = AIReportService.generate_report_with_provider(
        db=db,
        report_id=report_id,
        provider=provider,
    )

    db.commit()
    db.refresh(report)

    metadata = {
        "endpoint": "trigger_ai_generation",
        "success": (
            report.generation_status
            == AIReportGenerationStatus.GENERATED.value
        ),
        "status_before": status_before,
        "status_after": report.generation_status,
        "ai_report_id": report.id,
    }

    if (
        report.generation_status
        == AIReportGenerationStatus.FAILED.value
    ):
        metadata["safe_failure_category"] = (
            "ai_generation_failed"
        )

    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=(
            AuditLogAction.ADMIN_TRIGGERED_AI_GENERATION
        ),
        target_type=AuditTargetType.AI_REPORT,
        target_id=report.id,
        target_user_id=report.user_id,
        metadata=metadata,
        request=request,
    )

    return AIReportAdminDetail.model_validate(report)

@router.get("/{report_id}", response_model=AIReportAdminDetail)
def get_ai_report_detail(
    report_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> AIReportAdminDetail:
    report = AIReportService.get_report_by_id(db, report_id)
    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="AI report not found.",
        )
    
    ai_request = (
        db.query(AIRequest)
        .filter(
            AIRequest.ai_report_id == report_id,
        )
        .one_or_none()
    )

    # 관리자가 직접 생성한 리포트에는 AIRequest가 없을 수 있다.
    # 보호자가 요청한 리포트는 반드시 1차 승인 후 생성한다.
    if (
        ai_request is not None
        and ai_request.status
        != AIRequestStatus.APPROVED.value
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "AI request must be approved "
                "before generation."
            ),
        )
    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=AuditLogAction.ADMIN_VIEWED_AI_REPORT,
        target_type=AuditTargetType.AI_REPORT,
        target_id=report.id,
        target_user_id=report.user_id,
        metadata={
            "endpoint": "get_admin_ai_report",
            "success": True,
            "ai_report_id": report.id,
            "survey_response_id": report.survey_response_id,
        },
        request=request,
    )
    return AIReportAdminDetail.model_validate(report)
