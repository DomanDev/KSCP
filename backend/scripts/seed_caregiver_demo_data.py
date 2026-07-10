from __future__ import annotations

import sys
from datetime import date
from decimal import Decimal
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.db.session import SessionLocal
from app.models.caregiver import Caregiver, CaregiverStatus
from app.models.caregiver_assignment import CaregiverAssignment, CaregiverAssignmentStatus
from app.models.patient import Patient
from app.models.user import User, UserRole
from app.services.auth_service import AuthService

DEMO_EMAIL_PREFIX = "caregiver-demo"
DEMO_PASSWORD = "demo-password-123"


def delete_existing_demo_data(db) -> int:
    demo_users = db.query(User).filter(User.email.like(f"{DEMO_EMAIL_PREFIX}-%")).all()
    count = len(demo_users)
    for user in demo_users:
        db.delete(user)
    db.query(Caregiver).filter(Caregiver.name.like("Demo Caregiver %")).delete(
        synchronize_session=False
    )
    db.flush()
    return count


def create_user(db, *, email: str, name: str, role: UserRole, phone: str | None = None) -> User:
    user = User(
        email=email,
        name=name,
        phone=phone,
        password_hash=AuthService.hash_password(DEMO_PASSWORD),
        role=role.value,
        is_active=True,
        is_verified=True,
    )
    db.add(user)
    db.flush()
    return user


def create_caregiver(db, *, index: int, user: User | None = None) -> Caregiver:
    caregiver = Caregiver(
        user_id=user.id if user is not None else None,
        name=f"Demo Caregiver {index}",
        phone=f"010-3000-10{index:02d}",
        gender="FEMALE" if index % 2 else "MALE",
        birth_date=date(1980 + index, 1, 1),
        experience_years=5 + index,
        introduction="Demo caregiver profile for local UI verification only.",
        services=["신체", "복약", "이동"] if index % 2 else ["운동", "인지", "안전"],
        service_regions=["마포구", "동대문구"] if index % 2 else ["성동구", "강서구"],
        languages=["한국어", "영어"],
        certifications=["요양보호사"],
        preferred_work_types=["평일 오전", "평일 야간"],
        availability={"weekday": ["09-17"], "weekend": []},
        base_hourly_rate=Decimal("20170.00") + Decimal(index * 500),
        rating=Decimal("4.50"),
        review_count=10 + index,
        status=CaregiverStatus.ACTIVE.value,
        profile={"source": "seed_caregiver_demo_data"},
    )
    db.add(caregiver)
    db.flush()
    return caregiver


def main() -> int:
    db = SessionLocal()
    try:
        deleted_count = delete_existing_demo_data(db)

        guardian = create_user(
            db,
            email=f"{DEMO_EMAIL_PREFIX}-guardian@example.com",
            name="Demo Guardian",
            role=UserRole.GUARDIAN,
            phone="010-1000-8750",
        )
        patient = Patient(
            guardian_id=guardian.id,
            name="Demo Assignment Patient",
            birth_date=date(1945, 5, 5),
            gender="FEMALE",
            relation="PARENT",
            cognitive_status="MODERATE_DEMENTIA",
            mobility_status="WHEELCHAIR",
            care_status="REGISTERED",
            profile={"source": "seed_caregiver_demo_data"},
        )
        db.add(patient)
        db.flush()

        caregivers = []
        for index in range(1, 6):
            caregiver_user = create_user(
                db,
                email=f"{DEMO_EMAIL_PREFIX}-caregiver-{index}@example.com",
                name=f"Demo Caregiver User {index}",
                role=UserRole.CAREGIVER,
            )
            caregivers.append(create_caregiver(db, index=index, user=caregiver_user))

        assignment = CaregiverAssignment(
            patient_id=patient.id,
            guardian_id=guardian.id,
        caregiver_id=caregivers[0].id,
        hourly_rate=caregivers[0].base_hourly_rate,
        start_date=date(2026, 3, 30),
        end_date=None,
        status=CaregiverAssignmentStatus.REQUESTED.value,
        memo="Demo assignment. Not real care data.",
            requested_by=guardian.id,
        )
        db.add(assignment)
        db.commit()

        print(f"Existing caregiver demo users removed: {deleted_count}")
        print(f"Demo caregivers created: {len(caregivers)}")
        print("Demo caregiver assignments created: 1")
        return 0
    except Exception as exc:
        db.rollback()
        print(f"Failed to seed caregiver demo data: {exc}", file=sys.stderr)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
