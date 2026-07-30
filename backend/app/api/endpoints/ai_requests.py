import logging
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
from app.models.in_app_notification import (
    InAppNotificationCategory,
    InAppNotificationPriority,
    InAppNotificationType,
)
from app.models.patient import Patient
from app.services.in_app_notification_service import (
    InAppNotificationService,
)

router = APIRouter()

logger = logging.getLogger(__name__)


def _record_ai_request_failure(
    db: Session,
    *,
    request: Request,
    current_user: User,
    response_id: UUID,
    failure_category: str,
) -> None:
    AuditService.create_audit_log(
        db,
        actor_user_id=current_user.id,
        actor_role=AuditActorRole.USER,
        action=(
            AuditLogAction
            .AI_GENERATION_FAILED
        ),
        target_type=(
            AuditTargetType
            .SURVEY_RESPONSE
        ),
        target_id=response_id,
        target_user_id=current_user.id,
        metadata={
            "endpoint": (
                "create_ai_request"
            ),
            "success": False,
            "safe_failure_category": (
                failure_category
            ),
            "survey_response_id": (
                response_id
            ),
        },
        request=request,
    )
    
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
            SurveyResponse.id
            == response_id,
            SurveyResponse.user_id
            == current_user.id,
        )
        .with_for_update()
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
        db.flush()

        patient = db.get(
            Patient,
            survey_response.patient_id,
        )

        patient_name = (
            patient.name
            if patient is not None
            else "환자"
        )

        (
            InAppNotificationService
            .create_for_active_admins(
                db,
                actor_user_id=(
                    current_user.id
                ),
                notification_type=(
                    InAppNotificationType
                    .AI_REQUESTED
                ),
                category=(
                    InAppNotificationCategory
                    .AI_PLAN
                ),
                priority=(
                    InAppNotificationPriority
                    .HIGH
                ),
                title=(
                    f"{patient_name} 환자의 "
                    "AI 케어 계획 요청이 "
                    "접수되었습니다."
                ),
                description=(
                    "새 AI 케어 계획 요청을 "
                    "확인하고 승인 절차를 "
                    "진행해 주세요."
                ),
                action_url=(
                    "/dashboard/ai-approvals"
                ),
                dedupe_prefix=(
                    "ai-requested:"
                    f"{ai_request.id}"
                ),
                payload={
                    "ai_request_id": str(
                        ai_request.id
                    ),
                    "survey_response_id": str(
                        survey_response.id
                    ),
                    "patient_id": str(
                        survey_response
                        .patient_id
                    ),
                },
            )
        )

        db.commit()
        db.refresh(ai_request)

    except ValueError as exc:
        db.rollback()

        if (
            str(exc)
            == "Survey response not found."
        ):
            raise HTTPException(
                status_code=(
                    status.HTTP_404_NOT_FOUND
                ),
                detail=(
                    "Survey response not found."
                ),
            ) from None

        logger.exception(
            (
                "Unexpected ValueError while "
                "creating AI request. "
                "user_id=%s "
                "survey_response_id=%s"
            ),
            current_user.id,
            response_id,
        )

        _record_ai_request_failure(
            db,
            request=request,
            current_user=current_user,
            response_id=response_id,
            failure_category=(
                "AI_REQUEST_INPUT_BUILD_FAILED"
            ),
        )

        raise HTTPException(
            status_code=(
                status.HTTP_500_INTERNAL_SERVER_ERROR
            ),
            detail=(
                "AI 케어 스케줄 생성 요청을 "
                "처리하지 못했습니다. "
                "잠시 후 다시 시도해 주세요."
            ),
        ) from None

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=(
                status.HTTP_409_CONFLICT
            ),
            detail=(
                "An active AI generation "
                "request already exists for "
                "this survey response."
            ),
        ) from None

    except Exception:
        db.rollback()

        logger.exception(
            (
                "Unexpected error while "
                "creating AI request. "
                "user_id=%s "
                "survey_response_id=%s"
            ),
            current_user.id,
            response_id,
        )

        _record_ai_request_failure(
            db,
            request=request,
            current_user=current_user,
            response_id=response_id,
            failure_category=(
                "AI_REQUEST_CREATION_FAILED"
            ),
        )

        raise HTTPException(
            status_code=(
                status.HTTP_500_INTERNAL_SERVER_ERROR
            ),
            detail=(
                "AI 케어 스케줄 생성 요청을 "
                "처리하지 못했습니다. "
                "잠시 후 다시 시도해 주세요."
            ),
        ) from None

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