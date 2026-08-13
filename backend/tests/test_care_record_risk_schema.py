import uuid
from datetime import date

import pytest
from pydantic import ValidationError

from app.schemas.care_record import CareRecordUpsert


def build_payload(**overrides):
    payload = {
        "assignment_id": uuid.uuid4(),
        "care_date": date.today(),
    }
    payload.update(overrides)
    return payload


def test_high_risk_care_record_requires_explicit_safe_category() -> None:
    with pytest.raises(ValidationError):
        CareRecordUpsert.model_validate(build_payload(risk_level="HIGH"))


def test_normal_care_record_rejects_unnecessary_risk_category() -> None:
    with pytest.raises(ValidationError):
        CareRecordUpsert.model_validate(
            build_payload(risk_level="NORMAL", risk_category="FALL")
        )


def test_high_risk_care_record_accepts_category_without_free_text_reason() -> None:
    record = CareRecordUpsert.model_validate(
        build_payload(risk_level="HIGH", risk_category="FALL")
    )

    assert record.risk_level == "HIGH"
    assert record.risk_category == "FALL"


def test_care_record_time_fields_default_to_zero() -> None:
    record = CareRecordUpsert.model_validate(build_payload())

    assert record.work_minutes == 0
    assert record.night_minutes == 0
    assert record.holiday_minutes == 0


@pytest.mark.parametrize(
    "field_name",
    [
        "work_minutes",
        "night_minutes",
        "holiday_minutes",
    ],
)
def test_care_record_rejects_negative_time_fields(
    field_name: str,
) -> None:
    with pytest.raises(ValidationError):
        CareRecordUpsert.model_validate(
            build_payload(**{field_name: -1})
        )
