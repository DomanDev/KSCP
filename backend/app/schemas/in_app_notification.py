from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
)


class InAppNotificationRead(
    BaseModel
):
    model_config = ConfigDict(
        from_attributes=True
    )

    id: UUID
    recipient_user_id: UUID
    actor_user_id: UUID | None
    notification_type: str
    category: str
    priority: str
    title: str
    description: str
    action_url: str
    payload: dict[str, Any]
    is_read: bool
    read_at: datetime | None
    created_at: datetime
    updated_at: datetime


class InAppNotificationListRead(
    BaseModel
):
    items: list[
        InAppNotificationRead
    ]
    total: int
    unread_count: int


class InAppNotificationMarkAllRead(
    BaseModel
):
    updated_count: int