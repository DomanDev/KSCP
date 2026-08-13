from datetime import date, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_guardian
from app.models.caregiver import Caregiver
from app.models.caregiver_assignment import CaregiverAssignment
from app.models.care_record import CareRecord
from app.models.patient import Patient
from app.models.report_revision import ReportRevision
from app.models.user import User
from app.schemas.guardian_billing import (
    GuardianBillingCostPreviewRead,
)
from app.services.caregiver_service import (
    extract_weekly_time_slots,
)


router = APIRouter()

WEEKDAY_CODE_BY_INDEX = {
    0: "MON",
    1: "TUE",
    2: "WED",
    3: "THU",
    4: "FRI",
    5: "SAT",
    6: "SUN",
}

WEEKEND_WEEKDAYS = {5, 6}
NIGHT_RANGES = (
    (0, 6 * 60),
    (22 * 60, 24 * 60),
)


def merge_time_ranges(
    ranges: list[tuple[int, int]],
) -> list[tuple[int, int]]:
    if not ranges:
        return []

    sorted_ranges = sorted(ranges)
    merged: list[tuple[int, int]] = []

    for start_minutes, end_minutes in sorted_ranges:
        if end_minutes <= start_minutes:
            continue

        if not merged:
            merged.append((start_minutes, end_minutes))
            continue

        previous_start, previous_end = merged[-1]

        if start_minutes <= previous_end:
            merged[-1] = (
                previous_start,
                max(previous_end, end_minutes),
            )
        else:
            merged.append((start_minutes, end_minutes))

    return merged


def calculate_overlap_minutes(
    first: tuple[int, int],
    second: tuple[int, int],
) -> int:
    start_minutes = max(first[0], second[0])
    end_minutes = min(first[1], second[1])

    return max(end_minutes - start_minutes, 0)


def calculate_night_minutes_from_ranges(
    ranges: list[tuple[int, int]],
) -> int:
    total_minutes = 0

    for time_range in merge_time_ranges(ranges):
        for night_range in NIGHT_RANGES:
            total_minutes += calculate_overlap_minutes(
                time_range,
                night_range,
            )

    return total_minutes


def calculate_total_minutes_from_ranges(
    ranges: list[tuple[int, int]],
) -> int:
    return sum(
        end_minutes - start_minutes
        for start_minutes, end_minutes in merge_time_ranges(ranges)
    )


def calculate_daily_minutes_from_slots(
    weekly_slots: dict[int, list[tuple[int, int]]],
) -> int:
    daily_minutes: list[int] = []

    for ranges in weekly_slots.values():
        total_minutes = calculate_total_minutes_from_ranges(
            ranges
        )

        if total_minutes > 0:
            daily_minutes.append(total_minutes)

    return max(daily_minutes, default=0)


def normalize_assignment_work_days(
    value: object,
) -> set[str]:
    if not isinstance(value, list):
        return set()

    return {
        str(item).strip().upper()
        for item in value
        if str(item).strip()
    }


def get_assignment_daily_range(
    assignment: CaregiverAssignment,
) -> tuple[int, int] | None:
    if (
        assignment.daily_start_time is None
        or assignment.daily_end_time is None
    ):
        return None

    start_minutes = (
        assignment.daily_start_time.hour * 60
        + assignment.daily_start_time.minute
    )
    end_minutes = (
        assignment.daily_end_time.hour * 60
        + assignment.daily_end_time.minute
    )

    if end_minutes <= start_minutes:
        return None

    return (start_minutes, end_minutes)


def count_scheduled_work_days(
    *,
    start_date: date,
    end_date: date,
    work_days: set[str],
) -> int:
    if end_date < start_date or not work_days:
        return 0

    total_days = (end_date - start_date).days + 1
    count = 0

    for offset in range(total_days):
        current_date = start_date + timedelta(days=offset)
        weekday_code = WEEKDAY_CODE_BY_INDEX[
            current_date.weekday()
        ]

        if weekday_code in work_days:
            count += 1

    return count


def calculate_scheduled_minutes(
    *,
    assignment: CaregiverAssignment,
    revised_result: object,
) -> int | None:
    work_days = normalize_assignment_work_days(
        assignment.work_days
    )
    daily_work_minutes = int(
        assignment.daily_work_minutes or 0
    )

    if not work_days or daily_work_minutes <= 0:
        weekly_slots = extract_weekly_time_slots(
            revised_result
        )

        if not weekly_slots:
            return None

        work_days = {
            WEEKDAY_CODE_BY_INDEX[weekday]
            for weekday in weekly_slots.keys()
            if weekday in WEEKDAY_CODE_BY_INDEX
        }
        daily_work_minutes = calculate_daily_minutes_from_slots(
            weekly_slots
        )

    if not work_days or daily_work_minutes <= 0:
        return None

    scheduled_work_day_count = count_scheduled_work_days(
        start_date=assignment.start_date,
        end_date=assignment.end_date,
        work_days=work_days,
    )

    if scheduled_work_day_count <= 0:
        return None

    return scheduled_work_day_count * daily_work_minutes


def calculate_assignment_premium_minutes(
    *,
    assignment: CaregiverAssignment,
    revised_result: object,
) -> tuple[int, int]:
    work_days = normalize_assignment_work_days(
        assignment.work_days
    )
    daily_range = get_assignment_daily_range(
        assignment
    )
    daily_work_minutes = int(
        assignment.daily_work_minutes or 0
    )

    if (
        work_days
        and daily_range is not None
        and daily_work_minutes > 0
    ):
        return calculate_uniform_premium_minutes(
            start_date=assignment.start_date,
            end_date=assignment.end_date,
            work_days=work_days,
            daily_range=daily_range,
            daily_work_minutes=daily_work_minutes,
        )

    weekly_slots = extract_weekly_time_slots(
        revised_result
    )

    if not weekly_slots:
        return (0, 0)

    return calculate_weekly_slot_premium_minutes(
        start_date=assignment.start_date,
        end_date=assignment.end_date,
        weekly_slots=weekly_slots,
    )


def calculate_uniform_premium_minutes(
    *,
    start_date: date,
    end_date: date,
    work_days: set[str],
    daily_range: tuple[int, int],
    daily_work_minutes: int,
) -> tuple[int, int]:
    if end_date < start_date:
        return (0, 0)

    night_minutes_per_day = calculate_night_minutes_from_ranges(
        [daily_range]
    )
    night_minutes = 0
    holiday_minutes = 0
    total_days = (end_date - start_date).days + 1

    for offset in range(total_days):
        current_date = start_date + timedelta(days=offset)
        weekday = current_date.weekday()
        weekday_code = WEEKDAY_CODE_BY_INDEX[weekday]

        if weekday_code not in work_days:
            continue

        night_minutes += night_minutes_per_day

        if weekday in WEEKEND_WEEKDAYS:
            holiday_minutes += daily_work_minutes

    return (night_minutes, holiday_minutes)


def calculate_weekly_slot_premium_minutes(
    *,
    start_date: date,
    end_date: date,
    weekly_slots: dict[int, list[tuple[int, int]]],
) -> tuple[int, int]:
    if end_date < start_date:
        return (0, 0)

    night_minutes = 0
    holiday_minutes = 0
    total_days = (end_date - start_date).days + 1

    for offset in range(total_days):
        current_date = start_date + timedelta(days=offset)
        weekday = current_date.weekday()
        ranges = weekly_slots.get(weekday, [])

        if not ranges:
            continue

        total_minutes = calculate_total_minutes_from_ranges(
            ranges
        )
        night_minutes += calculate_night_minutes_from_ranges(
            ranges
        )

        if weekday in WEEKEND_WEEKDAYS:
            holiday_minutes += total_minutes

    return (night_minutes, holiday_minutes)


@router.get(
    "/cost-previews",
    response_model=list[GuardianBillingCostPreviewRead],
)
def list_guardian_billing_cost_previews(
    patient_id: UUID | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=200),
    db: Session = Depends(get_db),
    current_guardian: User = Depends(require_guardian),
) -> list[GuardianBillingCostPreviewRead]:
    care_record_count_subquery = (
        db.query(
            CareRecord.assignment_id.label("assignment_id"),
            func.count(CareRecord.id).label("care_record_count"),
        )
        .group_by(CareRecord.assignment_id)
        .subquery()
    )

    query = (
        db.query(
            CaregiverAssignment,
            Patient,
            Caregiver,
            ReportRevision.revised_result,
            care_record_count_subquery.c.care_record_count,
        )
        .join(
            Patient,
            Patient.id == CaregiverAssignment.patient_id,
        )
        .join(
            Caregiver,
            Caregiver.id == CaregiverAssignment.caregiver_id,
        )
        .outerjoin(
            ReportRevision,
            ReportRevision.id
            == CaregiverAssignment.report_revision_id,
        )
        .outerjoin(
            care_record_count_subquery,
            care_record_count_subquery.c.assignment_id
            == CaregiverAssignment.id,
        )
        .filter(
            CaregiverAssignment.guardian_id == current_guardian.id,
        )
    )

    if patient_id is not None:
        query = query.filter(
            CaregiverAssignment.patient_id == patient_id,
        )

    rows = (
        query.order_by(
            CaregiverAssignment.created_at.desc(),
        )
        .offset(skip)
        .limit(limit)
        .all()
    )

    result: list[GuardianBillingCostPreviewRead] = []

    for (
        assignment,
        patient,
        caregiver,
        revised_result,
        care_record_count,
    ) in rows:
        scheduled_minutes = calculate_scheduled_minutes(
            assignment=assignment,
            revised_result=revised_result,
        )
        night_minutes, holiday_minutes = (
            calculate_assignment_premium_minutes(
                assignment=assignment,
                revised_result=revised_result,
            )
        )

        result.append(
            GuardianBillingCostPreviewRead(
                id=assignment.id,
                assignment_id=assignment.id,
                patient_id=assignment.patient_id,
                caregiver_id=assignment.caregiver_id,
                patient_name=patient.name,
                caregiver_name=caregiver.name,
                hourly_rate=assignment.hourly_rate,
                start_date=assignment.start_date,
                end_date=assignment.end_date,
                status=assignment.status,
                memo=assignment.memo,
                care_record_count=int(care_record_count or 0),
                recorded_minutes=scheduled_minutes,
                night_minutes=night_minutes,
                holiday_minutes=holiday_minutes,
                needs_manual_hours=scheduled_minutes is None,
                created_at=assignment.created_at,
                updated_at=assignment.updated_at,
            )
        )

    return result
