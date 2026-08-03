import json
from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


MAX_FORM_DATA_BYTES = 200_000


class PatientRegistrationDraftUpsert(
    BaseModel
):
    model_config = ConfigDict(
        extra="forbid",
    )

    survey_id: UUID | None = None

    form_data: dict[
        str,
        Any,
    ] = Field(
        default_factory=dict,
    )

    current_step: int = Field(
        default=0,
        ge=0,
        le=7,
    )

    @model_validator(mode="after")
    def validate_form_data_size(
        self,
    ) -> (
        "PatientRegistrationDraftUpsert"
    ):
        serialized = json.dumps(
            self.form_data,
            ensure_ascii=False,
            separators=(",", ":"),
        ).encode("utf-8")

        if (
            len(serialized)
            > MAX_FORM_DATA_BYTES
        ):
            raise ValueError(
                "form_data must be "
                "200 KB or smaller."
            )

        return self


class PatientRegistrationDraftRead(
    BaseModel
):
    model_config = ConfigDict(
        from_attributes=True,
    )

    id: UUID
    guardian_id: UUID
    survey_id: UUID | None

    form_data: dict[
        str,
        Any,
    ]

    current_step: int

    created_at: datetime
    updated_at: datetime