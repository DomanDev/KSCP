from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.models.user import User
from app.schemas.report_revision import (
    ReportRevisionCreate,
    ReportRevisionRead,
    ReportRevisionSummary,
    ReportRevisionUpdate,
)
from app.services.audit_service import AuditService
from app.services.notification_service import NotificationService
from app.services.report_revision_service import ReportRevisionService
from app.models.ai_request import AIRequest, AIRequestStatus
from app.models.in_app_notification import (
    InAppNotificationCategory,
    InAppNotificationPriority,
    InAppNotificationType,
)
from app.models.patient import Patient
from app.models.survey import (
    SurveyResponse,
)
from app.services.in_app_notification_service import (
    InAppNotificationService,
)

router = APIRouter()


@router.post(
    "/ai-reports/{report_id}/revisions",
    response_model=ReportRevisionRead,
    status_code=status.HTTP_201_CREATED,
)
def create_report_revision(
    report_id: UUID,
    payload: ReportRevisionCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> ReportRevisionRead:
    try:
        revision = ReportRevisionService.create_revision_from_report(
            db,
            report_id,
            reviewed_by=current_admin.id,
            revised_result=payload.revised_result,
            revision_note=payload.revision_note,
        )
    except ValueError as exc:
        message = str(exc)
        if message == "AI report not found.":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="AI report not found.",
            )
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=message)

    db.commit()
    db.refresh(revision)
    # revision은 AI 원본을 덮어쓰지 않고 admin-reviewed 결과를 별도 record로 보존한다.
    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=AuditLogAction.ADMIN_CREATED_REPORT_REVISION,
        target_type=AuditTargetType.REPORT_REVISION,
        target_id=revision.id,
        target_user_id=revision.user_id,
        metadata={
            "endpoint": "create_report_revision",
            "success": True,
            "status_after": revision.review_status,
            "ai_report_id": revision.ai_report_id,
            "survey_response_id": revision.survey_response_id,
            "report_revision_id": revision.id,
        },
        request=request,
    )
    return ReportRevisionRead.model_validate(revision)


@router.patch(
    "/report-revisions/{revision_id}",
    response_model=ReportRevisionRead,
)
def update_report_revision(
    revision_id: UUID,
    payload: ReportRevisionUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> ReportRevisionRead:
    update_fields = payload.model_fields_set
    if not update_fields:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Update body must include at least one field.",
        )
    if "revised_result" in update_fields and payload.revised_result is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="revised_result must be a JSON object.",
        )

    existing_revision = ReportRevisionService.get_revision_by_id(db, revision_id)
    status_before = existing_revision.review_status if existing_revision is not None else None

    try:
        revision = ReportRevisionService.update_revision(
            db,
            revision_id,
            reviewed_by=current_admin.id,
            revised_result=(
                payload.revised_result
                if "revised_result" in update_fields
                else ReportRevisionService.FIELD_UNSET
            ),
            revision_note=(
                payload.revision_note
                if "revision_note" in update_fields
                else ReportRevisionService.FIELD_UNSET
            ),
            review_status=payload.review_status,
        )
    except ValueError as exc:
        message = str(exc)
        if message == "Report revision not found.":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Report revision not found.",
            )
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=message)

    db.commit()
    db.refresh(revision)
    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=AuditLogAction.ADMIN_UPDATED_REPORT_REVISION,
        target_type=AuditTargetType.REPORT_REVISION,
        target_id=revision.id,
        target_user_id=revision.user_id,
        metadata={
            "endpoint": "update_report_revision",
            "success": True,
            "status_before": status_before,
            "status_after": revision.review_status,
            "ai_report_id": revision.ai_report_id,
            "survey_response_id": revision.survey_response_id,
            "report_revision_id": revision.id,
        },
        request=request,
    )
    return ReportRevisionRead.model_validate(revision)


@router.post(
    "/report-revisions/{revision_id}/approve",
    response_model=ReportRevisionRead,
)
def approve_report_revision(
    revision_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> ReportRevisionRead:
    existing_revision = (
        ReportRevisionService.get_revision_by_id(
            db,
            revision_id,
        )
    )

    if existing_revision is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Report revision not found.",
        )

    status_before = existing_revision.review_status

    ai_request = (
        db.query(AIRequest)
        .filter(
            AIRequest.ai_report_id
            == existing_revision.ai_report_id
        )
        .with_for_update()
        .first()
    )

    if ai_request is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Linked AI request not found.",
        )

    if ai_request.status != AIRequestStatus.APPROVED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Only APPROVED AI requests can be "
                "completed by final approval."
            ),
        )

    try:
        revision = ReportRevisionService.approve_revision(
            db,
            revision_id,
            approved_by=current_admin.id,
        )

        # 최종 승인까지 끝났으므로 보호자의 AI 요청을 완료 처리합니다.
        ai_request.status = AIRequestStatus.COMPLETED.value

        survey_response = db.get(
            SurveyResponse,
            revision.survey_response_id,
        )

        patient = (
            db.get(
                Patient,
                survey_response.patient_id,
            )
            if survey_response
            is not None
            else None
        )

        patient_name = (
            patient.name
            if patient is not None
            else "환자"
        )

        action_url = (
            "/guardian/ai-schedule"
            if patient is None
            else (
                "/guardian/ai-schedule"
                f"?patientId={patient.id}"
            )
        )

        (
            InAppNotificationService
            .create_notification(
                db,
                recipient_user_id=(
                    revision.user_id
                ),
                actor_user_id=(
                    current_admin.id
                ),
                notification_type=(
                    InAppNotificationType
                    .AI_PLAN_APPROVED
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
                    "AI 케어 계획이 "
                    "최종 승인되었습니다."
                ),
                description=(
                    "최종 승인된 케어 계획과 "
                    "주간 상세 일정을 "
                    "확인할 수 있습니다."
                ),
                action_url=(
                    action_url
                ),
                dedupe_key=(
                    "ai-plan-approved:"
                    f"{revision.id}:"
                    f"{revision.user_id}"
                ),
                payload={
                    "report_revision_id": str(
                        revision.id
                    ),
                    "patient_id": (
                        str(patient.id)
                        if patient
                        is not None
                        else None
                    ),
                },
            )
        )

        db.commit()
        db.refresh(revision)
        db.refresh(ai_request)

    except ValueError as exc:
        db.rollback()

        message = str(exc)

        if message == "Report revision not found.":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Report revision not found.",
            )

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=message,
        )

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "An APPROVED revision already exists "
                "for this AI report."
            ),
        )

    # 알림 생성 실패가 최종 승인을 취소하지 않도록
    # 기존과 같이 best-effort로 처리합니다.
    NotificationService.create_final_result_ready_notification_safely(
        db,
        revision,
    )

    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=AuditLogAction.ADMIN_APPROVED_REPORT_REVISION,
        target_type=AuditTargetType.REPORT_REVISION,
        target_id=revision.id,
        target_user_id=revision.user_id,
        metadata={
            "endpoint": "approve_report_revision",
            "success": True,
            "status_before": status_before,
            "status_after": "APPROVED",
            "ai_report_id": revision.ai_report_id,
            "survey_response_id": revision.survey_response_id,
            "report_revision_id": revision.id,
        },
        request=request,
    )

    return ReportRevisionRead.model_validate(revision)


@router.get(
    "/ai-reports/{report_id}/revisions",
    response_model=list[ReportRevisionSummary],
)
def list_report_revisions(
    report_id: UUID,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> list[ReportRevisionSummary]:
    report = ReportRevisionService.get_ai_report(db, report_id)
    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="AI report not found.",
        )

    revisions = ReportRevisionService.list_revisions_for_report(
        db,
        report_id,
        skip=skip,
        limit=limit,
    )
    return [ReportRevisionSummary.model_validate(revision) for revision in revisions]


@router.get(
    "/report-revisions/{revision_id}",
    response_model=ReportRevisionRead,
)
def get_report_revision_detail(
    revision_id: UUID,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> ReportRevisionRead:
    revision = ReportRevisionService.get_revision_by_id(db, revision_id)
    if revision is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Report revision not found.",
        )
    return ReportRevisionRead.model_validate(revision)
