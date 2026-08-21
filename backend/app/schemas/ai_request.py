from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.ai_request import AIRequestStatus
from app.schemas.ai_report import AIReportAdminDetail


CareScheduleTypeId = Literal[
    "comprehensive",
    "cognitive",
    "functional",
]


class AIRequestCreate(BaseModel):
    # Keep the previous API call shape compatible while new clients send a choice.
    schedule_type_ids: list[CareScheduleTypeId] = Field(
        default_factory=lambda: ["comprehensive"],
        min_length=1,
        max_length=3,
    )

    @field_validator(
        "schedule_type_ids"
    )
    @classmethod
    def normalize_schedule_types(
        cls,
        value: list[
            CareScheduleTypeId
        ],
    ) -> list[CareScheduleTypeId]:
        deduplicated = list(
            dict.fromkeys(value)
        )

        additional_types = [
            schedule_type
            for schedule_type
            in deduplicated
            if schedule_type
            != "comprehensive"
        ]

        return [
            "comprehensive",
            *additional_types,
        ]


class AIRequestRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    survey_response_id: UUID
    ai_report_id: UUID
    status: AIRequestStatus
    schedule_type_ids: list[str]
    approved_by: UUID | None
    approved_at: datetime | None
    created_at: datetime


class AIApproveAndGenerateRead(BaseModel):
    ai_request: AIRequestRead
    ai_report: AIReportAdminDetail
