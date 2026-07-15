from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.api.deps import get_db, require_guardian
from app.schemas.ai_request import AIRequestRead
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.models.user import User
from app.models.survey import SurveyResponse
from app.models.ai_request import AIRequest, AIRequestStatus
from app.services.ai_report_service import AIReportService
from app.services.audit_service import AuditService

router = APIRouter()


@router.post(
    "/from-response/{response_id}",
    response_model=AIRequestRead,
    status_code=status.HTTP_201_CREATED,
)
def create_ai_request(
    response_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_guardian),
) -> AIRequestRead:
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
            AIRequest.status.in_(
                [
                    AIRequestStatus.REQUESTED.value,
                    AIRequestStatus.APPROVED.value,
                ]
            ),
        )
        .first()
    )

    if active_request is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "An active AI generation request already exists "
                "for this survey response."
            ),
        )

    duplicate_report = (
        AIReportService.get_duplicate_blocking_report(
            db,
            response_id,
        )
    )

    if duplicate_report is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "An AI report is already pending or generating "
                "for this survey response."
            ),
        )

    try:
        report = (
            AIReportService.create_pending_report_from_response(
                db,
                response_id,
            )
        )

        # report.id를 AIRequest에 넣기 전에 UUID를 생성합니다.
        db.flush()

        ai_request = AIRequest(
            user_id=current_user.id,
            survey_response_id=survey_response.id,
            ai_report_id=report.id,
            status=AIRequestStatus.REQUESTED.value,
        )

        db.add(ai_request)
        db.commit()
        db.refresh(ai_request)

    except ValueError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Survey response not found.",
        )

    except IntegrityError:
        db.rollback()

        # 동시에 같은 요청이 들어온 경우 DB 제약조건이 최종적으로 차단합니다.
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "An active AI generation request already exists "
                "for this survey response."
            ),
        )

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
            "ai_request_id": ai_request.id,
            "ai_report_id": report.id,
            "survey_response_id": survey_response.id,
        },
        request=request,
    )

    return AIRequestRead.model_validate(ai_request)

@router.get(
    "/me",
    response_model=list[AIRequestRead],
)
def list_my_ai_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_guardian),
) -> list[AIRequestRead]:
    requests = (
        db.query(AIRequest)
        .filter(AIRequest.user_id == current_user.id)
        .order_by(
            AIRequest.created_at.desc(),
            AIRequest.id.desc(),
        )
        .all()
    )

    return [
        AIRequestRead.model_validate(ai_request)
        for ai_request in requests
    ]