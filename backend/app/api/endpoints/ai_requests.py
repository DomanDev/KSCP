from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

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

    active_request = (
        db.query(AIRequest)
        .filter(
            AIRequest.survey_response_id == response_id,
            AIRequest.status == AIRequestStatus.REQUESTED.value,
        )
        .first()
    )

    if active_request is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "An active AI report request already exists "
                "for this survey response."
            ),
        )

    # 2. openAI 호출 없이 껍데기 PENDING 리포트만 생성
    duplicate_report = AIReportService.get_duplicate_blocking_report(db, response_id)
    if duplicate_report is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An active AI report request already exists for this survey response.",
        )

    try:
        report = AIReportService.create_pending_report_from_response(
            db,
            response_id,
        )

        # report.id가 확정되도록 먼저 flush한다.
        db.flush()

        ai_req_log = AIRequest(
            user_id=current_user.id,
            survey_response_id=survey_response.id,
            ai_report_id=report.id,
            status=AIRequestStatus.REQUESTED.value,
        )
        db.add(ai_req_log)

        db.commit()

    except ValueError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Survey response not found.",
        )

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "An active AI report request already exists "
                "for this survey response."
            ),
        )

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