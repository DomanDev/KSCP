from __future__ import annotations

from decimal import Decimal
from typing import Any

from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import SessionLocal
from app.models.caregiver import Caregiver, CaregiverStatus
from app.models.survey import Survey, SurveyQuestion, SurveyQuestionType
from app.models.user import User, UserRole
from app.schemas.user import UserCreate
from app.services.auth_service import AuthService


TEST_PASSWORD = "test1234!"

SURVEY_TITLE = "보호자 환자 케어 설문"
SURVEY_DESCRIPTION = (
    "환자의 일상생활 수행 능력, 복약 정보, 생활 습관과 "
    "희망 돌봄 조건을 확인하기 위한 개발용 설문입니다."
)
SURVEY_VERSION = 1


TEST_USERS: list[dict[str, Any]] = [
    {
        "email": "admin@test.com",
        "name": "관리자",
        "role": UserRole.ADMIN,
    },
    {
        "email": "guardian@test.com",
        "name": "보호자",
        "role": UserRole.GUARDIAN,
    },
    {
        "email": "caregiver@test.com",
        "name": "테스트 간병인",
        "role": UserRole.CAREGIVER,
    },
]


QUESTION_DEFINITIONS: list[dict[str, Any]] = [
    {
        "question_key": "adl_meal",
        "question_text": "환자는 식사를 어느 정도 스스로 수행할 수 있습니까?",
        "question_type": SurveyQuestionType.SINGLE_CHOICE.value,
        "options": {
            "choices": ["독립", "부분 보조", "완전 보조"],
        },
        "is_required": True,
    },
    {
        "question_key": "adl_mobility",
        "question_text": "환자는 이동을 어느 정도 스스로 수행할 수 있습니까?",
        "question_type": SurveyQuestionType.SINGLE_CHOICE.value,
        "options": {
            "choices": ["독립", "부분 보조", "완전 보조"],
        },
        "is_required": True,
    },
    {
        "question_key": "iadl_medication",
        "question_text": "환자는 복약 관리를 어느 정도 스스로 수행할 수 있습니까?",
        "question_type": SurveyQuestionType.SINGLE_CHOICE.value,
        "options": {
            "choices": ["독립", "부분 보조", "완전 보조"],
        },
        "is_required": True,
    },
    {
        "question_key": "medication_notes",
        "question_text": "현재 복용 중인 약과 복용 시간을 작성해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "options": None,
        "is_required": False,
    },
    {
        "question_key": "daily_routine",
        "question_text": "환자의 평소 하루 일과를 작성해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "options": None,
        "is_required": True,
    },
    {
        "question_key": "risk_behaviors",
        "question_text": "환자에게 관찰되는 행동을 선택해 주세요.",
        "question_type": SurveyQuestionType.MULTIPLE_CHOICE.value,
        "options": {
            "choices": [
                "배회",
                "야간 각성",
                "환각",
                "공격성",
                "낙상 위험",
                "해당 없음",
            ],
        },
        "is_required": True,
    },
    {
        "question_key": "emergency_hospital",
        "question_text": "응급 상황 시 우선 방문할 병원 정보를 작성해 주세요.",
        "question_type": SurveyQuestionType.TEXT.value,
        "options": None,
        "is_required": False,
    },
    {
        "question_key": "work_days",
        "question_text": "희망하는 간병 요일을 선택해 주세요.",
        "question_type": SurveyQuestionType.MULTIPLE_CHOICE.value,
        "options": {
            "choices": [
                "월요일",
                "화요일",
                "수요일",
                "목요일",
                "금요일",
                "토요일",
                "일요일",
            ],
        },
        "is_required": True,
    },
    {
        "question_key": "work_time",
        "question_text": "희망하는 간병 시간을 작성해 주세요.",
        "question_type": SurveyQuestionType.TEXT.value,
        "options": None,
        "is_required": True,
    },
    {
        "question_key": "break_time",
        "question_text": "간병인 휴게시간과 관련된 요청사항을 작성해 주세요.",
        "question_type": SurveyQuestionType.TEXT.value,
        "options": None,
        "is_required": False,
    },
    {
        "question_key": "guardian_request",
        "question_text": "간병인에게 전달할 보호자 요청사항을 작성해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "options": None,
        "is_required": False,
    },
    {
        "question_key": "special_note",
        "question_text": "그 밖의 특이사항이 있다면 작성해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "options": None,
        "is_required": False,
    },
]


def upsert_test_user(
    db: Session,
    *,
    email: str,
    name: str,
    role: UserRole,
) -> User:
    """개발용 사용자를 생성하거나 동일한 테스트 상태로 갱신합니다."""

    user = AuthService.get_user_by_email(db, email)

    if user is None:
        user = AuthService.create_user(
            db,
            UserCreate(
                email=email,
                name=name,
                password=TEST_PASSWORD,
                role=role,
            ),
        )
    else:
        user.name = name
        user.role = role.value

        # 정해진 테스트 계정에 한해서 비밀번호를 초기화합니다.
        user.password_hash = AuthService.hash_password(TEST_PASSWORD)

    user.is_active = True
    user.is_verified = True

    db.flush()
    return user


def seed_test_users(db: Session) -> dict[UserRole, User]:
    users: dict[UserRole, User] = {}

    for user_data in TEST_USERS:
        role = user_data["role"]

        users[role] = upsert_test_user(
            db,
            email=user_data["email"],
            name=user_data["name"],
            role=role,
        )

    return users


def seed_active_survey(db: Session) -> Survey:
    """활성 설문과 문항을 재실행 가능한 방식으로 생성합니다."""

    survey = (
        db.query(Survey)
        .filter(
            Survey.title == SURVEY_TITLE,
            Survey.version == SURVEY_VERSION,
        )
        .first()
    )

    if survey is None:
        survey = Survey(
            title=SURVEY_TITLE,
            description=SURVEY_DESCRIPTION,
            version=SURVEY_VERSION,
            is_active=True,
        )
        db.add(survey)
        db.flush()
    else:
        survey.description = SURVEY_DESCRIPTION
        survey.is_active = True

    # 개발 중에는 seed 설문 하나만 활성 상태로 유지합니다.
    (
        db.query(Survey)
        .filter(Survey.id != survey.id)
        .update(
            {Survey.is_active: False},
            synchronize_session=False,
        )
    )

    existing_questions = {
        question.question_key: question
        for question in (
            db.query(SurveyQuestion)
            .filter(SurveyQuestion.survey_id == survey.id)
            .all()
        )
    }

    seeded_keys: set[str] = set()

    for display_order, question_data in enumerate(
        QUESTION_DEFINITIONS,
        start=1,
    ):
        question_key = question_data["question_key"]
        seeded_keys.add(question_key)

        question = existing_questions.get(question_key)

        if question is None:
            question = SurveyQuestion(
                survey_id=survey.id,
                question_key=question_key,
                question_text=question_data["question_text"],
                question_type=question_data["question_type"],
                options=question_data["options"],
                is_required=question_data["is_required"],
                display_order=display_order,
            )
            db.add(question)
            continue

        question.question_text = question_data["question_text"]
        question.question_type = question_data["question_type"]
        question.options = question_data["options"]
        question.is_required = question_data["is_required"]
        question.display_order = display_order

    # seed 정의에서 제거된 문항은 개발용 설문에서도 제거합니다.
    for question_key, question in existing_questions.items():
        if question_key not in seeded_keys:
            db.delete(question)

    db.flush()
    return survey


def seed_caregiver_profile(
    db: Session,
    caregiver_user: User,
) -> Caregiver:
    """간병인 로그인 계정과 연결된 검색용 프로필을 생성합니다."""

    caregiver = (
        db.query(Caregiver)
        .filter(Caregiver.user_id == caregiver_user.id)
        .first()
    )

    profile_data = {
        "summary": "개발 환경에서 간병인 요청·수락 흐름을 확인하기 위한 계정",
        "available_for_test": True,
    }

    availability = {
        "월": [9, 10, 11, 13, 14, 15, 16, 17],
        "화": [9, 10, 11, 13, 14, 15, 16, 17],
        "수": [9, 10, 11, 13, 14, 15, 16, 17],
        "목": [9, 10, 11, 13, 14, 15, 16, 17],
        "금": [9, 10, 11, 13, 14, 15, 16, 17],
    }

    if caregiver is None:
        caregiver = Caregiver(
            user_id=caregiver_user.id,
            name=caregiver_user.name or "테스트 간병인",
            phone="010-0000-0000",
            gender="FEMALE",
            experience_years=5,
            introduction="환자의 일상생활 지원과 안전 관리를 돕습니다.",
            services=["신체", "이동", "복약", "인지", "정서"],
            service_regions=["서울", "경기"],
            languages=["한국어"],
            certifications=["요양보호사"],
            preferred_work_types=["방문형", "주간"],
            availability=availability,
            base_hourly_rate=Decimal("18000"),
            rating=Decimal("4.80"),
            review_count=12,
            status=CaregiverStatus.ACTIVE.value,
            profile=profile_data,
        )
        db.add(caregiver)
    else:
        caregiver.name = caregiver_user.name or "테스트 간병인"
        caregiver.phone = "010-0000-0000"
        caregiver.experience_years = 5
        caregiver.introduction = "환자의 일상생활 지원과 안전 관리를 돕습니다."
        caregiver.services = ["신체", "이동", "복약", "인지", "정서"]
        caregiver.service_regions = ["서울", "경기"]
        caregiver.languages = ["한국어"]
        caregiver.certifications = ["요양보호사"]
        caregiver.preferred_work_types = ["방문형", "주간"]
        caregiver.availability = availability
        caregiver.base_hourly_rate = Decimal("18000")
        caregiver.rating = Decimal("4.80")
        caregiver.review_count = 12
        caregiver.status = CaregiverStatus.ACTIVE.value
        caregiver.profile = profile_data

    db.flush()
    return caregiver


def seed_development_data() -> None:
    if settings.environment.lower() != "dev":
        raise RuntimeError(
            "개발용 seed는 environment=dev 환경에서만 실행할 수 있습니다."
        )

    db = SessionLocal()

    try:
        users = seed_test_users(db)
        survey = seed_active_survey(db)
        caregiver = seed_caregiver_profile(
            db,
            users[UserRole.CAREGIVER],
        )

        db.commit()

        print("개발용 초기 데이터 생성 완료")
        print(f"- 활성 설문: {survey.title} v{survey.version}")
        print(f"- 설문 문항 수: {len(QUESTION_DEFINITIONS)}")
        print(f"- 테스트 비밀번호: {TEST_PASSWORD}")
        print(f"- 간병인 프로필 ID: {caregiver.id}")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    seed_development_data()