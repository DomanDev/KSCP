from __future__ import annotations

import secrets
import string
from uuid import UUID

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog, AuditLogAction
from app.models.caregiver import Caregiver
from app.models.caregiver_assignment import CaregiverAssignment
from app.models.patient import Patient
from app.models.user import User, UserRole
from app.schemas.user import AdminUserRead
from app.services.auth_service import AuthService


class AdminUserService:
    MANAGED_ROLES = {
        UserRole.ADMIN.value,
        UserRole.GUARDIAN.value,
        UserRole.CAREGIVER.value,
    }

    @staticmethod
    def list_users(
        db: Session,
        *,
        skip: int = 0,
        limit: int = 100,
        search: str | None = None,
        role: str | None = None,
        is_active: bool | None = None,
    ) -> list[AdminUserRead]:
        query = db.query(User)

        if search:
            keyword = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    User.name.ilike(keyword),
                    User.email.ilike(keyword),
                    User.phone.ilike(keyword),
                )
            )
        if role:
            query = query.filter(User.role == role)
        if is_active is not None:
            query = query.filter(User.is_active.is_(is_active))

        users = (
            query.order_by(User.created_at.desc(), User.id.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )
        return AdminUserService._build_user_reads(db, users)

    @staticmethod
    def get_user(db: Session, user_id: UUID) -> User | None:
        return db.query(User).filter(User.id == user_id).first()

    @staticmethod
    def create_user(
        db: Session,
        *,
        email: str,
        name: str,
        phone: str | None,
        role: UserRole,
        password: str,
    ) -> User:
        AdminUserService._validate_managed_role(role.value)
        user = User(
            email=AuthService.normalize_email(email),
            name=name,
            phone=phone,
            role=role.value,
            password_hash=AuthService.hash_password(password),
            is_active=True,
            is_verified=True,
        )
        db.add(user)
        if role == UserRole.CAREGIVER:
            db.flush()
            AuthService.create_caregiver_profile(db, user)
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def update_user(
        db: Session,
        *,
        user: User,
        current_admin: User,
        update_data: dict,
    ) -> User:
        role = update_data.get("role")
        if role is not None:
            role_value = role.value if isinstance(role, UserRole) else str(role)
            AdminUserService._validate_managed_role(role_value)
            if role_value != user.role:
                raise ValueError("User role cannot be changed after registration.")
            update_data["role"] = role_value

        if update_data.get("is_active") is False and user.id == current_admin.id:
            raise ValueError("Current admin account cannot be deactivated.")

        if "email" in update_data and update_data["email"] is not None:
            update_data["email"] = AuthService.normalize_email(str(update_data["email"]))

        for field, value in update_data.items():
            setattr(user, field, value)

        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def reset_password(db: Session, *, user: User) -> str:
        temporary_password = AdminUserService.generate_temporary_password()
        user.password_hash = AuthService.hash_password(temporary_password)
        db.commit()
        return temporary_password

    @staticmethod
    def generate_temporary_password(length: int = 12) -> str:
        alphabet = string.ascii_letters + string.digits
        return "".join(secrets.choice(alphabet) for _ in range(length))

    @staticmethod
    def build_user_read(db: Session, user: User) -> AdminUserRead:
        return AdminUserService._build_user_reads(db, [user])[0]

    @staticmethod
    def _validate_managed_role(role: str) -> None:
        if role not in AdminUserService.MANAGED_ROLES:
            raise ValueError("Invalid managed user role.")

    @staticmethod
    def _build_user_reads(db: Session, users: list[User]) -> list[AdminUserRead]:
        user_ids = [user.id for user in users]
        if not user_ids:
            return []

        patient_counts = dict(
            db.query(Patient.guardian_id, func.count(Patient.id))
            .filter(Patient.guardian_id.in_(user_ids))
            .group_by(Patient.guardian_id)
            .all()
        )

        caregiver_rows = (
            db.query(Caregiver.user_id, Caregiver.id)
            .filter(Caregiver.user_id.in_(user_ids))
            .all()
        )
        caregiver_id_by_user_id = {
            user_id: caregiver_id for user_id, caregiver_id in caregiver_rows
        }
        assignment_counts: dict[UUID, int] = {}
        if caregiver_id_by_user_id:
            caregiver_to_user = {
                caregiver_id: user_id
                for user_id, caregiver_id in caregiver_id_by_user_id.items()
            }
            rows = (
                db.query(CaregiverAssignment.caregiver_id, func.count(CaregiverAssignment.id))
                .filter(CaregiverAssignment.caregiver_id.in_(caregiver_to_user.keys()))
                .group_by(CaregiverAssignment.caregiver_id)
                .all()
            )
            assignment_counts = {
                caregiver_to_user[caregiver_id]: count for caregiver_id, count in rows
            }

        last_login_rows = (
            db.query(AuditLog.actor_user_id, func.max(AuditLog.created_at))
            .filter(
                AuditLog.actor_user_id.in_(user_ids),
                AuditLog.action == AuditLogAction.USER_LOGGED_IN.value,
            )
            .group_by(AuditLog.actor_user_id)
            .all()
        )
        last_login_by_user_id = dict(last_login_rows)

        return [
            AdminUserRead(
                id=user.id,
                email=user.email,
                name=user.name,
                phone=user.phone,
                role=user.role,
                is_active=user.is_active,
                is_verified=user.is_verified,
                patient_count=patient_counts.get(user.id, 0),
                assignment_count=assignment_counts.get(user.id, 0),
                last_login_at=last_login_by_user_id.get(user.id),
                created_at=user.created_at,
                updated_at=user.updated_at,
            )
            for user in users
        ]
