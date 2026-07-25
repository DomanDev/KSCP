from __future__ import annotations

import logging
from datetime import datetime
from typing import Any
from uuid import UUID

from fastapi import Request
from sqlalchemy.orm import Query, Session

from app.models.audit_log import AuditActorRole, AuditLog, AuditLogAction, AuditTargetType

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
                event_metadata=AuditService.sanitize_metadata(metadata),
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

@staticmethod
def get_latest_login_at(
    db: Session,
    *,
    user_id: UUID,
) -> datetime | None:
    audit_log = (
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

    return (
        audit_log.created_at
        if audit_log is not None
        else None
    )