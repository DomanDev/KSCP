import re
from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)

from app.schemas.patient import PatientRead

from app.models.survey import SurveyQuestionType, SurveyResponseStatus


class SurveyQuestionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    survey_id: UUID
    question_key: str
    question_text: str
    question_type: SurveyQuestionType
    options: dict[str, Any] | list[Any] | None
    is_required: bool
    display_order: int
    created_at: datetime
    updated_at: datetime


class SurveySummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    description: str | None
    version: int
    is_active: bool
    created_at: datetime
    updated_at: datetime


class SurveyRead(SurveySummary):
    questions: list[SurveyQuestionRead]


class SurveyResponseCreate(BaseModel):
    survey_id: UUID
    patient_id: UUID
    answers: dict[str, Any]


class SurveyResponseSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    survey_id: UUID
    patient_id: UUID
    status: SurveyResponseStatus
    submitted_at: datetime | None
    created_at: datetime
    updated_at: datetime


class SurveyResponseRead(SurveyResponseSummary):
    answers: dict[str, Any]

class PatientSurveyPatientUpdate(
    BaseModel
):
    model_config = ConfigDict(
        extra="forbid",
    )

    name: str = Field(
        ...,
        min_length=1,
        max_length=50,
    )

    birth_date: date

    gender: str = Field(
        ...,
        min_length=1,
        max_length=20,
    )

    relation: str = Field(
        ...,
        min_length=1,
        max_length=50,
    )

    diagnosis: str | None = Field(
        default=None,
        max_length=255,
    )

    cognitive_status: str = Field(
        ...,
        min_length=1,
        max_length=50,
    )

    mobility_status: str = Field(
        ...,
        min_length=1,
        max_length=50,
    )

    address: str = Field(
        ...,
        min_length=1,
        max_length=255,
    )

    memo: str | None = None

    profile: dict[
        str,
        Any,
    ]

    @model_validator(
        mode="after"
    )
    def validate_required_profile(
        self,
    ) -> "PatientSurveyPatientUpdate":
        errors: list[str] = []

        required_text_fields = {
            "primaryGuardianName": (
                "주 보호자 성함"
            ),
            "primaryGuardianPhone": (
                "주 보호자 연락처"
            ),
            "cognitiveStatus": (
                "인지 상태"
            ),
            "consciousness": (
                "의식 수준"
            ),
            "mobilityType": (
                "이동 유형"
            ),
            "mealType": (
                "식이 유형"
            ),
            "foodPreference": (
                "선호·비선호 음식 및 "
                "식사 형태"
            ),
            "unexpectedManual": (
                "돌발 상황 대응 매뉴얼"
            ),
            "emergencyHospital": (
                "응급 이송 병원"
            ),
            "emergencyDecision": (
                "119 호출 권한"
            ),
            "workType": (
                "근무 형태"
            ),
        }

        for (
            field_name,
            field_label,
        ) in (
            required_text_fields.items()
        ):
            value = self.profile.get(
                field_name
            )

            if (
                not isinstance(
                    value,
                    str,
                )
                or not value.strip()
            ):
                errors.append(
                    f"{field_label}을(를) "
                    "입력해야 합니다."
                )

        phone = self.profile.get(
            "primaryGuardianPhone"
        )

        if (
            isinstance(phone, str)
            and phone.strip()
            and not re.fullmatch(
                r"010-\d{4}-\d{4}",
                phone.strip(),
            )
        ):
            errors.append(
                "주 보호자 연락처는 "
                "010-0000-0000 형식이어야 "
                "합니다."
            )

        safety_devices = (
            self.profile.get(
                "safetyDevices"
            )
        )

        if (
            not isinstance(
                safety_devices,
                list,
            )
            or not safety_devices
            or any(
                not isinstance(
                    item,
                    str,
                )
                or not item.strip()
                for item
                in safety_devices
            )
        ):
            errors.append(
                "안전장치가 없다면 "
                "'없음'을 선택해야 합니다."
            )

        if self.diagnosis:
            precaution = (
                self.profile.get(
                    "diseasePrecaution"
                )
            )

            if (
                not isinstance(
                    precaution,
                    str,
                )
                or not precaution.strip()
            ):
                errors.append(
                    "진단명 또는 병력을 "
                    "입력한 경우 질환별 "
                    "주의사항을 작성해야 "
                    "합니다."
                )

        if errors:
            raise ValueError(
                " ".join(errors)
            )

        return self


class PatientSurveyUpdate(
    BaseModel
):
    model_config = ConfigDict(
        extra="forbid",
    )

    patient: PatientSurveyPatientUpdate

    answers: dict[
        str,
        Any,
    ]


class PatientSurveyDetailRead(
    BaseModel
):
    patient: PatientRead

    survey_response: SurveyResponseRead

    can_edit: bool

    edit_block_reason: str | None = None