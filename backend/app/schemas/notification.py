from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class AdminNotificationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    report_revision_id: UUID
    notification_type: str
    channel: str
    status: str
    subject: str | None
    message_template: str | None
    provider: str | None
    provider_message_id: str | None
    error_message: str | None
    sent_at: datetime | None
    created_at: datetime
    updated_at: datetime
