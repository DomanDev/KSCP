from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel


class AuditLogRead(BaseModel):
    id: UUID
    actor_user_id: UUID | None
    actor_name: str | None = None
    actor_role: str
    actor_account_role: str | None = None
    action: str
    target_type: str
    target_id: UUID | None
    target_user_id: UUID | None
    target_user_name: str | None = None
    request_id: str | None
    ip_address: str | None
    user_agent: str | None
    metadata: dict[str, Any] | None
    risk_level: str
    requires_review: bool
    acknowledged_by_user_id: UUID | None = None
    acknowledged_by_name: str | None = None
    acknowledged_at: datetime | None = None
    created_at: datetime


class AuditLogListResponse(BaseModel):
    items: list[AuditLogRead]
    total: int
    skip: int
    limit: int
    snapshot_at: datetime
