from datetime import date
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.schemas.caregiver import CaregiverAssignmentCreate


def build_assignment_payload(**overrides):
    payload = {
        "patient_id": uuid4(),
        "report_revision_id": uuid4(),
        "caregiver_id": uuid4(),
        "start_date": date(2026, 8, 10),
        "end_date": date(2026, 8, 16),
    }
    payload.update(overrides)
    return payload


def test_assignment_schedule_normalizes_days_and_calculates_minutes() -> None:
    assignment = CaregiverAssignmentCreate.model_validate(
        build_assignment_payload(
            work_days=[" mon ", "MON", "fri"],
            daily_start_time="08:00:00",
            daily_end_time="12:30:00",
        )
    )

    assert assignment.work_days == ["MON", "FRI"]
    assert assignment.daily_work_minutes == 270


def test_assignment_schedule_rejects_unknown_work_day() -> None:
    with pytest.raises(
        ValidationError,
        match="work_days must contain only",
    ):
        CaregiverAssignmentCreate.model_validate(
            build_assignment_payload(work_days=["MONDAY"])
        )


@pytest.mark.parametrize(
    ("field_name", "field_value"),
    [
        ("daily_start_time", "08:00:00"),
        ("daily_end_time", "12:30:00"),
    ],
)
def test_assignment_schedule_requires_start_and_end_time_together(
    field_name: str,
    field_value: str,
) -> None:
    with pytest.raises(
        ValidationError,
        match="must be provided together",
    ):
        CaregiverAssignmentCreate.model_validate(
            build_assignment_payload(
                **{field_name: field_value},
            )
        )


@pytest.mark.parametrize(
    ("start_time", "end_time"),
    [
        ("12:30:00", "08:00:00"),
        ("08:00:00", "08:00:00"),
    ],
)
def test_assignment_schedule_requires_end_time_after_start_time(
    start_time: str,
    end_time: str,
) -> None:
    with pytest.raises(
        ValidationError,
        match="daily_end_time must be after",
    ):
        CaregiverAssignmentCreate.model_validate(
            build_assignment_payload(
                daily_start_time=start_time,
                daily_end_time=end_time,
            )
        )


def test_assignment_schedule_rejects_reversed_date_period() -> None:
    with pytest.raises(
        ValidationError,
        match="Assignment end date cannot be before start date",
    ):
        CaregiverAssignmentCreate.model_validate(
            build_assignment_payload(
                start_date=date(2026, 8, 16),
                end_date=date(2026, 8, 10),
            )
        )


def test_assignment_schedule_rejects_more_than_one_day_of_minutes() -> None:
    with pytest.raises(ValidationError):
        CaregiverAssignmentCreate.model_validate(
            build_assignment_payload(daily_work_minutes=1441)
        )
