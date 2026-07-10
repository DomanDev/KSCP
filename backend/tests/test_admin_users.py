import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.patient import Patient
from app.models.user import User, UserRole
from app.services.auth_service import AuthService

client = TestClient(app)


@pytest.fixture()
def admin_users_context():
    db = SessionLocal()
    admin_email = f"admin-users-admin-{uuid.uuid4()}@example.com"
    guardian_email = f"admin-users-guardian-{uuid.uuid4()}@example.com"
    user_email = f"admin-users-normal-{uuid.uuid4()}@example.com"

    admin = User(
        email=admin_email,
        name="Admin User",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.ADMIN.value,
        is_active=True,
        is_verified=True,
    )
    guardian = User(
        email=guardian_email,
        name="Guardian User",
        phone="010-1000-2000",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
        is_active=True,
        is_verified=True,
    )
    normal_user = User(
        email=user_email,
        name="Normal User",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.USER.value,
        is_active=True,
    )

    try:
        db.add_all([admin, guardian, normal_user])
        db.flush()
        patient = Patient(
            guardian_id=guardian.id,
            name="Managed Patient",
            profile={},
        )
        db.add(patient)
        db.commit()
        db.refresh(admin)
        db.refresh(guardian)
        db.refresh(normal_user)

        yield {
            "admin": admin,
            "guardian": guardian,
            "normal_user": normal_user,
            "admin_headers": {"Authorization": f"Bearer {create_access_token(admin.id)}"},
            "guardian_headers": {"Authorization": f"Bearer {create_access_token(guardian.id)}"},
        }
    finally:
        db.rollback()
        db.query(Patient).filter(Patient.guardian_id == guardian.id).delete(
            synchronize_session=False
        )
        db.query(User).filter(User.email.in_([admin_email, guardian_email, user_email])).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()


def test_admin_can_list_users_with_search_and_counts(admin_users_context) -> None:
    response = client.get(
        "/api/admin/users",
        headers=admin_users_context["admin_headers"],
        params={
            "search": admin_users_context["guardian"].email,
            "role": "GUARDIAN",
            "is_active": "true",
        },
    )

    assert response.status_code == 200
    users = response.json()
    assert len(users) == 1
    assert users[0]["id"] == str(admin_users_context["guardian"].id)
    assert users[0]["phone"] == "010-1000-2000"
    assert users[0]["patient_count"] == 1
    assert users[0]["assignment_count"] == 0
    assert users[0]["last_login_at"] is None


def test_admin_can_create_and_update_managed_user(admin_users_context) -> None:
    email = f"created-user-{uuid.uuid4()}@example.com"
    create_response = client.post(
        "/api/admin/users",
        headers=admin_users_context["admin_headers"],
        json={
            "email": email,
            "name": "Created Caregiver",
            "phone": "010-3000-4000",
            "role": "CAREGIVER",
        },
    )

    assert create_response.status_code == 201
    created = create_response.json()
    assert created["email"] == email
    assert created["role"] == "CAREGIVER"
    assert created["is_active"] is True

    update_response = client.patch(
        f"/api/admin/users/{created['id']}",
        headers=admin_users_context["admin_headers"],
        json={
            "name": "Updated Caregiver",
            "phone": "010-5555-6666",
            "role": "GUARDIAN",
            "is_active": False,
        },
    )

    assert update_response.status_code == 200
    updated = update_response.json()
    assert updated["name"] == "Updated Caregiver"
    assert updated["phone"] == "010-5555-6666"
    assert updated["role"] == "GUARDIAN"
    assert updated["is_active"] is False

    db = SessionLocal()
    try:
        db.query(User).filter(User.email == email).delete(synchronize_session=False)
        db.commit()
    finally:
        db.close()


def test_admin_can_reset_user_password(admin_users_context) -> None:
    response = client.post(
        f"/api/admin/users/{admin_users_context['guardian'].id}/reset-password",
        headers=admin_users_context["admin_headers"],
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["user_id"] == str(admin_users_context["guardian"].id)
    assert len(payload["temporary_password"]) == 12
    assert "password_hash" not in payload

    db = SessionLocal()
    try:
        updated_guardian = db.query(User).filter(User.id == admin_users_context["guardian"].id).one()
        assert AuthService.verify_password(
            payload["temporary_password"],
            updated_guardian.password_hash,
        )
    finally:
        db.close()


def test_admin_cannot_deactivate_self(admin_users_context) -> None:
    response = client.patch(
        f"/api/admin/users/{admin_users_context['admin'].id}",
        headers=admin_users_context["admin_headers"],
        json={"is_active": False},
    )

    assert response.status_code == 400


def test_non_admin_cannot_manage_users(admin_users_context) -> None:
    response = client.get(
        "/api/admin/users",
        headers=admin_users_context["guardian_headers"],
    )

    assert response.status_code == 403
