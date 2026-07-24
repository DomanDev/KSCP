from __future__ import annotations

from sqlalchemy.orm import Session

from app.core.security import create_access_token, get_password_hash, verify_password
from app.models.caregiver import Caregiver, CaregiverStatus
from app.models.user import User, UserRole
from app.schemas.user import UserCreate


class AuthService:
    @staticmethod
    def normalize_email(email: str) -> str:
        return email.strip().lower()

    @staticmethod
    def hash_password(password: str) -> str:
        return get_password_hash(password)

    @staticmethod
    def verify_password(password: str, password_hash: str) -> bool:
        return verify_password(password, password_hash)

    @staticmethod
    def get_user_by_email(db: Session, email: str) -> User | None:
        normalized_email = AuthService.normalize_email(email)
        return db.query(User).filter(User.email == normalized_email).first()

    @staticmethod
    def authenticate_user(db: Session, email: str, password: str) -> User | None:
        user = AuthService.get_user_by_email(db, email)
        if user is None:
            return None
        if not AuthService.verify_password(password, user.password_hash):
            return None
        return user

    @staticmethod
    def create_user(db: Session, user_in: UserCreate) -> User:
        normalized_email = AuthService.normalize_email(str(user_in.email))
        user = User(
            email=normalized_email,
            name=user_in.name,
            password_hash=AuthService.hash_password(user_in.password),
            role=user_in.role.value if isinstance(user_in.role, UserRole) else str(user_in.role),
        )
        db.add(user)
        return user

    @staticmethod
    def create_caregiver_profile(db: Session, user: User) -> Caregiver:
        if user.role != UserRole.CAREGIVER.value:
            raise ValueError("Caregiver profile requires a CAREGIVER user.")
        if not user.name:
            raise ValueError("Caregiver profile requires a user name.")

        caregiver = Caregiver(
            user_id=user.id,
            name=user.name,
            phone=user.phone,
            services=[],
            service_regions=[],
            languages=[],
            certifications=[],
            preferred_work_types=[],
            availability={},
            status=CaregiverStatus.ACTIVE.value,
            profile={"onboarding_complete": False},
        )
        db.add(caregiver)
        return caregiver

    @staticmethod
    def create_registered_user(db: Session, user_in: UserCreate) -> User:
        if user_in.role not in {UserRole.GUARDIAN, UserRole.CAREGIVER}:
            raise ValueError("Only GUARDIAN or CAREGIVER registration is allowed.")

        user = AuthService.create_user(db, user_in)
        if user_in.role == UserRole.CAREGIVER:
            db.flush()
            AuthService.create_caregiver_profile(db, user)
        return user

    @staticmethod
    def create_access_token_for_user(user: User) -> str:
        return create_access_token(subject=user.id)
