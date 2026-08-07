from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from fastapi import Request
from sqlalchemy.orm import Query, Session

from app.models.audit_log import (
    AuditActorRole,
    AuditLog,
    AuditLogAcknowledgement,
    AuditLogAction,
    AuditRiskLevel,
    AuditTargetType,
)

logger = logging.getLogger(__name__)


class AuditService:
    # audit metadata는 민감한 본문이 아니라 추적 가능한 참조와 상태만 남기기 위한 allowlist다.
    ALLOWED_METADATA_KEYS = {
        "endpoint",
        "success",
        "status_before",
        "status_after",
        "safe_failure_category",
        "ai_request_id",
        "ai_report_id",
        "survey_response_id",
        "report_revision_id",
        "result_id",
        "count",
        "patient_id",
        "assignment_id",
        "care_record_id",
        "notification_id",
        "risk_category",
        "role_before",
        "role_after",
        "failure_count",
    }
    SORT_COLUMNS = {
        "created_at": AuditLog.created_at,
        "action": AuditLog.action,
        "actor_role": AuditLog.actor_role,
        "target_type": AuditLog.target_type,
    }

    @staticmethod
    def list_audit_logs(
        db: Session,
        *,
        skip: int = 0,
        limit: int = 50,
        action: AuditLogAction | None = None,
        actor_user_id: UUID | None = None,
        target_user_id: UUID | None = None,
        target_type: AuditTargetType | None = None,
        target_id: UUID | None = None,
        created_from: datetime | None = None,
        created_to: datetime | None = None,
        sort_by: str = "created_at",
        sort_order: str = "desc",
        risk_level: AuditRiskLevel | None = None,
        requires_review: bool | None = None,
        acknowledged: bool | None = None,
    ) -> list[AuditLog]:
        query = AuditService._filtered_audit_log_query(
            db,
            action=action,
            actor_user_id=actor_user_id,
            target_user_id=target_user_id,
            target_type=target_type,
            target_id=target_id,
            created_from=created_from,
            created_to=created_to,
            risk_level=risk_level,
            requires_review=requires_review,
            acknowledged=acknowledged,
        )

        sort_column = AuditService.SORT_COLUMNS.get(sort_by)
        if sort_column is None:
            raise ValueError("Unsupported audit log sort field.")
        if sort_order not in {"asc", "desc"}:
            raise ValueError("Unsupported audit log sort order.")

        primary_order = (
            sort_column.asc() if sort_order == "asc" else sort_column.desc()
        )
        id_order = AuditLog.id.asc() if sort_order == "asc" else AuditLog.id.desc()

        return query.order_by(primary_order, id_order).offset(skip).limit(limit).all()

    @staticmethod
    def count_audit_logs(
        db: Session,
        *,
        action: AuditLogAction | None = None,
        actor_user_id: UUID | None = None,
        target_user_id: UUID | None = None,
        target_type: AuditTargetType | None = None,
        target_id: UUID | None = None,
        created_from: datetime | None = None,
        created_to: datetime | None = None,
        risk_level: AuditRiskLevel | None = None,
        requires_review: bool | None = None,
        acknowledged: bool | None = None,
    ) -> int:
        query = AuditService._filtered_audit_log_query(
            db,
            action=action,
            actor_user_id=actor_user_id,
            target_user_id=target_user_id,
            target_type=target_type,
            target_id=target_id,
            created_from=created_from,
            created_to=created_to,
            risk_level=risk_level,
            requires_review=requires_review,
            acknowledged=acknowledged,
        )
        return query.count()

    @staticmethod
    def _filtered_audit_log_query(
        db: Session,
        *,
        action: AuditLogAction | None = None,
        actor_user_id: UUID | None = None,
        target_user_id: UUID | None = None,
        target_type: AuditTargetType | None = None,
        target_id: UUID | None = None,
        created_from: datetime | None = None,
        created_to: datetime | None = None,
        risk_level: AuditRiskLevel | None = None,
        requires_review: bool | None = None,
        acknowledged: bool | None = None,
    ) -> Query:
        query = db.query(AuditLog)

        if action is not None:
            query = query.filter(AuditLog.action == action.value)
        if actor_user_id is not None:
            query = query.filter(AuditLog.actor_user_id == actor_user_id)
        if target_user_id is not None:
            query = query.filter(AuditLog.target_user_id == target_user_id)
        if target_type is not None:
            query = query.filter(AuditLog.target_type == target_type.value)
        if target_id is not None:
            query = query.filter(AuditLog.target_id == target_id)
        if created_from is not None:
            query = query.filter(AuditLog.created_at >= created_from)
        if created_to is not None:
            query = query.filter(AuditLog.created_at <= created_to)
        if risk_level is not None:
            query = query.filter(AuditLog.risk_level == risk_level.value)
        if requires_review is not None:
            query = query.filter(AuditLog.requires_review.is_(requires_review))
        if acknowledged is True:
            query = query.filter(AuditLog.acknowledgement.has())
        elif acknowledged is False:
            query = query.filter(~AuditLog.acknowledgement.has())

        return query

    @staticmethod
    def get_audit_log_by_id(db: Session, audit_log_id: UUID) -> AuditLog | None:
        return db.query(AuditLog).filter(AuditLog.id == audit_log_id).first()

    @staticmethod
    def get_latest_login_at(
        db: Session,
        *,
        user_id: UUID,
    ) -> datetime | None:
        latest_login_log = (
            db.query(AuditLog)
            .filter(
                AuditLog.actor_user_id == user_id,
                AuditLog.action
                == AuditLogAction.USER_LOGGED_IN.value,
            )
            .order_by(
                AuditLog.created_at.desc(),
                AuditLog.id.desc(),
            )
            .first()
        )

        if latest_login_log is None:
            return None

        return latest_login_log.created_at
    
    @staticmethod
    def sanitize_metadata(metadata: dict[str, Any] | None) -> dict[str, Any] | None:
        if not metadata:
            return None

        sanitized: dict[str, Any] = {}
        for key, value in metadata.items():
            # allowlist 밖의 key는 request body, prompt, result content 유입을 막기 위해 버린다.
            if key not in AuditService.ALLOWED_METADATA_KEYS:
                continue

            safe_value = AuditService._sanitize_metadata_value(value)
            if safe_value is not None:
                sanitized[key] = safe_value

        return sanitized or None

    @staticmethod
    def create_audit_log(
        db: Session,
        *,
        actor_user_id: UUID | None,
        actor_role: AuditActorRole,
        action: AuditLogAction,
        target_type: AuditTargetType,
        target_id: UUID | None = None,
        target_user_id: UUID | None = None,
        metadata: dict[str, Any] | None = None,
        request: Request | None = None,
    ) -> AuditLog | None:
        try:
            sanitized_metadata = AuditService.sanitize_metadata(metadata)
            risk_level, requires_review = AuditService.classify_event(
                action,
                sanitized_metadata,
            )
            audit_log = AuditLog(
                actor_user_id=actor_user_id,
                actor_role=actor_role.value,
                action=action.value,
                target_type=target_type.value,
                target_id=target_id,
                target_user_id=target_user_id,
                request_id=AuditService._request_id(request),
                ip_address=AuditService._ip_address(request),
                user_agent=AuditService._user_agent(request),
                event_metadata=sanitized_metadata,
                risk_level=risk_level.value,
                requires_review=requires_review,
            )
            db.add(audit_log)
            db.commit()
            db.refresh(audit_log)
            return audit_log
        except Exception:
            db.rollback()
            # MVP에서는 audit 실패가 승인/조회 같은 business action을 깨지 않도록 한다.
            logger.warning("Audit log creation failed.", exc_info=False)
            return None

    @staticmethod
    def classify_event(
        action: AuditLogAction,
        metadata: dict[str, Any] | None = None,
    ) -> tuple[AuditRiskLevel, bool]:
        high_actions = {
            AuditLogAction.AI_GENERATION_FAILED,
            AuditLogAction.ADMIN_APPROVED_REPORT_REVISION,
            AuditLogAction.USER_ACCOUNT_DISABLED,
            AuditLogAction.USER_ROLE_CHANGED,
            AuditLogAction.USER_ACCOUNT_ENABLED,
            AuditLogAction.ADMIN_RESET_USER_PASSWORD,
            AuditLogAction.PATIENT_DELETED,
            AuditLogAction.ADMIN_DELETED_AI_REQUEST,
            AuditLogAction.CAREGIVER_ASSIGNMENT_CANCELLED,
            AuditLogAction.ADMIN_ACTIVATED_CAREGIVER_ASSIGNMENT,
            AuditLogAction.CARE_RECORD_RISK_DETECTED,
            AuditLogAction.NOTIFICATION_DELIVERY_FAILED,
            AuditLogAction.REPEATED_LOGIN_FAILURE_DETECTED,
        }
        medium_actions = {
            AuditLogAction.USER_LOGIN_FAILED,
            AuditLogAction.ADMIN_CREATED_AI_REPORT,
            AuditLogAction.ADMIN_VIEWED_AI_REPORT,
            AuditLogAction.ADMIN_CREATED_REPORT_REVISION,
            AuditLogAction.ADMIN_UPDATED_REPORT_REVISION,
            AuditLogAction.ADMIN_VIEWED_SURVEY_RESPONSE,
            AuditLogAction.ADMIN_CREATED_USER,
            AuditLogAction.ADMIN_UPDATED_USER,
            AuditLogAction.USER_CHANGED_PASSWORD,
            AuditLogAction.ADMIN_VIEWED_PATIENT_DETAIL,
            AuditLogAction.CAREGIVER_VIEWED_APPROVED_SCHEDULE,
            AuditLogAction.CAREGIVER_ASSIGNMENT_ACCEPTED,
            AuditLogAction.CAREGIVER_ASSIGNMENT_STARTED,
            AuditLogAction.CAREGIVER_ASSIGNMENT_REJECTED,
            AuditLogAction.CARE_RECORD_CREATED,
            AuditLogAction.CARE_RECORD_UPDATED,
        }
        low_actions = {
            AuditLogAction.SURVEY_RESPONSE_SUBMITTED,
            AuditLogAction.USER_REQUESTED_AI_REPORT,
            AuditLogAction.USER_VIEWED_FINAL_RESULT,
            AuditLogAction.CAREGIVER_ASSIGNMENT_REQUESTED,
            AuditLogAction.CARE_CHECKLIST_UPDATED,
        }

        if (
            action == AuditLogAction.ADMIN_TRIGGERED_AI_GENERATION
            and metadata is not None
            and metadata.get("success") is False
        ):
            return AuditRiskLevel.HIGH, True
        if (
            action == AuditLogAction.ADMIN_CREATED_USER
            and metadata is not None
            and metadata.get("role_after") == "ADMIN"
        ):
            return AuditRiskLevel.HIGH, True
        if action in high_actions:
            return AuditRiskLevel.HIGH, True
        if action in medium_actions:
            return AuditRiskLevel.MEDIUM, False
        if action in low_actions:
            return AuditRiskLevel.LOW, False
        return AuditRiskLevel.INFO, False

    @staticmethod
    def acknowledge_risk_log(
        db: Session,
        *,
        audit_log: AuditLog,
        admin_user_id: UUID,
    ) -> AuditLogAcknowledgement:
        if not audit_log.requires_review:
            raise ValueError("This audit log does not require review.")
        if audit_log.acknowledgement is not None:
            return audit_log.acknowledgement

        acknowledgement = AuditLogAcknowledgement(
            audit_log_id=audit_log.id,
            acknowledged_by_user_id=admin_user_id,
        )
        db.add(acknowledgement)
        db.commit()
        db.refresh(acknowledgement)
        db.expire(audit_log, ["acknowledgement"])
        return acknowledgement

    @staticmethod
    def count_unacknowledged_risk_logs(db: Session) -> int:
        return (
            db.query(AuditLog)
            .filter(
                AuditLog.requires_review.is_(True),
                ~AuditLog.acknowledgement.has(),
            )
            .count()
        )

    @staticmethod
    def create_repeated_login_failure_alert_if_needed(
        db: Session,
        *,
        request: Request,
        threshold: int = 5,
        window_minutes: int = 10,
        endpoint: str = "login",
    ) -> AuditLog | None:
        ip_address = AuditService._ip_address(request)
        if ip_address is None:
            return None

        window_start = datetime.now(timezone.utc) - timedelta(minutes=window_minutes)
        failure_count = (
            db.query(AuditLog)
            .filter(
                AuditLog.action == AuditLogAction.USER_LOGIN_FAILED.value,
                AuditLog.ip_address == ip_address,
                AuditLog.created_at >= window_start,
            )
            .count()
        )
        if failure_count < threshold:
            return None

        recent_alert = (
            db.query(AuditLog)
            .filter(
                AuditLog.action
                == AuditLogAction.REPEATED_LOGIN_FAILURE_DETECTED.value,
                AuditLog.ip_address == ip_address,
                AuditLog.created_at >= window_start,
            )
            .first()
        )
        if recent_alert is not None:
            return recent_alert

        return AuditService.create_audit_log(
            db,
            actor_user_id=None,
            actor_role=AuditActorRole.SYSTEM,
            action=AuditLogAction.REPEATED_LOGIN_FAILURE_DETECTED,
            target_type=AuditTargetType.SYSTEM,
            metadata={
                "endpoint": endpoint,
                "success": False,
                "safe_failure_category": "repeated_login_failure",
                "failure_count": failure_count,
            },
            request=request,
        )

    @staticmethod
    def _sanitize_metadata_value(value: Any) -> str | int | float | bool | None:
        if isinstance(value, UUID):
            return str(value)
        if isinstance(value, str | int | float | bool) or value is None:
            return value
        return None

    @staticmethod
    def _request_id(request: Request | None) -> str | None:
        if request is None:
            return None
        request_id = request.headers.get("x-request-id")
        return request_id[:100] if request_id else None

    @staticmethod
    def _ip_address(request: Request | None) -> str | None:
        if request is None or request.client is None:
            return None
        return request.client.host[:100]

    @staticmethod
    def _user_agent(request: Request | None) -> str | None:
        if request is None:
            return None
        return request.headers.get("user-agent")
