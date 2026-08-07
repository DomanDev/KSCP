from datetime import datetime, timezone
from enum import Enum
from typing import Literal, TypeVar
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.operational_event import (
    OperationalEvent,
    OperationalEventCategory,
    OperationalEventOccurrence,
    OperationalEventOccurrenceType,
    OperationalEventSeverity,
    OperationalEventStatus,
    OperationalEventTargetType,
    OperationalEventType,
)
from app.models.user import User
from app.schemas.operational_event import (
    OperationalEventListResponse,
    OperationalEventOccurrenceListResponse,
    OperationalEventOccurrenceRead,
    OperationalEventRead,
)
from app.services.operational_event_service import OperationalEventService

router = APIRouter()
EnumType = TypeVar("EnumType", bound=Enum)


def _parse_enum_filter(
    value: str | None,
    enum_type: type[EnumType],
    field_name: str,
) -> EnumType | None:
    if value is None:
        return None
    try:
        return enum_type(value)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid operational event {field_name} filter.",
        ) from exc


def _to_event_read(event: OperationalEvent) -> OperationalEventRead:
    return OperationalEventRead(
        id=event.id,
        event_type=event.event_type,
        category=event.category,
        severity=event.severity,
        status=event.status,
        target_type=event.target_type,
        target_id=event.target_id,
        target_user_id=event.target_user_id,
        occurrence_count=event.occurrence_count,
        first_occurred_at=event.first_occurred_at,
        last_occurred_at=event.last_occurred_at,
        acknowledged_by_user_id=event.acknowledged_by_user_id,
        acknowledged_at=event.acknowledged_at,
        resolved_by_user_id=event.resolved_by_user_id,
        resolved_at=event.resolved_at,
        created_at=event.created_at,
        updated_at=event.updated_at,
    )


def _to_occurrence_read(
    occurrence: OperationalEventOccurrence,
) -> OperationalEventOccurrenceRead:
    return OperationalEventOccurrenceRead(
        id=occurrence.id,
        operational_event_id=occurrence.operational_event_id,
        occurrence_type=occurrence.occurrence_type,
        actor_user_id=occurrence.actor_user_id,
        actor_role=occurrence.actor_role,
        request_id=occurrence.request_id,
        safe_failure_category=occurrence.safe_failure_category,
        status_before=occurrence.status_before,
        status_after=occurrence.status_after,
        metadata=occurrence.safe_metadata,
        occurred_at=occurrence.occurred_at,
    )


@router.get("", response_model=OperationalEventListResponse)
def list_operational_events(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    event_type: str | None = None,
    category: str | None = None,
    severity: str | None = None,
    event_status: str | None = Query(default=None, alias="status"),
    target_type: str | None = None,
    target_id: UUID | None = None,
    target_user_id: UUID | None = None,
    occurred_from: datetime | None = None,
    occurred_to: datetime | None = None,
    sort_by: Literal[
        "last_occurred_at",
        "first_occurred_at",
        "severity",
        "status",
        "occurrence_count",
    ] = Query(default="last_occurred_at"),
    sort_order: Literal["asc", "desc"] = Query(default="desc"),
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> OperationalEventListResponse:
    snapshot_at = occurred_to or datetime.now(timezone.utc)
    parsed_event_type = _parse_enum_filter(
        event_type, OperationalEventType, "event_type"
    )
    parsed_category = _parse_enum_filter(
        category, OperationalEventCategory, "category"
    )
    parsed_severity = _parse_enum_filter(
        severity, OperationalEventSeverity, "severity"
    )
    parsed_status = _parse_enum_filter(
        event_status, OperationalEventStatus, "status"
    )
    parsed_target_type = _parse_enum_filter(
        target_type, OperationalEventTargetType, "target_type"
    )

    filters = {
        "event_type": parsed_event_type,
        "category": parsed_category,
        "severity": parsed_severity,
        "event_status": parsed_status,
        "target_type": parsed_target_type,
        "target_id": target_id,
        "target_user_id": target_user_id,
        "occurred_from": occurred_from,
        "occurred_to": snapshot_at,
    }
    events = OperationalEventService.list_events(
        db,
        skip=skip,
        limit=limit,
        sort_by=sort_by,
        sort_order=sort_order,
        **filters,
    )
    total = OperationalEventService.count_events(db, **filters)
    return OperationalEventListResponse(
        items=[_to_event_read(event) for event in events],
        total=total,
        skip=skip,
        limit=limit,
        snapshot_at=snapshot_at,
    )


@router.get("/{event_id}", response_model=OperationalEventRead)
def get_operational_event(
    event_id: UUID,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> OperationalEventRead:
    event = OperationalEventService.get_event_by_id(db, event_id)
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Operational event not found.",
        )
    return _to_event_read(event)


@router.get(
    "/{event_id}/occurrences",
    response_model=OperationalEventOccurrenceListResponse,
)
def list_operational_event_occurrences(
    event_id: UUID,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    occurrence_type: str | None = None,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> OperationalEventOccurrenceListResponse:
    event = OperationalEventService.get_event_by_id(db, event_id)
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Operational event not found.",
        )
    parsed_occurrence_type = _parse_enum_filter(
        occurrence_type,
        OperationalEventOccurrenceType,
        "occurrence_type",
    )
    occurrences = OperationalEventService.list_occurrences(
        db,
        event_id=event_id,
        skip=skip,
        limit=limit,
        occurrence_type=parsed_occurrence_type,
    )
    total = OperationalEventService.count_occurrences(
        db,
        event_id=event_id,
        occurrence_type=parsed_occurrence_type,
    )
    return OperationalEventOccurrenceListResponse(
        items=[_to_occurrence_read(item) for item in occurrences],
        total=total,
        skip=skip,
        limit=limit,
    )


@router.post("/{event_id}/acknowledge", response_model=OperationalEventRead)
def acknowledge_operational_event(
    event_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> OperationalEventRead:
    if OperationalEventService.get_event_by_id(db, event_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Operational event not found.",
        )
    try:
        event = OperationalEventService.acknowledge_event(
            db,
            event_id=event_id,
            admin_user_id=current_admin.id,
            request_id=request.headers.get("x-request-id"),
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    return _to_event_read(event)


@router.post("/{event_id}/resolve", response_model=OperationalEventRead)
def resolve_operational_event(
    event_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> OperationalEventRead:
    if OperationalEventService.get_event_by_id(db, event_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Operational event not found.",
        )
    event = OperationalEventService.resolve_event(
        db,
        event_id=event_id,
        admin_user_id=current_admin.id,
        request_id=request.headers.get("x-request-id"),
    )
    return _to_event_read(event)

