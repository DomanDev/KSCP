from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.audit_log import AuditActorRole, AuditLog, AuditLogAction, AuditTargetType
from app.models.user import User
from app.schemas.audit_log import AuditLogListResponse, AuditLogRead
from app.services.audit_service import AuditService

router = APIRouter()


def _parse_action(action: str | None) -> AuditLogAction | None:
    if action is None:
        return None
    try:
        return AuditLogAction(action)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid audit log action filter.",
        )


def _parse_target_type(target_type: str | None) -> AuditTargetType | None:
    if target_type is None:
        return None
    try:
        return AuditTargetType(target_type)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid audit log target_type filter.",
        )


def _to_audit_log_read(audit_log: AuditLog) -> AuditLogRead:
    return AuditLogRead(
        id=audit_log.id,
        actor_user_id=audit_log.actor_user_id,
        actor_name=audit_log.actor.name if audit_log.actor else None,
        actor_role=audit_log.actor_role,
        action=audit_log.action,
        target_type=audit_log.target_type,
        target_id=audit_log.target_id,
        target_user_id=audit_log.target_user_id,
        target_user_name=audit_log.target_user.name if audit_log.target_user else None,
        request_id=audit_log.request_id,
        ip_address=audit_log.ip_address,
        user_agent=audit_log.user_agent,
        metadata=audit_log.event_metadata,
        created_at=audit_log.created_at,
    )


@router.get("", response_model=AuditLogListResponse)
def list_audit_logs(
    request: Request,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    action: str | None = None,
    actor_user_id: UUID | None = None,
    target_user_id: UUID | None = None,
    target_type: str | None = None,
    target_id: UUID | None = None,
    created_from: datetime | None = None,
    created_to: datetime | None = None,
    sort_by: Literal["created_at", "action", "actor_role", "target_type"] = Query(
        default="created_at"
    ),
    sort_order: Literal["asc", "desc"] = Query(default="desc"),
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> AuditLogListResponse:
    snapshot_at = created_to or datetime.now(timezone.utc)
    parsed_action = _parse_action(action)
    parsed_target_type = _parse_target_type(target_type)

    audit_logs = AuditService.list_audit_logs(
        db,
        skip=skip,
        limit=limit,
        action=parsed_action,
        actor_user_id=actor_user_id,
        target_user_id=target_user_id,
        target_type=parsed_target_type,
        target_id=target_id,
        created_from=created_from,
        created_to=snapshot_at,
        sort_by=sort_by,
        sort_order=sort_order,
    )
    total = AuditService.count_audit_logs(
        db,
        action=parsed_action,
        actor_user_id=actor_user_id,
        target_user_id=target_user_id,
        target_type=parsed_target_type,
        target_id=target_id,
        created_from=created_from,
        created_to=snapshot_at,
    )
    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=AuditLogAction.ADMIN_VIEWED_AUDIT_LOG,
        target_type=AuditTargetType.SYSTEM,
        target_id=None,
        target_user_id=None,
        metadata={
            "endpoint": "list_audit_logs",
            "success": True,
            "count": len(audit_logs),
        },
        request=request,
    )
    return AuditLogListResponse(
        items=[_to_audit_log_read(audit_log) for audit_log in audit_logs],
        total=total,
        skip=skip,
        limit=limit,
        snapshot_at=snapshot_at,
    )


@router.get("/{audit_log_id}", response_model=AuditLogRead)
def get_audit_log_detail(
    audit_log_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> AuditLogRead:
    audit_log = AuditService.get_audit_log_by_id(db, audit_log_id)
    if audit_log is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Audit log not found.",
        )
    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=AuditLogAction.ADMIN_VIEWED_AUDIT_LOG,
        target_type=AuditTargetType.SYSTEM,
        target_id=audit_log_id,
        target_user_id=None,
        metadata={"endpoint": "get_audit_log", "success": True},
        request=request,
    )
    return _to_audit_log_read(audit_log)
