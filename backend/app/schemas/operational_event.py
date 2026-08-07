from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel


class OperationalEventRead(BaseModel):
    id: UUID
    event_type: str
    category: str
    severity: str
    status: str
    target_type: str
    target_id: UUID
    target_user_id: UUID | None
    occurrence_count: int
    first_occurred_at: datetime
    last_occurred_at: datetime
    acknowledged_by_user_id: UUID | None
    acknowledged_at: datetime | None
    resolved_by_user_id: UUID | None
    resolved_at: datetime | None
    created_at: datetime
    updated_at: datetime


class OperationalEventListResponse(BaseModel):
    items: list[OperationalEventRead]
    total: int
    skip: int
    limit: int
    snapshot_at: datetime


class OperationalEventOccurrenceRead(BaseModel):
    id: UUID
    operational_event_id: UUID
    occurrence_type: str
    actor_user_id: UUID | None
    actor_role: str | None
    request_id: str | None
    safe_failure_category: str | None
    status_before: str | None
    status_after: str | None
    metadata: dict[str, Any] | None
    occurred_at: datetime


class OperationalEventOccurrenceListResponse(BaseModel):
    items: list[OperationalEventOccurrenceRead]
    total: int
    skip: int
    limit: int

