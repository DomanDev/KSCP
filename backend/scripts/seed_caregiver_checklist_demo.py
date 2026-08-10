from datetime import datetime, timedelta, timezone
from decimal import Decimal

from app.core.service_time import get_service_today
from app.db.session import SessionLocal
from app.models.ai_report import (
    AIReport,
    AIReportGenerationStatus,
)
from app.models.care_record import CareRecord
from app.models.caregiver import (
    Caregiver,
    CaregiverStatus,
)
from app.models.caregiver_assignment import (
    CaregiverAssignment,
    CaregiverAssignmentStatus,
)
from app.models.patient import Patient
from app.models.report_revision import (
    ReportRevision,
    ReportRevisionStatus,
)
from app.models.survey import (
    Survey,
    SurveyResponse,
    SurveyResponseStatus,
)
from app.models.user import User, UserRole
from app.services.auth_service import AuthService


DEMO_MARKER = "caregiver-checklist-demo-v1"

DEMO_USERS = {
    UserRole.GUARDIAN: {
        "email": "guardian@test.com",
        "name": "체크리스트 보호자",
        "phone": "010-3000-1000",
    },
    UserRole.CAREGIVER: {
        "email": "caregiver@test.com",
        "name": "체크리스트 간병인",
        "phone": "010-3000-2000",
    },
    UserRole.ADMIN: {
        "email": "admin@test.com",
        "name": "체크리스트 관리자",
        "phone": "010-3000-3000",
    },
}

PATIENT_NAMES = {
    "PENDING": [
        "김진행",
        "이도움",
        "박돌봄",
    ],
    "COMPLETED": [
        "최완료",
        "정안심",
        "한보람",
    ],
    "NO_TASKS": [
        "윤휴무",
        "장대기",
        "임여유",
    ],
}

DAY_NAMES = [
    "월요일",
    "화요일",
    "수요일",
    "목요일",
    "금요일",
    "토요일",
    "일요일",
]

TASKS = [
    {
        "time": "09:00",
        "category": "신체 돌봄",
        "title": "아침 위생 확인",
        "detail": "세면과 옷차림을 지원합니다.",
        "reason": "일상생활 유지",
        "priority": "NORMAL",
        "required": True,
    },
    {
        "time": "12:00",
        "category": "식사·영양",
        "title": "점심 식사 지원",
        "detail": "식사 준비와 섭취 상태를 확인합니다.",
        "reason": "규칙적인 영양 섭취",
        "priority": "NORMAL",
        "required": True,
    },
    {
        "time": "15:00",
        "category": "인지 활동",
        "title": "오후 대화 활동",
        "detail": "가벼운 대화와 회상 활동을 진행합니다.",
        "reason": "정서·인지 활동 지원",
        "priority": "NORMAL",
        "required": False,
    },
]


def get_or_create_user(
    db,
    role: UserRole,
) -> User:
    values = DEMO_USERS[role]
    user = (
        db.query(User)
        .filter(User.email == values["email"])
        .first()
    )

    if user is None:
        user = User(
            email=values["email"],
            name=values["name"],
            phone=values["phone"],
            password_hash=(
                AuthService.hash_password(
                    "test1234!"
                )
            ),
            role=role.value,
            is_active=True,
            is_verified=True,
        )
        db.add(user)
        db.flush()
        return user

    if user.role != role.value:
        raise RuntimeError(
            f"{values['email']} role must be {role.value}."
        )

    if not user.phone:
        user.phone = values["phone"]
    if not user.name:
        user.name = values["name"]
    user.is_active = True
    user.is_verified = True
    db.flush()
    return user


def get_or_create_caregiver(
    db,
    user: User,
) -> Caregiver:
    caregiver = (
        db.query(Caregiver)
        .filter(Caregiver.user_id == user.id)
        .first()
    )

    if caregiver is not None:
        caregiver.status = CaregiverStatus.ACTIVE.value
        return caregiver

    caregiver = Caregiver(
        user_id=user.id,
        name=user.name or "체크리스트 간병인",
        phone=user.phone,
        services=[
            "신체 돌봄",
            "식사·영양",
            "인지 활동",
        ],
        service_regions=["서울"],
        languages=["한국어"],
        certifications=["요양보호사"],
        preferred_work_types=["방문형"],
        availability={},
        base_hourly_rate=Decimal("20000"),
        status=CaregiverStatus.ACTIVE.value,
        profile={"is_dev_profile": True},
    )
    db.add(caregiver)
    db.flush()
    return caregiver


def delete_previous_demo_data(db) -> None:
    patients = (
        db.query(Patient)
        .filter(Patient.memo == DEMO_MARKER)
        .all()
    )
    patient_ids = [patient.id for patient in patients]

    if not patient_ids:
        return

    assignments = (
        db.query(CaregiverAssignment)
        .filter(
            CaregiverAssignment.patient_id.in_(patient_ids)
        )
        .all()
    )
    assignment_ids = [item.id for item in assignments]

    responses = (
        db.query(SurveyResponse)
        .filter(SurveyResponse.patient_id.in_(patient_ids))
        .all()
    )
    response_ids = [item.id for item in responses]

    reports = (
        db.query(AIReport)
        .filter(AIReport.survey_response_id.in_(response_ids))
        .all()
        if response_ids
        else []
    )
    report_ids = [item.id for item in reports]

    if assignment_ids:
        db.query(CareRecord).filter(
            CareRecord.assignment_id.in_(assignment_ids)
        ).delete(synchronize_session=False)

        db.query(CaregiverAssignment).filter(
            CaregiverAssignment.id.in_(assignment_ids)
        ).delete(synchronize_session=False)

    if report_ids:
        db.query(ReportRevision).filter(
            ReportRevision.ai_report_id.in_(report_ids)
        ).delete(synchronize_session=False)

        db.query(AIReport).filter(
            AIReport.id.in_(report_ids)
        ).delete(synchronize_session=False)

    if response_ids:
        db.query(SurveyResponse).filter(
            SurveyResponse.id.in_(response_ids)
        ).delete(synchronize_session=False)

    db.query(Patient).filter(
        Patient.id.in_(patient_ids)
    ).delete(synchronize_session=False)
    db.flush()


def build_weekly_schedule(
    *,
    has_tasks: bool,
) -> list[dict[str, object]]:
    return [
        {
            "day": day,
            "tasks": TASKS if has_tasks else [],
        }
        for day in DAY_NAMES
    ]


def build_item_ids(
    assignment: CaregiverAssignment,
) -> list[str]:
    return [
        "-".join(
            [
                str(assignment.id),
                str(task["time"]),
                str(task["title"]),
                str(index),
            ]
        )
        for index, task in enumerate(TASKS)
    ]


def create_demo_patient(
    db,
    *,
    index: int,
    state: str,
    name: str,
    checked_count: int,
    survey: Survey,
    guardian: User,
    caregiver: Caregiver,
    admin: User,
) -> None:
    today = get_service_today()
    now = datetime.now(timezone.utc)
    has_tasks = state != "NO_TASKS"

    patient = Patient(
        guardian_id=guardian.id,
        name=name,
        birth_date=today.replace(
            year=today.year - (70 + index)
        ),
        gender=(
            "FEMALE" if index % 2 else "MALE"
        ),
        relation="부모",
        phone=f"010-4100-{index:04d}",
        diagnosis="체크리스트 설명용 예시",
        cognitive_status="정상",
        mobility_status="자립 보행",
        address="서울특별시 관악구 테스트로 10",
        memo=DEMO_MARKER,
        care_status="ACTIVE",
        profile={
            "demo_source": DEMO_MARKER,
            "checklist_state": state,
        },
    )
    db.add(patient)
    db.flush()

    response = SurveyResponse(
        user_id=guardian.id,
        survey_id=survey.id,
        patient_id=patient.id,
        answers={
            "demo_source": DEMO_MARKER,
            "care_needed_reason": "체크리스트 화면 설명용 데이터",
        },
        status=SurveyResponseStatus.APPROVED.value,
        submitted_at=now,
    )
    db.add(response)
    db.flush()

    final_result = {
        "format": "structured_care_report_v1",
        "weeklySchedule": build_weekly_schedule(
            has_tasks=has_tasks
        ),
        "vipPlan": {
            "title": "체크리스트 설명용 케어 계획",
            "subtitle": checklist_state_label(state),
        },
    }

    report = AIReport(
        survey_response_id=response.id,
        user_id=guardian.id,
        provider="checklist-demo",
        model_name="demo",
        prompt_version="checklist_demo_v1",
        prompt_input_summary={
            "demo_source": DEMO_MARKER
        },
        original_result=final_result,
        generation_status=(
            AIReportGenerationStatus.GENERATED.value
        ),
        generated_at=now,
    )
    db.add(report)
    db.flush()

    revision = ReportRevision(
        ai_report_id=report.id,
        survey_response_id=response.id,
        user_id=guardian.id,
        revised_result=final_result,
        revision_note="체크리스트 화면 설명용 검토본",
        review_status=ReportRevisionStatus.APPROVED.value,
        reviewed_by=admin.id,
        approved_by=admin.id,
        reviewed_at=now,
        approved_at=now,
    )
    db.add(revision)
    db.flush()

    assignment = CaregiverAssignment(
        patient_id=patient.id,
        guardian_id=guardian.id,
        caregiver_id=caregiver.id,
        report_revision_id=revision.id,
        hourly_rate=Decimal("20000"),
        start_date=today - timedelta(days=7),
        end_date=today + timedelta(days=30),
        status=CaregiverAssignmentStatus.ACTIVE.value,
        memo=DEMO_MARKER,
        requested_by=guardian.id,
        approved_by=caregiver.user_id,
        approved_at=now,
    )
    db.add(assignment)
    db.flush()

    if not has_tasks:
        return

    item_ids = build_item_ids(assignment)
    record = CareRecord(
        assignment_id=assignment.id,
        patient_id=patient.id,
        caregiver_id=caregiver.id,
        care_date=today,
        checklist={},
        schedule_checklist={
            "report_revision_id": str(revision.id),
            "item_ids": item_ids,
            "checked_item_ids": item_ids[:checked_count],
        },
        observation={},
        meals={},
        bowel_sleep={},
        handover={},
        risk_level="NORMAL",
    )
    db.add(record)


def checklist_state_label(state: str) -> str:
    return {
        "PENDING": "진행 필요",
        "COMPLETED": "오늘 완료",
        "NO_TASKS": "오늘 일정 없음",
    }[state]


def seed_checklist_demo() -> None:
    db = SessionLocal()

    try:
        survey = (
            db.query(Survey)
            .filter(Survey.is_active.is_(True))
            .order_by(
                Survey.version.desc(),
                Survey.updated_at.desc(),
            )
            .first()
        )

        if survey is None:
            raise RuntimeError(
                "Active survey not found. Run scripts.seed_dev first."
            )

        guardian = get_or_create_user(
            db,
            UserRole.GUARDIAN,
        )
        caregiver_user = get_or_create_user(
            db,
            UserRole.CAREGIVER,
        )
        admin = get_or_create_user(
            db,
            UserRole.ADMIN,
        )
        caregiver = get_or_create_caregiver(
            db,
            caregiver_user,
        )

        delete_previous_demo_data(db)

        created = 0
        for state, names in PATIENT_NAMES.items():
            for group_index, name in enumerate(names):
                checked_count = 0
                if state == "PENDING":
                    checked_count = group_index
                elif state == "COMPLETED":
                    checked_count = len(TASKS)

                create_demo_patient(
                    db,
                    index=created + 1,
                    state=state,
                    name=name,
                    checked_count=checked_count,
                    survey=survey,
                    guardian=guardian,
                    caregiver=caregiver,
                    admin=admin,
                )
                created += 1

        db.commit()
        print(
            "Created 9 checklist demo patients: "
            "3 pending, 3 completed, 3 without tasks."
        )
        print(
            "Use the CAREGIVER dev login "
            "and open /caregiver/checklist."
        )
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_checklist_demo()
