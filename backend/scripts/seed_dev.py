from __future__ import annotations

from decimal import Decimal
from typing import Any

from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import SessionLocal
from app.models.caregiver import Caregiver, CaregiverStatus
from app.models.user import User, UserRole
from app.schemas.user import UserCreate
from app.services.auth_service import AuthService
from scripts.seed_dev_survey import (
    QUESTION_DEFINITIONS as ACTIVE_SURVEY_QUESTION_DEFINITIONS,
    get_or_create_survey,
    deactivate_other_surveys,
    seed_questions,
)

TEST_PASSWORD = "test1234!"

# 개발 및 테스트용 기본 계정 정의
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


def seed_active_survey(db: Session):
    """
    프론트 환자 등록 폼과 일치하는 25문항 개발용 설문을 활성화합니다.
    설문 및 문항 정의는 seed_dev_survey.py의 단일 원천(Single Source of Truth)을 사용합니다.
    """
    survey = get_or_create_survey(db)
    deactivate_other_surveys(db, survey)
    seed_questions(db, survey)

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

        print("✅ 개발용 초기 데이터 생성 완료")
        print(f"- 활성 설문: {survey.title} v{survey.version}")
        print(f"- 설문 문항 수: {len(ACTIVE_SURVEY_QUESTION_DEFINITIONS)}문항 (25개 계약 검증)")
        print(f"- 테스트 비밀번호: {TEST_PASSWORD}")
        print(f"- 간병인 프로필 ID: {caregiver.id}")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    seed_development_data()