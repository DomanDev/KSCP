import re
import json
from datetime import (
    date,
    datetime,
    timedelta,
    timezone,
)
from typing import Any
from uuid import UUID

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.caregiver import Caregiver, CaregiverStatus
from app.models.caregiver_assignment import (
    CaregiverAssignment,
    CaregiverAssignmentStatus,
)
from app.models.patient import Patient
from app.models.report_revision import (
    ReportRevision,
    ReportRevisionStatus,
)
from app.models.survey import SurveyResponse
from app.models.user import User
from app.models.caregiver_review import (
    CaregiverReview,
)
from app.schemas.caregiver import CaregiverAssignmentRead
from app.core.service_time import (get_service_today,)
from app.models.in_app_notification import (
    InAppNotificationCategory,
    InAppNotificationPriority,
    InAppNotificationType,
)
from app.services.in_app_notification_service import (
    InAppNotificationService,
)

TimeRange = tuple[int, int]
WeeklyTimeSlots = dict[
    int,
    list[TimeRange],
]

WEEKDAY_INDEX = {
    "월": 0,
    "월요일": 0,
    "mon": 0,
    "monday": 0,
    "화": 1,
    "화요일": 1,
    "tue": 1,
    "tuesday": 1,
    "수": 2,
    "수요일": 2,
    "wed": 2,
    "wednesday": 2,
    "목": 3,
    "목요일": 3,
    "thu": 3,
    "thursday": 3,
    "금": 4,
    "금요일": 4,
    "fri": 4,
    "friday": 4,
    "토": 5,
    "토요일": 5,
    "sat": 5,
    "saturday": 5,
    "일": 6,
    "일요일": 6,
    "sun": 6,
    "sunday": 6,
}

TIME_TOKEN_PATTERN = re.compile(
    r"(?P<meridiem>오전|오후|am|pm)?"
    r"\s*"
    r"(?P<hour>\d{1,2})"
    r"(?::(?P<minute>\d{2}))?",
    re.IGNORECASE,
)


def normalize_weekday(
    value: object,
) -> int | None:
    if not isinstance(value, str):
        return None

    return WEEKDAY_INDEX.get(
        value.strip().lower()
    )


def parse_clock_minutes(
    match: re.Match[str],
    *,
    inherited_meridiem: str | None = None,
) -> int | None:
    meridiem = (
        match.group("meridiem")
        or inherited_meridiem
        or ""
    ).strip().lower()

    hour = int(match.group("hour"))
    minute = int(
        match.group("minute") or 0
    )

    if minute < 0 or minute > 59:
        return None

    if meridiem:
        if hour < 1 or hour > 12:
            return None

        if meridiem in {"오후", "pm"}:
            if hour != 12:
                hour += 12

        elif meridiem in {"오전", "am"}:
            if hour == 12:
                hour = 0

    elif hour < 0 or hour > 23:
        return None

    return hour * 60 + minute


def parse_time_range(
    value: object,
) -> TimeRange | None:
    if not isinstance(value, str):
        return None

    matches = list(
        TIME_TOKEN_PATTERN.finditer(
            value.strip().lower()
        )
    )

    if not matches:
        return None

    start_match = matches[0]

    start_minutes = parse_clock_minutes(
        start_match
    )

    if start_minutes is None:
        return None

    if len(matches) >= 2:
        inherited_meridiem = (
            start_match.group("meridiem")
        )

        end_minutes = parse_clock_minutes(
            matches[1],
            inherited_meridiem=(
                inherited_meridiem
            ),
        )
    else:
        # 종료 시간이 없는 09:00 형태는
        # 한 시간 일정으로 처리합니다.
        end_minutes = start_minutes + 60

    if (
        end_minutes is None
        or end_minutes <= start_minutes
        or end_minutes > 24 * 60
    ):
        return None

    return (
        start_minutes,
        end_minutes,
    )


def extract_weekly_time_slots(
    revised_result: object,
) -> WeeklyTimeSlots:
    if not isinstance(
        revised_result,
        dict,
    ):
        return {}

    weekly_schedule = (
        revised_result.get(
            "weeklySchedule"
        )
    )

    if not isinstance(
        weekly_schedule,
        list,
    ):
        return {}

    result: WeeklyTimeSlots = {}

    for day_entry in weekly_schedule:
        if not isinstance(
            day_entry,
            dict,
        ):
            continue

        weekday = normalize_weekday(
            day_entry.get("day")
        )

        if weekday is None:
            continue

        tasks = day_entry.get("tasks")

        if not isinstance(tasks, list):
            # 구형 activities 배열에는
            # 비교 가능한 시간이 없습니다.
            continue

        for task in tasks:
            if not isinstance(task, dict):
                continue

            time_range = parse_time_range(
                task.get("time")
            )

            if time_range is None:
                continue

            result.setdefault(
                weekday,
                [],
            ).append(time_range)

    return result


def get_weekdays_in_period(
    start_date: date,
    end_date: date,
) -> set[int]:
    if end_date < start_date:
        return set()

    total_days = (
        end_date - start_date
    ).days + 1

    # 주간 일정은 7일마다 반복되므로
    # 최대 7일만 확인하면 됩니다.
    check_days = min(
        total_days,
        7,
    )

    return {
        (
            start_date
            + timedelta(days=offset)
        ).weekday()
        for offset in range(
            check_days
        )
    }


def time_ranges_overlap(
    first: TimeRange,
    second: TimeRange,
) -> bool:
    first_start, first_end = first
    second_start, second_end = second

    return (
        first_start < second_end
        and second_start < first_end
    )


def weekly_schedules_overlap(
    first_slots: WeeklyTimeSlots,
    second_slots: WeeklyTimeSlots,
    *,
    overlap_start: date,
    overlap_end: date,
) -> bool:
    relevant_weekdays = (
        get_weekdays_in_period(
            overlap_start,
            overlap_end,
        )
    )

    for weekday in relevant_weekdays:
        first_ranges = (
            first_slots.get(
                weekday,
                []
            )
        )

        second_ranges = (
            second_slots.get(
                weekday,
                []
            )
        )

        for first_range in first_ranges:
            for second_range in second_ranges:
                if time_ranges_overlap(
                    first_range,
                    second_range,
                ):
                    return True

    return False

CAREGIVER_SURVEY_SECTIONS = (
    (
        "건강 상태",
        (
            (
                "diagnosis",
                "진단 및 질환",
            ),
            (
                "allergy",
                "알레르기",
            ),
            (
                "cognitiveStatus",
                "인지 상태",
            ),
            (
                "consciousness",
                "의식 상태",
            ),
            (
                "mobilityType",
                "이동 상태",
            ),
            (
                "mealType",
                "식사 형태",
            ),
            (
                "adl",
                "일상생활 수행 능력",
            ),
            (
                "iadl",
                "도구적 일상생활 능력",
            ),
        ),
    ),
    (
        "복약 및 질환 주의사항",
        (
            (
                "medicationName",
                "복용 약",
            ),
            (
                "medicationDose",
                "복용량",
            ),
            (
                "medicationTime",
                "복용 시간",
            ),
            (
                "medicationNote",
                "복약 참고사항",
            ),
            (
                "diseasePrecaution",
                "질환별 주의사항",
            ),
        ),
    ),
    (
        "일상생활 및 안전",
        (
            (
                "dailyRoutine",
                "평소 하루 일과",
            ),
            (
                "foodPreference",
                "음식 및 식사 선호",
            ),
            (
                "sleepPatternDetail",
                "수면 패턴",
            ),
            (
                "riskBehaviors",
                "주의 행동",
            ),
            (
                "unexpectedManual",
                "돌발 상황 대응",
            ),
            (
                "emergencyHospital",
                "응급 상황 지정 병원",
            ),
        ),
    ),
    (
        "근무 조건 및 요청사항",
        (
            (
                "workType",
                "근무 형태",
            ),
            (
                "workDays",
                "근무 요일",
            ),
            (
                "workTime",
                "근무 시간",
            ),
            (
                "breakTime",
                "휴게 시간",
            ),
            (
                "guardianRequest",
                "보호자 요청사항",
            ),
            (
                "specialNote",
                "특이사항",
            ),
        ),
    ),
)

def format_survey_summary_value(
    value: Any,
) -> str | None:
    if value is None:
        return None

    if isinstance(value, bool):
        return (
            "예"
            if value
            else "아니오"
        )

    if isinstance(value, (int, float)):
        return str(value)

    if isinstance(value, list):
        items = [
            str(item).strip()
            for item in value
            if str(item).strip()
        ]

        return (
            ", ".join(items)
            if items
            else None
        )

    if isinstance(value, dict):
        items = [
            f"{key}: {item}"
            for key, item in value.items()
            if str(item).strip()
        ]

        return (
            "\n".join(items)
            if items
            else None
        )

    if not isinstance(value, str):
        return None

    cleaned = value.strip()

    if not cleaned:
        return None

    # ADL/IADL은 JSON 문자열로
    # 저장될 수 있습니다.
    if cleaned.startswith(
        ("{", "[")
    ):
        try:
            decoded = json.loads(
                cleaned
            )
        except json.JSONDecodeError:
            return cleaned

        return (
            format_survey_summary_value(
                decoded
            )
        )

    return cleaned

class CaregiverService:
    CAREGIVER_PATIENT_VISIBLE_ASSIGNMENT_STATUSES = {
        CaregiverAssignmentStatus.ACCEPTED.value,
        CaregiverAssignmentStatus.ACTIVE.value,
    }
    
    ACTIVE_ASSIGNMENT_STATUSES = {
        CaregiverAssignmentStatus.REQUESTED.value,
        CaregiverAssignmentStatus.ACCEPTED.value,
        CaregiverAssignmentStatus.ACTIVE.value,
    }   

    CONFIRMED_ASSIGNMENT_STATUSES = {
        CaregiverAssignmentStatus.ACCEPTED.value,
        CaregiverAssignmentStatus.ACTIVE.value,
    }

    ADMIN_CANCELLABLE_ASSIGNMENT_STATUSES = {
        CaregiverAssignmentStatus.REQUESTED.value,
        CaregiverAssignmentStatus.ACCEPTED.value,
        CaregiverAssignmentStatus.ACTIVE.value,
    }

    GUARDIAN_CANCELLABLE_ASSIGNMENT_STATUSES = {
        CaregiverAssignmentStatus.REQUESTED.value,
        CaregiverAssignmentStatus.ACCEPTED.value,
        CaregiverAssignmentStatus.ACTIVE.value,
    }
    
    CAREGIVER_SCHEDULE_VISIBLE_ASSIGNMENT_STATUSES = {
        CaregiverAssignmentStatus.REQUESTED.value,
        CaregiverAssignmentStatus.ACCEPTED.value,
        CaregiverAssignmentStatus.ACTIVE.value,
        CaregiverAssignmentStatus.COMPLETED.value,
    }

    ADMIN_ALLOWED_ASSIGNMENT_STATUSES = {
        assignment_status.value
        for assignment_status in CaregiverAssignmentStatus
    }

    ADMIN_ASSIGNMENT_STATUS_TRANSITIONS = {
        CaregiverAssignmentStatus.REQUESTED.value: {
            CaregiverAssignmentStatus.CANCELLED.value,
        },
        CaregiverAssignmentStatus.ACCEPTED.value: {
            CaregiverAssignmentStatus.ACTIVE.value,
            CaregiverAssignmentStatus.CANCELLED.value,
        },
        CaregiverAssignmentStatus.ACTIVE.value: {
            CaregiverAssignmentStatus.CANCELLED.value,
        },
        CaregiverAssignmentStatus.REJECTED.value: set(),
        CaregiverAssignmentStatus.CANCELLED.value: set(),
        CaregiverAssignmentStatus.COMPLETED.value: set(),
    }
    

    @staticmethod
    def list_available_caregivers(
        db: Session,
        *,
        skip: int = 0,
        limit: int = 50,
        search: str | None = None,
        service: str | None = None,
        region: str | None = None,
    ) -> list[Caregiver]:
        query = db.query(Caregiver).filter(Caregiver.status == CaregiverStatus.ACTIVE.value)

        if search:
            keyword = f"%{search.strip()}%"
            query = query.filter(Caregiver.name.ilike(keyword))
        if service:
            query = query.filter(Caregiver.services.contains([service]))
        if region:
            query = query.filter(Caregiver.service_regions.contains([region]))

        return (
            query.order_by(Caregiver.rating.desc().nullslast(), Caregiver.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    @staticmethod
    def list_admin_caregivers(
        db: Session,
        *,
        skip: int = 0,
        limit: int = 50,
        search: str | None = None,
        status: str | None = None,
    ) -> list[Caregiver]:
        query = db.query(Caregiver)

        if search:
            keyword = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    Caregiver.name.ilike(keyword),
                    Caregiver.phone.ilike(keyword),
                )
            )
        if status:
            query = query.filter(Caregiver.status == status)

        return (
            query.order_by(Caregiver.created_at.desc(), Caregiver.id.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    @staticmethod
    def get_caregiver(db: Session, caregiver_id: UUID) -> Caregiver | None:
        return db.query(Caregiver).filter(Caregiver.id == caregiver_id).first()
    
    @staticmethod
    def get_caregiver_by_user_id(
        db: Session,
        user_id: UUID,
    ) -> Caregiver | None:
        return (
            db.query(Caregiver)
            .filter(
                Caregiver.user_id == user_id,
                Caregiver.status
                == CaregiverStatus.ACTIVE.value,
            )
            .first()
        )

    @staticmethod
    def list_assigned_patient_rows(
        db: Session,
        *,
        caregiver_id: UUID,
    ) -> list[
        tuple[
            CaregiverAssignment,
            Patient,
            User,
        ]
    ]:
        rows = (
            db.query(
                CaregiverAssignment,
                Patient,
                User,
            )
            .join(
                Patient,
                Patient.id
                == CaregiverAssignment.patient_id,
            )
            .join(
                User,
                User.id == Patient.guardian_id,
            )
            .filter(
                CaregiverAssignment.caregiver_id
                == caregiver_id,
                CaregiverAssignment.status.in_(
                    CaregiverService
                    .CAREGIVER_PATIENT_VISIBLE_ASSIGNMENT_STATUSES
                ),
            )
            .order_by(
                CaregiverAssignment.updated_at.desc(),
                CaregiverAssignment.id.desc(),
            )
            .all()
        )

        latest_by_patient: dict[
            UUID,
            tuple[
                CaregiverAssignment,
                Patient,
                User,
            ],
        ] = {}

        for assignment, patient, guardian in rows:
            if patient.id not in latest_by_patient:
                latest_by_patient[patient.id] = (
                    assignment,
                    patient,
                    guardian,
                )

        return list(latest_by_patient.values())


    @staticmethod
    def get_assigned_patient_row(
        db: Session,
        *,
        caregiver_id: UUID,
        patient_id: UUID,
    ) -> (
        tuple[
            CaregiverAssignment,
            Patient,
            User,
        ]
        | None
    ):
        return (
            db.query(
                CaregiverAssignment,
                Patient,
                User,
            )
            .join(
                Patient,
                Patient.id
                == CaregiverAssignment.patient_id,
            )
            .join(
                User,
                User.id == Patient.guardian_id,
            )
            .filter(
                CaregiverAssignment.caregiver_id
                == caregiver_id,
                CaregiverAssignment.patient_id
                == patient_id,
                CaregiverAssignment.status.in_(
                    CaregiverService
                    .CAREGIVER_PATIENT_VISIBLE_ASSIGNMENT_STATUSES
                ),
            )
            .order_by(
                CaregiverAssignment.updated_at.desc(),
                CaregiverAssignment.id.desc(),
            )
            .first()
        )

    @staticmethod
    def get_latest_patient_survey_response(
        db: Session,
        *,
        patient_id: UUID,
        guardian_id: UUID,
    ) -> SurveyResponse | None:
        return (
            db.query(
                SurveyResponse
            )
            .filter(
                SurveyResponse.patient_id
                == patient_id,
                SurveyResponse.user_id
                == guardian_id,
            )
            .order_by(
                SurveyResponse.updated_at
                .desc(),
                SurveyResponse.id.desc(),
            )
            .first()
        )

    @staticmethod
    def build_caregiver_survey_sections(
        answers: Any,
    ) -> list[dict[str, Any]]:
        if not isinstance(
            answers,
            dict,
        ):
            return []

        sections: list[
            dict[str, Any]
        ] = []

        for (
            section_title,
            fields,
        ) in CAREGIVER_SURVEY_SECTIONS:
            items: list[
                dict[str, str]
            ] = []

            for (
                field_key,
                field_label,
            ) in fields:
                formatted_value = (
                    format_survey_summary_value(
                        answers.get(
                            field_key
                        )
                    )
                )

                if formatted_value is None:
                    continue

                items.append(
                    {
                        "key": field_key,
                        "label": field_label,
                        "value": formatted_value,
                    }
                )

            if items:
                sections.append(
                    {
                        "title": (
                            section_title
                        ),
                        "items": items,
                    }
                )

        return sections
    
    @staticmethod
    def get_active_caregiver(db: Session, caregiver_id: UUID) -> Caregiver | None:
        return (
            db.query(Caregiver)
            .filter(
                Caregiver.id == caregiver_id,
                Caregiver.status == CaregiverStatus.ACTIVE.value,
            )
            .first()
        )

    @staticmethod
    def update_caregiver(
        db: Session,
        caregiver: Caregiver,
        update_data: dict,
    ) -> Caregiver:
        status = update_data.get("status")
        if status is not None and status not in {status.value for status in CaregiverStatus}:
            raise ValueError("Invalid caregiver status.")

        for field, value in update_data.items():
            setattr(caregiver, field, value)

        db.commit()
        db.refresh(caregiver)
        return caregiver

    @staticmethod
    def get_owned_patient(db: Session, patient_id: UUID, guardian_id: UUID) -> Patient | None:
        return (
            db.query(Patient)
            .filter(Patient.id == patient_id, Patient.guardian_id == guardian_id)
            .first()
        )

    @staticmethod
    def get_owned_approved_schedule(
        db: Session,
        *,
        report_revision_id: UUID,
        patient_id: UUID,
        guardian_id: UUID,
    ) -> ReportRevision | None:
        return (
            db.query(ReportRevision)
            .join(
                SurveyResponse,
                ReportRevision.survey_response_id
                == SurveyResponse.id,
            )
            .filter(
                ReportRevision.id == report_revision_id,
                ReportRevision.user_id == guardian_id,
                ReportRevision.review_status
                == ReportRevisionStatus.APPROVED.value,
                SurveyResponse.patient_id == patient_id,
                SurveyResponse.user_id == guardian_id,
            )
            .first()
        )
    
    @staticmethod
    def get_active_assignment_for_pair(
        db: Session,
        *,
        patient_id: UUID,
        caregiver_id: UUID,
    ) -> CaregiverAssignment | None:
        return (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.patient_id == patient_id,
                CaregiverAssignment.caregiver_id
                == caregiver_id,
                CaregiverAssignment.status.in_(
                    CaregiverService.ACTIVE_ASSIGNMENT_STATUSES
                ),
            )
            .first()
        )

    @staticmethod
    def find_caregiver_schedule_conflict(
        db: Session,
        *,
        caregiver_id: UUID,
        report_revision_id: UUID,
        start_date: date,
        end_date: date,
        exclude_assignment_id: UUID | None = None,
        lock: bool = False,
    ) -> CaregiverAssignment | None:
        target_revision = (
            db.query(ReportRevision)
            .filter(
                ReportRevision.id
                == report_revision_id,
                ReportRevision.review_status
                == ReportRevisionStatus
                .APPROVED.value,
            )
            .first()
        )

        if (
            target_revision is None
            or not isinstance(
                target_revision.revised_result,
                dict,
            )
        ):
            return None

        target_slots = (
            extract_weekly_time_slots(
                target_revision
                .revised_result
            )
        )

        if not target_slots:
            return None

        query = (
            db.query(
                CaregiverAssignment
            )
            .filter(
                CaregiverAssignment.caregiver_id
                == caregiver_id,
                CaregiverAssignment.status.in_(
                    CaregiverService
                    .CONFIRMED_ASSIGNMENT_STATUSES
                ),
                # 날짜 구간 교집합 검사
                CaregiverAssignment.start_date
                <= end_date,
                CaregiverAssignment.end_date
                >= start_date,
                CaregiverAssignment
                .report_revision_id
                .isnot(None),
            )
        )

        if exclude_assignment_id is not None:
            query = query.filter(
                CaregiverAssignment.id
                != exclude_assignment_id
            )

        if lock:
            query = query.with_for_update()

        candidates = query.all()

        for candidate in candidates:
            if (
                candidate
                .report_revision_id
                is None
            ):
                continue

            candidate_revision = (
                db.query(ReportRevision)
                .filter(
                    ReportRevision.id
                    == candidate
                    .report_revision_id,
                    ReportRevision.review_status
                    == ReportRevisionStatus
                    .APPROVED.value,
                )
                .first()
            )

            if (
                candidate_revision is None
                or not isinstance(
                    candidate_revision
                    .revised_result,
                    dict,
                )
            ):
                continue

            candidate_slots = (
                extract_weekly_time_slots(
                    candidate_revision
                    .revised_result
                )
            )

            if not candidate_slots:
                continue

            overlap_start = max(
                start_date,
                candidate.start_date,
            )

            overlap_end = min(
                end_date,
                candidate.end_date,
            )

            if weekly_schedules_overlap(
                target_slots,
                candidate_slots,
                overlap_start=overlap_start,
                overlap_end=overlap_end,
            ):
                return candidate

        return None

    @staticmethod
    def recalculate_patient_care_status(
        db: Session,
        *,
        patient: Patient,
        exclude_assignment_id: UUID | None = None,
    ) -> str:
        query = (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.patient_id
                == patient.id,
            )
        )

        if exclude_assignment_id is not None:
            query = query.filter(
                CaregiverAssignment.id
                != exclude_assignment_id
            )

        assignments = query.all()

        statuses = {
            assignment.status
            for assignment in assignments
        }

        if (
            CaregiverAssignmentStatus
            .ACTIVE.value
            in statuses
        ):
            patient.care_status = "ACTIVE"

        elif (
            CaregiverAssignmentStatus
            .ACCEPTED.value
            in statuses
        ):
            patient.care_status = "ASSIGNED"

        elif (
            CaregiverAssignmentStatus
            .REQUESTED.value
            in statuses
        ):
            patient.care_status = "MATCHING"

        else:
            patient.care_status = "REGISTERED"

        return patient.care_status

    @staticmethod
    def get_patient(db: Session, patient_id: UUID) -> Patient | None:
        return db.query(Patient).filter(Patient.id == patient_id).first()

    @staticmethod
    def create_assignment(
        db: Session,
        *,
        patient: Patient,
        caregiver: Caregiver,
        report_revision_id: UUID,
        guardian_id: UUID,
        requested_by: UUID,
        hourly_rate,
        memo: str | None,
        start_date: date,
        end_date: date,
    ) -> CaregiverAssignment:
        CaregiverService._validate_assignment_dates(start_date, end_date)
        assignment = CaregiverAssignment(
            patient_id=patient.id,
            report_revision_id=report_revision_id,
            guardian_id=guardian_id,
            caregiver_id=caregiver.id,
            hourly_rate=hourly_rate,
            start_date=start_date,
            end_date=end_date,
            status=CaregiverAssignmentStatus.REQUESTED.value,
            memo=memo,
            requested_by=requested_by,
        )
        db.add(assignment)
        db.flush()

        if (
            caregiver.user_id
            is not None
        ):
            (
                InAppNotificationService
                .create_notification(
                    db,
                    recipient_user_id=(
                        caregiver.user_id
                    ),
                    actor_user_id=(
                        guardian_id
                    ),
                    notification_type=(
                        InAppNotificationType
                        .ASSIGNMENT_REQUESTED
                    ),
                    category=(
                        InAppNotificationCategory
                        .ASSIGNMENT
                    ),
                    priority=(
                        InAppNotificationPriority
                        .HIGH
                    ),
                    title=(
                        f"{patient.name} 환자 "
                        "배정 요청이 도착했습니다."
                    ),
                    description=(
                        f"{start_date.isoformat()}부터 "
                        f"{end_date.isoformat()}까지의 "
                        "배정 요청입니다. "
                        "케어 계획과 근무 조건을 "
                        "확인한 후 응답해 주세요."
                    ),
                    action_url=(
                        "/caregiver/requests"
                    ),
                    dedupe_key=(
                        "assignment-requested:"
                        f"{assignment.id}:"
                        f"{caregiver.user_id}"
                    ),
                    payload={
                        "assignment_id": str(
                            assignment.id
                        ),
                        "patient_id": str(
                            patient.id
                        ),
                    },
                )
            )

        db.commit()
        db.refresh(assignment)

        return assignment
    @staticmethod
    def get_assignment(
        db: Session,
        assignment_id: UUID,
    ) -> CaregiverAssignment | None:
        return (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.id
                == assignment_id
            )
            .first()
        )

    @staticmethod
    def get_assignment_for_update(
        db: Session,
        assignment_id: UUID,
    ) -> CaregiverAssignment | None:
        return (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.id
                == assignment_id
            )
            .with_for_update()
            .first()
        )

    @staticmethod
    def get_guardian_assignment(
        db: Session,
        assignment_id: UUID,
        guardian_id: UUID,
    ) -> CaregiverAssignment | None:
        return (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.id == assignment_id,
                CaregiverAssignment.guardian_id == guardian_id,
            )
            .first()
        )

    @staticmethod
    def get_guardian_assignment_for_update(
        db: Session,
        assignment_id: UUID,
        guardian_id: UUID,
    ) -> CaregiverAssignment | None:
        return (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.id == assignment_id,
                CaregiverAssignment.guardian_id
                == guardian_id,
            )
            .with_for_update()
            .first()
        )

    @staticmethod
    def list_guardian_assignments(
        db: Session,
        *,
        guardian_id: UUID,
        skip: int = 0,
        limit: int = 50,
    ) -> list[CaregiverAssignmentRead]:
        rows = (
            db.query(CaregiverAssignment, Patient, Caregiver)
            .join(Patient, CaregiverAssignment.patient_id == Patient.id)
            .join(Caregiver, CaregiverAssignment.caregiver_id == Caregiver.id)
            .filter(CaregiverAssignment.guardian_id == guardian_id)
            .order_by(CaregiverAssignment.created_at.desc(), CaregiverAssignment.id.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )
        return [
            CaregiverService._build_assignment_read(assignment, patient, None, caregiver)
            for assignment, patient, caregiver in rows
        ]

    @staticmethod
    def list_received_assignments(
        db: Session,
        *,
        caregiver_id: UUID,
        skip: int = 0,
        limit: int = 50,
    ) -> list[CaregiverAssignmentRead]:
        rows = (
            db.query(
                CaregiverAssignment,
                Patient,
                User,
                Caregiver,
            )
            .join(
                Patient,
                CaregiverAssignment.patient_id
                == Patient.id,
            )
            .join(
                User,
                CaregiverAssignment.guardian_id
                == User.id,
            )
            .join(
                Caregiver,
                CaregiverAssignment.caregiver_id
                == Caregiver.id,
            )
            .filter(
                CaregiverAssignment.caregiver_id
                == caregiver_id
            )
            .order_by(
                CaregiverAssignment.created_at.desc(),
                CaregiverAssignment.id.desc(),
            )
            .offset(skip)
            .limit(limit)
            .all()
        )

        return [
            CaregiverService._build_assignment_read(
                assignment,
                patient,
                guardian,
                caregiver,
            )
            for (
                assignment,
                patient,
                guardian,
                caregiver,
            ) in rows
        ]

    @staticmethod
    def get_assignment_for_caregiver(
        db: Session,
        *,
        assignment_id: UUID,
        caregiver_id: UUID,
    ) -> CaregiverAssignment | None:
        return (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.id == assignment_id,
                CaregiverAssignment.caregiver_id
                == caregiver_id,
            )
            .first()
        )

    @staticmethod
    def get_approved_schedule_for_assignment(
        db: Session,
        *,
        assignment: CaregiverAssignment,
    ) -> tuple[ReportRevision, Patient] | None:
        if assignment.report_revision_id is None:
            return None

        return (
            db.query(
                ReportRevision,
                Patient,
            )
            .join(
                SurveyResponse,
                ReportRevision.survey_response_id
                == SurveyResponse.id,
            )
            .join(
                Patient,
                SurveyResponse.patient_id == Patient.id,
            )
            .filter(
                ReportRevision.id
                == assignment.report_revision_id,
                ReportRevision.review_status
                == ReportRevisionStatus.APPROVED.value,
                ReportRevision.user_id
                == assignment.guardian_id,
                SurveyResponse.id
                == ReportRevision.survey_response_id,
                SurveyResponse.patient_id
                == assignment.patient_id,
                SurveyResponse.user_id
                == assignment.guardian_id,
                Patient.id == assignment.patient_id,
                Patient.guardian_id
                == assignment.guardian_id,
            )
            .first()
        )

    @staticmethod
    def get_received_assignment(
        db: Session,
        *,
        assignment_id: UUID,
        caregiver_id: UUID,
    ) -> CaregiverAssignment | None:
        return (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.id == assignment_id,
                CaregiverAssignment.caregiver_id
                == caregiver_id,
            )
            .with_for_update()
            .first()
        )

    @staticmethod
    def accept_received_assignment(
        db: Session,
        *,
        assignment: CaregiverAssignment,
        caregiver_user: User,
    ) -> CaregiverAssignment:
        if (
            assignment.status
            != CaregiverAssignmentStatus
            .REQUESTED.value
        ):
            raise ValueError(
                "Only requested assignments "
                "can be accepted."
            )

        if (
            assignment.report_revision_id
            is None
        ):
            raise ValueError(
                "승인된 케어 스케줄이 없어 "
                "배정 요청을 수락할 수 없습니다."
            )

        # 같은 간병인에 대한 동시 수락 요청을
        # 직렬화하기 위해 간병인 행을 잠급니다.
        locked_caregiver = (
            db.query(Caregiver)
            .filter(
                Caregiver.id
                == assignment.caregiver_id
            )
            .with_for_update()
            .first()
        )

        if locked_caregiver is None:
            raise ValueError(
                "Caregiver profile not found."
            )

        schedule_conflict = (
            CaregiverService
            .find_caregiver_schedule_conflict(
                db,
                caregiver_id=(
                    assignment.caregiver_id
                ),
                report_revision_id=(
                    assignment
                    .report_revision_id
                ),
                start_date=(
                    assignment.start_date
                ),
                end_date=(
                    assignment.end_date
                ),
                exclude_assignment_id=(
                    assignment.id
                ),
                lock=True,
            )
        )

        if schedule_conflict is not None:
            raise ValueError(
                "이 배정의 케어 시간이 이미 "
                "수락한 다른 환자의 일정과 "
                "겹쳐 수락할 수 없습니다."
            )

        existing_confirmed_assignment = (
            db.query(
                CaregiverAssignment
            )
            .filter(
                CaregiverAssignment.patient_id
                == assignment.patient_id,
                CaregiverAssignment.id
                != assignment.id,
                CaregiverAssignment.status.in_(
                    [
                        (
                            CaregiverAssignmentStatus
                            .ACCEPTED.value
                        ),
                        (
                            CaregiverAssignmentStatus
                            .ACTIVE.value
                        ),
                    ]
                ),
            )
            .with_for_update()
            .first()
        )

        if (
            existing_confirmed_assignment
            is not None
        ):
            raise ValueError(
                "The patient already has a "
                "confirmed caregiver assignment."
            )

        now = datetime.now(
            timezone.utc
        )

        assignment.status = (
            CaregiverAssignmentStatus
            .ACCEPTED.value
        )

        assignment.approved_by = (
            caregiver_user.id
        )

        assignment.approved_at = now

        patient = (
            CaregiverService
            .get_patient(
                db,
                assignment.patient_id,
            )
        )

        if patient is not None:
            patient.care_status = (
                "ASSIGNED"
            )

        # 다른 대기 배정의 존재 여부와 상관없이
        # 항상 먼저 환자명을 정의해야 합니다.
        patient_name = (
            patient.name
            if patient is not None
            else "환자"
        )

        other_pending_assignments = (
            db.query(
                CaregiverAssignment
            )
            .filter(
                CaregiverAssignment.patient_id
                == assignment.patient_id,
                CaregiverAssignment.id
                != assignment.id,
                CaregiverAssignment.status
                == (
                    CaregiverAssignmentStatus
                    .REQUESTED.value
                ),
            )
            .all()
        )

        # 동일 환자의 다른 대기 요청을
        # 자동으로 취소합니다.
        for other_assignment in (
            other_pending_assignments
        ):
            other_assignment.status = (
                CaregiverAssignmentStatus
                .CANCELLED.value
            )

            other_assignment.cancelled_at = (
                now
            )

        # 수락 결과를 보호자에게 알립니다.
        (
            InAppNotificationService
            .create_notification(
                db,
                recipient_user_id=(
                    assignment.guardian_id
                ),
                actor_user_id=(
                    caregiver_user.id
                ),
                notification_type=(
                    InAppNotificationType
                    .ASSIGNMENT_ACCEPTED
                ),
                category=(
                    InAppNotificationCategory
                    .ASSIGNMENT
                ),
                priority=(
                    InAppNotificationPriority
                    .HIGH
                ),
                title=(
                    f"{locked_caregiver.name} "
                    f"간병인이 {patient_name} "
                    "환자 배정을 수락했습니다."
                ),
                description=(
                    "간병인 배정이 확정되었습니다. "
                    "배정 기간과 최종 케어 계획을 "
                    "확인해 주세요."
                ),
                action_url=(
                    "/guardian/caregivers"
                ),
                dedupe_key=(
                    "assignment-accepted:"
                    f"{assignment.id}:"
                    f"{assignment.guardian_id}"
                ),
                payload={
                    "assignment_id": str(
                        assignment.id
                    ),
                    "patient_id": str(
                        assignment.patient_id
                    ),
                },
            )
        )

        # 다른 간병인의 대기 요청이 있었다면
        # 해당 간병인에게 자동 마감 사실을
        # 알립니다.
        for other_assignment in (
            other_pending_assignments
        ):
            other_caregiver = db.get(
                Caregiver,
                other_assignment
                .caregiver_id,
            )

            if (
                other_caregiver is None
                or other_caregiver
                .user_id is None
            ):
                continue

            (
                InAppNotificationService
                .create_notification(
                    db,
                    recipient_user_id=(
                        other_caregiver
                        .user_id
                    ),
                    actor_user_id=None,
                    notification_type=(
                        InAppNotificationType
                        .ASSIGNMENT_CANCELLED
                    ),
                    category=(
                        InAppNotificationCategory
                        .ASSIGNMENT
                    ),
                    priority=(
                        InAppNotificationPriority
                        .NORMAL
                    ),
                    title=(
                        f"{patient_name} 환자 "
                        "배정 요청이 "
                        "마감되었습니다."
                    ),
                    description=(
                        "다른 간병인의 수락으로 "
                        "해당 배정 요청이 자동으로 "
                        "종료되었습니다."
                    ),
                    action_url=(
                        "/caregiver/requests"
                    ),
                    dedupe_key=(
                        "assignment-auto-closed:"
                        f"{other_assignment.id}:"
                        f"{other_caregiver.user_id}"
                    ),
                    payload={
                        "assignment_id": str(
                            other_assignment.id
                        ),
                        "patient_id": str(
                            assignment.patient_id
                        ),
                        "reason": (
                            "OTHER_CAREGIVER_"
                            "ACCEPTED"
                        ),
                    },
                )
            )

        db.commit()
        db.refresh(assignment)

        return assignment

    @staticmethod
    def start_accepted_assignment(
        db: Session,
        *,
        assignment: CaregiverAssignment,
    ) -> CaregiverAssignment:
        if (
            assignment.status
            != CaregiverAssignmentStatus
            .ACCEPTED.value
        ):
            raise ValueError(
                "Only accepted assignments "
                "can be started."
            )

        if (
            assignment.start_date is None
            or assignment.end_date is None
        ):
            raise ValueError(
                "Assignment period is required."
            )

        today = get_service_today()

        if not (
            assignment.start_date
            <= today
            <= assignment.end_date
        ):
            raise ValueError(
                "Care can only be started "
                "within the assignment period."
            )

        if (
            assignment.report_revision_id
            is None
        ):
            raise ValueError(
                "승인된 케어 스케줄이 없습니다."
            )

        locked_caregiver = (
            db.query(Caregiver)
            .filter(
                Caregiver.id
                == assignment.caregiver_id
            )
            .with_for_update()
            .first()
        )

        if locked_caregiver is None:
            raise ValueError(
                "Caregiver profile not found."
            )

        schedule_conflict = (
            CaregiverService
            .find_caregiver_schedule_conflict(
                db,
                caregiver_id=(
                    assignment.caregiver_id
                ),
                report_revision_id=(
                    assignment
                    .report_revision_id
                ),
                start_date=(
                    assignment.start_date
                ),
                end_date=(
                    assignment.end_date
                ),
                exclude_assignment_id=(
                    assignment.id
                ),
                lock=True,
            )
        )

        if schedule_conflict is not None:
            raise ValueError(
                "다른 환자의 확정된 케어 "
                "일정과 시간이 겹쳐 돌봄을 "
                "시작할 수 없습니다."
            )
        
        existing_active_assignment = (
            db.query(
                CaregiverAssignment
            )
            .filter(
                CaregiverAssignment.patient_id
                == assignment.patient_id,
                CaregiverAssignment.id
                != assignment.id,
                CaregiverAssignment.status
                == CaregiverAssignmentStatus
                .ACTIVE.value,
            )
            .with_for_update()
            .first()
        )

        if (
            existing_active_assignment
            is not None
        ):
            raise ValueError(
                "The patient already has "
                "another active caregiver "
                "assignment."
            )

        patient = (
            db.query(Patient)
            .filter(
                Patient.id
                == assignment.patient_id
            )
            .with_for_update()
            .first()
        )

        if patient is None:
            raise ValueError(
                "Patient not found."
            )

        assignment.status = (
            CaregiverAssignmentStatus
            .ACTIVE.value
        )

        patient.care_status = "ACTIVE"

        (
            InAppNotificationService
            .create_notification(
                db,
                recipient_user_id=(
                    assignment.guardian_id
                ),
                actor_user_id=(
                    locked_caregiver.user_id
                ),
                notification_type=(
                    InAppNotificationType
                    .ASSIGNMENT_STARTED
                ),
                category=(
                    InAppNotificationCategory
                    .ASSIGNMENT
                ),
                priority=(
                    InAppNotificationPriority
                    .NORMAL
                ),
                title=(
                    f"{locked_caregiver.name} "
                    f"간병인이 {patient.name} "
                    "환자 돌봄을 시작했습니다."
                ),
                description=(
                    "배정 상태가 돌봄 진행 중으로 "
                    "변경되었습니다."
                ),
                action_url=(
                    "/guardian/patients/"
                    f"{patient.id}"
                ),
                dedupe_key=(
                    "assignment-started:"
                    f"{assignment.id}:"
                    f"{assignment.guardian_id}"
                ),
                payload={
                    "assignment_id": str(
                        assignment.id
                    ),
                    "patient_id": str(
                        patient.id
                    ),
                },
            )
        )

        db.commit()
        db.refresh(assignment)

        return assignment

    @staticmethod
    def request_assignment_completion(
        db: Session,
        *,
        assignment: CaregiverAssignment,
        caregiver_user: User,
    ) -> CaregiverAssignment:
        if (
            assignment.status
            != CaregiverAssignmentStatus
            .ACTIVE.value
        ):
            raise ValueError(
                "Only active assignments can "
                "request completion."
            )

        if (
            assignment
            .caregiver_completion_requested_at
            is not None
        ):
            raise ValueError(
                "Care completion has already "
                "been requested."
            )

        today = get_service_today()

        if today < assignment.end_date:
            raise ValueError(
                "Care completion can only be "
                "requested on or after the "
                "assignment end date."
            )

        caregiver = (
            db.query(Caregiver)
            .filter(
                Caregiver.id
                == assignment.caregiver_id
            )
            .with_for_update()
            .first()
        )

        if caregiver is None:
            raise ValueError(
                "Caregiver profile not found."
            )

        patient = db.get(
            Patient,
            assignment.patient_id,
        )

        if patient is None:
            raise ValueError(
                "Patient not found."
            )

        now = datetime.now(
            timezone.utc
        )

        assignment.caregiver_completion_requested_by = (
            caregiver_user.id
        )
        assignment.caregiver_completion_requested_at = (
            now
        )

        (
            InAppNotificationService
            .create_notification(
                db,
                recipient_user_id=(
                    assignment.guardian_id
                ),
                actor_user_id=(
                    caregiver_user.id
                ),
                notification_type=(
                    InAppNotificationType
                    .ASSIGNMENT_COMPLETION_REQUESTED
                ),
                category=(
                    InAppNotificationCategory
                    .ASSIGNMENT
                ),
                priority=(
                    InAppNotificationPriority
                    .HIGH
                ),
                title=(
                    f"{caregiver.name} 간병인이 "
                    f"{patient.name} 환자 돌봄 "
                    "완료 확인을 요청했습니다."
                ),
                description=(
                    "돌봄 내용을 확인한 뒤 "
                    "별점과 후기를 작성하고 "
                    "돌봄 완료를 확정해 주세요."
                ),
                action_url=(
                    "/guardian/patients/"
                    f"{patient.id}"
                ),
                dedupe_key=(
                    "assignment-completion-"
                    "requested:"
                    f"{assignment.id}:"
                    f"{assignment.guardian_id}"
                ),
                payload={
                    "assignment_id": str(
                        assignment.id
                    ),
                    "patient_id": str(
                        patient.id
                    ),
                },
            )
        )

        db.commit()
        db.refresh(assignment)

        return assignment

    @staticmethod
    def complete_assignment_by_guardian(
        db: Session,
        *,
        assignment: CaregiverAssignment,
        guardian: User,
        rating: int,
        comment: str | None,
    ) -> CaregiverAssignment:
        if (
            assignment.status
            != CaregiverAssignmentStatus
            .ACTIVE.value
        ):
            raise ValueError(
                "Only active assignments can "
                "be completed."
            )

        if (
            assignment
            .caregiver_completion_requested_at
            is None
        ):
            raise ValueError(
                "The caregiver has not "
                "requested care completion."
            )

        if not 1 <= rating <= 5:
            raise ValueError(
                "Rating must be between "
                "1 and 5."
            )

        cleaned_comment = (
            comment.strip()
            if comment
            else None
        )

        if (
            cleaned_comment is not None
            and len(cleaned_comment) > 1000
        ):
            raise ValueError(
                "Review comment cannot exceed "
                "1000 characters."
            )

        existing_review = (
            db.query(CaregiverReview)
            .filter(
                CaregiverReview.assignment_id
                == assignment.id
            )
            .first()
        )

        if existing_review is not None:
            raise ValueError(
                "A review already exists for "
                "this assignment."
            )

        caregiver = (
            db.query(Caregiver)
            .filter(
                Caregiver.id
                == assignment.caregiver_id
            )
            .with_for_update()
            .first()
        )

        if caregiver is None:
            raise ValueError(
                "Caregiver profile not found."
            )

        patient = (
            db.query(Patient)
            .filter(
                Patient.id
                == assignment.patient_id
            )
            .with_for_update()
            .first()
        )

        if patient is None:
            raise ValueError(
                "Patient not found."
            )

        review = CaregiverReview(
            assignment_id=assignment.id,
            caregiver_id=assignment.caregiver_id,
            guardian_id=guardian.id,
            patient_id=assignment.patient_id,
            rating=rating,
            comment=cleaned_comment,
        )

        db.add(review)
        db.flush()

        review_stats = (
            db.query(
                func.avg(
                    CaregiverReview.rating
                ),
                func.count(
                    CaregiverReview.id
                ),
            )
            .filter(
                CaregiverReview.caregiver_id
                == caregiver.id
            )
            .one()
        )

        average_rating, review_count = (
            review_stats
        )

        caregiver.rating = average_rating
        caregiver.review_count = (
            int(review_count)
        )

        now = datetime.now(
            timezone.utc
        )

        assignment.status = (
            CaregiverAssignmentStatus
            .COMPLETED.value
        )
        assignment.guardian_completed_by = (
            guardian.id
        )
        assignment.completed_at = now

        (
            CaregiverService
            .recalculate_patient_care_status(
                db,
                patient=patient,
                exclude_assignment_id=(
                    assignment.id
                ),
            )
        )

        if caregiver.user_id is not None:
            (
                InAppNotificationService
                .create_notification(
                    db,
                    recipient_user_id=(
                        caregiver.user_id
                    ),
                    actor_user_id=(
                        guardian.id
                    ),
                    notification_type=(
                        InAppNotificationType
                        .ASSIGNMENT_COMPLETED
                    ),
                    category=(
                        InAppNotificationCategory
                        .ASSIGNMENT
                    ),
                    priority=(
                        InAppNotificationPriority
                        .NORMAL
                    ),
                    title=(
                        f"{patient.name} 환자 "
                        "돌봄이 완료되었습니다."
                    ),
                    description=(
                        "보호자가 돌봄 완료를 "
                        "확정하고 리뷰를 "
                        "작성했습니다."
                    ),
                    action_url=(
                        "/caregiver/requests"
                    ),
                    dedupe_key=(
                        "assignment-completed:"
                        f"{assignment.id}:"
                        f"{caregiver.user_id}"
                    ),
                    payload={
                        "assignment_id": str(
                            assignment.id
                        ),
                        "patient_id": str(
                            patient.id
                        ),
                    },
                )
            )

        db.commit()
        db.refresh(assignment)

        return assignment
    
    @staticmethod
    def reject_received_assignment(
        db: Session,
        *,
        assignment: CaregiverAssignment,
        caregiver_user: User,
    ) -> CaregiverAssignment:
        if (
            assignment.status
            != CaregiverAssignmentStatus.REQUESTED.value
        ):
            raise ValueError(
                "Only requested assignments can be rejected."
            )

        now = datetime.now(timezone.utc)

        assignment.status = (
            CaregiverAssignmentStatus.REJECTED.value
        )

        # 현재 모델에는 rejected_by/rejected_at이 없으므로
        # MVP에서는 처리 주체와 시각 필드를 재사용합니다.
        assignment.cancelled_by = caregiver_user.id
        assignment.cancelled_at = now

        patient = db.get(
            Patient,
            assignment.patient_id,
        )

        caregiver = (
            db.query(Caregiver)
            .filter(
                Caregiver.user_id
                == caregiver_user.id
            )
            .first()
        )

        patient_name = (
            patient.name
            if patient is not None
            else "환자"
        )

        caregiver_name = (
            caregiver.name
            if caregiver is not None
            else "간병인"
        )

        (
            InAppNotificationService
            .create_notification(
                db,
                recipient_user_id=(
                    assignment.guardian_id
                ),
                actor_user_id=(
                    caregiver_user.id
                ),
                notification_type=(
                    InAppNotificationType
                    .ASSIGNMENT_REJECTED
                ),
                category=(
                    InAppNotificationCategory
                    .ASSIGNMENT
                ),
                priority=(
                    InAppNotificationPriority
                    .HIGH
                ),
                title=(
                    f"{caregiver_name} 간병인이 "
                    f"{patient_name} 환자 "
                    "배정 요청을 거절했습니다."
                ),
                description=(
                    "다른 간병인을 선택해 "
                    "새 배정 요청을 진행해 주세요."
                ),
                action_url=(
                    "/guardian/caregivers"
                ),
                dedupe_key=(
                    "assignment-rejected:"
                    f"{assignment.id}:"
                    f"{assignment.guardian_id}"
                ),
                payload={
                    "assignment_id": str(
                        assignment.id
                    ),
                    "patient_id": str(
                        assignment.patient_id
                    ),
                },
            )
        )

        db.commit()
        db.refresh(assignment)

        return assignment

    @staticmethod
    def get_assignment_read(
        db: Session,
        assignment_id: UUID,
    ) -> CaregiverAssignmentRead | None:
        row = (
            db.query(
                CaregiverAssignment,
                Patient,
                User,
                Caregiver,
            )
            .join(
                Patient,
                CaregiverAssignment.patient_id
                == Patient.id,
            )
            .join(
                User,
                CaregiverAssignment.guardian_id
                == User.id,
            )
            .join(
                Caregiver,
                CaregiverAssignment.caregiver_id
                == Caregiver.id,
            )
            .filter(
                CaregiverAssignment.id == assignment_id
            )
            .first()
        )

        if row is None:
            return None

        assignment, patient, guardian, caregiver = row

        return CaregiverService._build_assignment_read(
            assignment,
            patient,
            guardian,
            caregiver,
        )

    @staticmethod
    def list_admin_assignments(
        db: Session,
        *,
        skip: int = 0,
        limit: int = 50,
        status: str | None = None,
        patient_id: UUID | None = None,
        guardian_id: UUID | None = None,
        caregiver_id: UUID | None = None,
    ) -> list[CaregiverAssignmentRead]:
        query = (
            db.query(CaregiverAssignment, Patient, User, Caregiver)
            .join(Patient, CaregiverAssignment.patient_id == Patient.id)
            .join(User, CaregiverAssignment.guardian_id == User.id)
            .join(Caregiver, CaregiverAssignment.caregiver_id == Caregiver.id)
        )

        if status:
            query = query.filter(CaregiverAssignment.status == status)
        if patient_id:
            query = query.filter(CaregiverAssignment.patient_id == patient_id)
        if guardian_id:
            query = query.filter(CaregiverAssignment.guardian_id == guardian_id)
        if caregiver_id:
            query = query.filter(CaregiverAssignment.caregiver_id == caregiver_id)

        rows = (
            query.order_by(CaregiverAssignment.created_at.desc(), CaregiverAssignment.id.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )
        return [
            CaregiverService._build_assignment_read(assignment, patient, guardian, caregiver)
            for assignment, patient, guardian, caregiver in rows
        ]

    @staticmethod
    def cancel_guardian_assignment(
        db: Session,
        assignment: CaregiverAssignment,
        guardian: User,
    ) -> CaregiverAssignment:
        current_status = assignment.status

        if (
            current_status
            not in CaregiverService
            .GUARDIAN_CANCELLABLE_ASSIGNMENT_STATUSES
        ):
            raise ValueError(
                "Only REQUESTED, ACCEPTED, or ACTIVE "
                "assignments can be cancelled."
            )

        if (
            current_status
            == CaregiverAssignmentStatus.ACTIVE.value
            and assignment
            .caregiver_completion_requested_at
            is not None
        ):
            raise ValueError(
                "Guardian cannot cancel an assignment "
                "after care completion has been requested."
            )

        patient = None
        other_confirmed_assignments: list[
            CaregiverAssignment
        ] = []

        # 확정되거나 진행 중인 배정을 취소할 때는
        # 환자 상태도 같은 트랜잭션에서 조정합니다.
        if current_status in {
            CaregiverAssignmentStatus.ACCEPTED.value,
            CaregiverAssignmentStatus.ACTIVE.value,
        }:
            patient = (
                db.query(Patient)
                .filter(
                    Patient.id == assignment.patient_id
                )
                .with_for_update()
                .first()
            )

            other_confirmed_assignments = (
                db.query(CaregiverAssignment)
                .filter(
                    CaregiverAssignment.patient_id
                    == assignment.patient_id,
                    CaregiverAssignment.id
                    != assignment.id,
                    CaregiverAssignment.status.in_(
                        [
                            CaregiverAssignmentStatus
                            .ACCEPTED.value,
                            CaregiverAssignmentStatus
                            .ACTIVE.value,
                        ]
                    ),
                )
                .with_for_update()
                .all()
            )

        now = datetime.now(timezone.utc)

        assignment.status = (
            CaregiverAssignmentStatus.CANCELLED.value
        )
        assignment.cancelled_by = guardian.id
        assignment.cancelled_at = now

        if patient is not None:
            has_other_active = any(
                item.status
                == CaregiverAssignmentStatus.ACTIVE.value
                for item in other_confirmed_assignments
            )

            has_other_accepted = any(
                item.status
                == CaregiverAssignmentStatus.ACCEPTED.value
                for item in other_confirmed_assignments
            )

            if has_other_active:
                patient.care_status = "ACTIVE"
            elif has_other_accepted:
                patient.care_status = "ASSIGNED"
            else:
                patient.care_status = "REGISTERED"


        notification_patient = (
            patient
            if patient is not None
            else db.get(
                Patient,
                assignment.patient_id,
            )
        )

        notification_caregiver = (
            db.get(
                Caregiver,
                assignment.caregiver_id,
            )
        )

        if (
            notification_caregiver
            is not None
            and notification_caregiver
            .user_id
            is not None
        ):
            patient_name = (
                notification_patient.name
                if notification_patient
                is not None
                else "환자"
            )

            (
                InAppNotificationService
                .create_notification(
                    db,
                    recipient_user_id=(
                        notification_caregiver
                        .user_id
                    ),
                    actor_user_id=(
                        guardian.id
                    ),
                    notification_type=(
                        InAppNotificationType
                        .ASSIGNMENT_CANCELLED
                    ),
                    category=(
                        InAppNotificationCategory
                        .ASSIGNMENT
                    ),
                    priority=(
                        InAppNotificationPriority
                        .HIGH
                    ),
                    title=(
                        f"{patient_name} 환자 "
                        "배정이 취소되었습니다."
                    ),
                    description=(
                        "보호자가 배정을 "
                        "취소했습니다. 예정된 "
                        "근무 일정을 확인해 주세요."
                    ),
                    action_url=(
                        "/caregiver/requests"
                    ),
                    dedupe_key=(
                        "assignment-guardian-"
                        "cancelled:"
                        f"{assignment.id}:"
                        f"{notification_caregiver.user_id}"
                    ),
                    payload={
                        "assignment_id": str(
                            assignment.id
                        ),
                        "patient_id": str(
                            assignment.patient_id
                        ),
                        "reason": (
                            "GUARDIAN_CANCELLED"
                        ),
                    },
                )
            )

        db.commit()
        db.refresh(assignment)

        return assignment

    @staticmethod
    def cancel_admin_assignment(
        db: Session,
        assignment: CaregiverAssignment,
        admin: User,
    ) -> CaregiverAssignment:
        current_status = assignment.status

        if (
            current_status
            not in CaregiverService
            .ADMIN_CANCELLABLE_ASSIGNMENT_STATUSES
        ):
            raise ValueError(
                "Only REQUESTED, ACCEPTED, or ACTIVE "
                "assignments can be cancelled by an admin."
            )

        patient = None

        other_confirmed_assignments: list[
            CaregiverAssignment
        ] = []

        # 수락되거나 진행 중인 배정을 취소하면
        # 환자의 돌봄 상태도 함께 재계산합니다.
        if current_status in {
            CaregiverAssignmentStatus
            .ACCEPTED.value,
            CaregiverAssignmentStatus
            .ACTIVE.value,
        }:
            patient = (
                db.query(Patient)
                .filter(
                    Patient.id
                    == assignment.patient_id
                )
                .with_for_update()
                .first()
            )

            other_confirmed_assignments = (
                db.query(
                    CaregiverAssignment
                )
                .filter(
                    CaregiverAssignment
                    .patient_id
                    == assignment.patient_id,

                    CaregiverAssignment.id
                    != assignment.id,

                    CaregiverAssignment.status
                    .in_(
                        [
                            CaregiverAssignmentStatus
                            .ACCEPTED.value,

                            CaregiverAssignmentStatus
                            .ACTIVE.value,
                        ]
                    ),
                )
                .with_for_update()
                .all()
            )

        now = datetime.now(timezone.utc)

        assignment.status = (
            CaregiverAssignmentStatus
            .CANCELLED.value
        )
        assignment.cancelled_by = admin.id
        assignment.cancelled_at = now

        if patient is not None:
            has_other_active = any(
                item.status
                == CaregiverAssignmentStatus
                .ACTIVE.value
                for item
                in other_confirmed_assignments
            )

            has_other_accepted = any(
                item.status
                == CaregiverAssignmentStatus
                .ACCEPTED.value
                for item
                in other_confirmed_assignments
            )

            if has_other_active:
                patient.care_status = "ACTIVE"

            elif has_other_accepted:
                patient.care_status = (
                    "ASSIGNED"
                )

            else:
                patient.care_status = (
                    "REGISTERED"
                )

        notification_patient = (
            patient
            if patient is not None
            else db.get(
                Patient,
                assignment.patient_id,
            )
        )

        notification_caregiver = (
            db.get(
                Caregiver,
                assignment.caregiver_id,
            )
        )

        patient_name = (
            notification_patient.name
            if notification_patient
            is not None
            else "환자"
        )

        (
            InAppNotificationService
            .create_notification(
                db,
                recipient_user_id=(
                    assignment.guardian_id
                ),
                actor_user_id=(
                    admin.id
                ),
                notification_type=(
                    InAppNotificationType
                    .ASSIGNMENT_CANCELLED
                ),
                category=(
                    InAppNotificationCategory
                    .ASSIGNMENT
                ),
                priority=(
                    InAppNotificationPriority
                    .HIGH
                ),
                title=(
                    f"{patient_name} 환자 "
                    "배정이 관리자에 의해 "
                    "취소되었습니다."
                ),
                description=(
                    "배정 현황을 확인하고 "
                    "필요한 경우 새 간병인 "
                    "배정을 진행해 주세요."
                ),
                action_url=(
                    "/guardian/caregivers"
                ),
                dedupe_key=(
                    "assignment-admin-"
                    "cancelled-guardian:"
                    f"{assignment.id}:"
                    f"{assignment.guardian_id}"
                ),
                payload={
                    "assignment_id": str(
                        assignment.id
                    ),
                    "patient_id": str(
                        assignment.patient_id
                    ),
                    "reason": (
                        "ADMIN_CANCELLED"
                    ),
                },
            )
        )

        if (
            notification_caregiver
            is not None
            and notification_caregiver
            .user_id
            is not None
        ):
            (
                InAppNotificationService
                .create_notification(
                    db,
                    recipient_user_id=(
                        notification_caregiver
                        .user_id
                    ),
                    actor_user_id=(
                        admin.id
                    ),
                    notification_type=(
                        InAppNotificationType
                        .ASSIGNMENT_CANCELLED
                    ),
                    category=(
                        InAppNotificationCategory
                        .ASSIGNMENT
                    ),
                    priority=(
                        InAppNotificationPriority
                        .HIGH
                    ),
                    title=(
                        f"{patient_name} 환자 "
                        "배정이 관리자에 의해 "
                        "취소되었습니다."
                    ),
                    description=(
                        "예정된 근무와 환자 목록을 "
                        "다시 확인해 주세요."
                    ),
                    action_url=(
                        "/caregiver/requests"
                    ),
                    dedupe_key=(
                        "assignment-admin-"
                        "cancelled-caregiver:"
                        f"{assignment.id}:"
                        f"{notification_caregiver.user_id}"
                    ),
                    payload={
                        "assignment_id": str(
                            assignment.id
                        ),
                        "patient_id": str(
                            assignment.patient_id
                        ),
                        "reason": (
                            "ADMIN_CANCELLED"
                        ),
                    },
                )
            )

        db.commit()
        db.refresh(assignment)

        return assignment

    @staticmethod
    def update_admin_assignment(
        db: Session,
        assignment: CaregiverAssignment,
        admin: User,
        update_data: dict,
    ) -> CaregiverAssignment:
        current_status = assignment.status

        if (
            current_status
            not in CaregiverService.ADMIN_ALLOWED_ASSIGNMENT_STATUSES
        ):
            raise ValueError(
                f"Invalid current assignment status: {current_status}."
            )

        caregiver_id = update_data.get("caregiver_id")

        # 간병인 변경은 REQUESTED 상태에서만 허용합니다.
        if (
            caregiver_id is not None
            and caregiver_id != assignment.caregiver_id
        ):
            if (
                current_status
                != CaregiverAssignmentStatus.REQUESTED.value
            ):
                raise ValueError(
                    "Caregiver can only be changed while "
                    "the assignment is requested."
                )

            caregiver = CaregiverService.get_active_caregiver(
                db,
                caregiver_id,
            )

            if caregiver is None:
                raise ValueError("Caregiver not found.")

            duplicate_assignment = (
                CaregiverService.get_active_assignment_for_pair(
                    db,
                    patient_id=assignment.patient_id,
                    caregiver_id=caregiver_id,
                )
            )

            if (
                duplicate_assignment is not None
                and duplicate_assignment.id != assignment.id
            ):
                raise ValueError(
                    "An active caregiver assignment already "
                    "exists for this patient and caregiver."
                )

        # 요청에 날짜가 포함되지 않았다면 기존 날짜를 사용합니다.
        start_date = update_data.get(
            "start_date",
            assignment.start_date,
        )
        end_date = update_data.get(
            "end_date",
            assignment.end_date,
        )

        # 종료일이 시작일보다 빠른 기본적인 날짜 오류를 검증합니다.
        CaregiverService._validate_assignment_dates(
            start_date,
            end_date,
        )

        requested_status = update_data.get("status")

        status_changed = (
            requested_status is not None
            and requested_status != current_status
        )

        if requested_status is not None:
            if (
                requested_status
                not in CaregiverService.ADMIN_ALLOWED_ASSIGNMENT_STATUSES
            ):
                raise ValueError(
                    "Invalid assignment status."
                )

        # 상태가 변경되는 경우 허용된 전이인지 확인합니다.
        if status_changed:
            allowed_statuses = (
                CaregiverService
                .ADMIN_ASSIGNMENT_STATUS_TRANSITIONS[
                    current_status
                ]
            )

            if requested_status not in allowed_statuses:
                raise ValueError(
                    "Assignment status cannot change from "
                    f"{current_status} to {requested_status}."
                )

        # 이미 ACTIVE 또는 COMPLETED인 배정의 날짜만 수정할 때도
        # 실제 유효 기간 검증이 실행되어야 합니다.
        dates_changed = (
            "start_date" in update_data
            or "end_date" in update_data
        )

        effective_status = (
            requested_status
            if requested_status is not None
            else current_status
        )

        if status_changed or dates_changed:
            CaregiverService._validate_assignment_effective_dates(
                effective_status,
                start_date,
                end_date,
            )

        # ACTIVE 전환 시 같은 환자에게 다른 확정 배정이 있는지
        # 잠금 조회로 다시 확인합니다.
        if (
            status_changed
            and requested_status
            == CaregiverAssignmentStatus.ACTIVE.value
        ):
            existing_confirmed_assignment = (
                db.query(CaregiverAssignment)
                .filter(
                    CaregiverAssignment.patient_id
                    == assignment.patient_id,
                    CaregiverAssignment.id
                    != assignment.id,
                    CaregiverAssignment.status.in_(
                        [
                            CaregiverAssignmentStatus
                            .ACCEPTED.value,
                            CaregiverAssignmentStatus
                            .ACTIVE.value,
                        ]
                    ),
                )
                .with_for_update()
                .first()
            )

            if existing_confirmed_assignment is not None:
                raise ValueError(
                    "The patient already has another "
                    "confirmed caregiver assignment."
                )

        if status_changed:
            now = datetime.now(timezone.utc)

            # ACTIVE 전환 처리자와 시각을 기록합니다.
            if (
                requested_status
                == CaregiverAssignmentStatus.ACTIVE.value
                and assignment.approved_at is None
            ):
                assignment.approved_by = admin.id
                assignment.approved_at = now

            # CANCELLED 전환 처리자와 시각을 기록합니다.
            if (
                requested_status
                == CaregiverAssignmentStatus.CANCELLED.value
                and assignment.cancelled_at is None
            ):
                assignment.cancelled_by = admin.id
                assignment.cancelled_at = now

            patient = CaregiverService.get_patient(
                db,
                assignment.patient_id,
            )

            if patient is not None:
                if (
                    requested_status
                    == CaregiverAssignmentStatus.ACTIVE.value
                ):
                    patient.care_status = "ACTIVE"

                elif (
                    requested_status
                    == CaregiverAssignmentStatus.COMPLETED.value
                ):
                    patient.care_status = "REGISTERED"

                elif (
                    requested_status
                    == CaregiverAssignmentStatus.CANCELLED.value
                    and current_status
                    in {
                        CaregiverAssignmentStatus.ACCEPTED.value,
                        CaregiverAssignmentStatus.ACTIVE.value,
                    }
                ):
                    patient.care_status = "REGISTERED"

        # 검증이 끝난 뒤에만 실제 필드에 값을 반영합니다.
        for field, value in update_data.items():
            setattr(
                assignment,
                field,
                value,
            )

        db.commit()
        db.refresh(assignment)

        return assignment

    @staticmethod
    def count_assignments_by_patient(db: Session, patient_ids: list[UUID]) -> dict[UUID, int]:
        if not patient_ids:
            return {}

        rows = (
            db.query(CaregiverAssignment.patient_id, func.count(CaregiverAssignment.id))
            .filter(CaregiverAssignment.patient_id.in_(patient_ids))
            .group_by(CaregiverAssignment.patient_id)
            .all()
        )
        return {patient_id: count for patient_id, count in rows}

    @staticmethod
    def _build_assignment_read(
        assignment: CaregiverAssignment,
        patient: Patient | None,
        guardian: User | None,
        caregiver: Caregiver | None,
    ) -> CaregiverAssignmentRead:
        return CaregiverAssignmentRead(
            id=assignment.id,
            patient_id=assignment.patient_id,
            report_revision_id=assignment.report_revision_id,
            guardian_id=assignment.guardian_id,
            caregiver_id=assignment.caregiver_id,
            patient_name=patient.name if patient is not None else None,
            patient_gender=patient.gender if patient is not None else None,
            guardian_name=guardian.name if guardian is not None else None,
            caregiver_name=caregiver.name if caregiver is not None else None,
            hourly_rate=assignment.hourly_rate,
            start_date=assignment.start_date,
            end_date=assignment.end_date,
            status=assignment.status,
            memo=assignment.memo,
            requested_by=assignment.requested_by,
            approved_by=assignment.approved_by,
            cancelled_by=assignment.cancelled_by,
            caregiver_completion_requested_by=(
                assignment
                .caregiver_completion_requested_by
            ),
            guardian_completed_by=(
                assignment.guardian_completed_by
            ),
            requested_at=assignment.requested_at,
            approved_at=assignment.approved_at,
            cancelled_at=assignment.cancelled_at,
            caregiver_completion_requested_at=(
                assignment
                .caregiver_completion_requested_at
            ),
            completed_at=assignment.completed_at,
            created_at=assignment.created_at,
            updated_at=assignment.updated_at,
        )

    @staticmethod
    def _validate_assignment_dates(
        start_date: date,
        end_date: date,
    ) -> None:
        if start_date is not None and end_date is not None and end_date < start_date:
            raise ValueError("Assignment end date cannot be before start date.")

    @staticmethod
    def _validate_assignment_effective_dates(
        assignment_status: str,
        start_date: date | None,
        end_date: date | None,
        *,
        reference_date: date | None = None,
    ) -> None:
        if assignment_status not in {
            CaregiverAssignmentStatus.ACTIVE.value,
            CaregiverAssignmentStatus.COMPLETED.value,
        }:
            return

        if start_date is None or end_date is None:
            raise ValueError(
                "Start date and end date are required "
                "for active or completed assignments."
            )

        effective_date = reference_date or get_service_today()

        if (
            assignment_status
            == CaregiverAssignmentStatus.ACTIVE.value
        ):
            if not (
                start_date
                <= effective_date
                <= end_date
            ):
                raise ValueError(
                    "ACTIVE assignments require today's date "
                    "to be within the assignment period."
                )

        if (
            assignment_status
            == CaregiverAssignmentStatus.COMPLETED.value
            and end_date > effective_date
        ):
            raise ValueError(
                "COMPLETED assignments require the end date "
                "to be today or earlier."
            )