from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_active_user
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.models.user import User
from app.models.survey import SurveyResponse
from app.models.ai_request import AIRequest, AIRequestStatus
from app.services.ai_report_service import AIReportService
from app.services.audit_service import AuditService

router = APIRouter()


@router.post(
    "/from-response/{response_id}",
    status_code=status.HTTP_201_CREATED,
)
def create_ai_request(
    response_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_active_user),
):
    # 1. 설문 응답이 존재하는지 및 본인 소유인지 검증
    survey_response = (
        db.query(SurveyResponse)
        .filter(
            SurveyResponse.id == response_id,
            SurveyResponse.user_id == current_user.id,
        )
        .first()
    )

    if survey_response is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Survey response not found.",
        )

    # 2. openAI 호출 없이 껍데기 PENDING 리포트만 생성
    duplicate_report = AIReportService.get_duplicate_blocking_report(db, response_id)
    if duplicate_report is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An active AI report request already exists for this survey response.",
        )

    try:
        # request_ai_generation 대신 껍데기만 만드는 서비스 함수
        report = AIReportService.create_pending_report_from_response(db, response_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Survey response not found.",
        )

    # 3. ai_requests 테이블에도 생성 요청 상태(REQUESTED) 로그 기록 생성
    ai_req_log = AIRequest(
        user_id=current_user.id,
        survey_response_id=survey_response.id,
        status=AIRequestStatus.REQUESTED.value,  # 승인 대기 상태로 진입
    )
    db.add(ai_req_log)

    # 트랜잭션 커밋 및 리프레시
    db.commit()
    db.refresh(report)

    # 4. Audit 기록 
    AuditService.create_audit_log(
        db,
        actor_user_id=current_user.id,
        actor_role=AuditActorRole.USER,
        action=AuditLogAction.USER_REQUESTED_AI_REPORT,
        target_type=AuditTargetType.AI_REPORT,
        target_id=report.id,
        target_user_id=current_user.id,
        metadata={
            "endpoint": "create_ai_request",
            "success": True,
            "ai_report_id": report.id,
            "survey_response_id": report.survey_response_id,
        },
        request=request,
    )

    return report