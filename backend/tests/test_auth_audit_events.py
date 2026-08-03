import uuid

from fastapi.testclient import TestClient

from app.db.session import SessionLocal
from app.main import app
from app.models.audit_log import AuditLog, AuditLogAction, AuditTargetType
from app.models.caregiver import Caregiver
from app.models.user import User, UserRole
from app.services.auth_service import AuthService

client = TestClient(app)


def _cleanup_auth_audit_test(db, emails: list[str], request_ids: list[str]) -> None:
    users = db.query(User).filter(User.email.in_(emails)).all()
    user_ids = [user.id for user in users]
    db.query(AuditLog).filter(AuditLog.request_id.in_(request_ids)).delete(
        synchronize_session=False
    )
    if user_ids:
        db.query(AuditLog).filter(
            AuditLog.actor_user_id.in_(user_ids)
            | AuditLog.target_user_id.in_(user_ids)
        ).delete(synchronize_session=False)
        db.query(Caregiver).filter(Caregiver.user_id.in_(user_ids)).delete(
            synchronize_session=False
        )
    db.query(User).filter(User.email.in_(emails)).delete(synchronize_session=False)
    db.commit()


def test_register_and_login_create_safe_audit_logs() -> None:
    db = SessionLocal()
    email = f"auth-audit-{uuid.uuid4()}@example.com"
    password = "safe-password-123"
    register_request_id = f"test-register-{uuid.uuid4()}"
    login_request_id = f"test-login-{uuid.uuid4()}"

    try:
        register_response = client.post(
            "/api/auth/register",
            headers={"x-request-id": register_request_id},
            json={
                "email": email,
                "password": password,
                "role": UserRole.GUARDIAN.value,
            },
        )
        assert register_response.status_code == 201
        user_id = register_response.json()["id"]
        assert register_response.json()["role"] == UserRole.GUARDIAN.value

        login_response = client.post(
            "/api/auth/login",
            headers={"x-request-id": login_request_id},
            json={"email": email, "password": password},
        )
        assert login_response.status_code == 200
        assert login_response.json()["access_token"]

        registered_log = (
            db.query(AuditLog)
            .filter(
                AuditLog.action == AuditLogAction.USER_REGISTERED.value,
                AuditLog.target_id == uuid.UUID(user_id),
            )
            .first()
        )
        assert registered_log is not None
        assert registered_log.actor_role == "USER"
        assert registered_log.target_type == AuditTargetType.USER.value
        assert registered_log.actor_user_id == uuid.UUID(user_id)
        assert registered_log.target_user_id == uuid.UUID(user_id)
        assert registered_log.event_metadata == {"endpoint": "register", "success": True}

        login_log = (
            db.query(AuditLog)
            .filter(
                AuditLog.action == AuditLogAction.USER_LOGGED_IN.value,
                AuditLog.target_id == uuid.UUID(user_id),
            )
            .first()
        )
        assert login_log is not None
        assert login_log.actor_role == "USER"
        assert login_log.target_type == AuditTargetType.USER.value
        assert login_log.actor_user_id == uuid.UUID(user_id)
        assert login_log.target_user_id == uuid.UUID(user_id)
        assert login_log.event_metadata == {"endpoint": "login", "success": True}

        audit_text = f"{registered_log.event_metadata} {login_log.event_metadata}"
        assert email not in audit_text
        assert password not in audit_text
        assert "password_hash" not in audit_text
        assert "access_token" not in audit_text
    finally:
        _cleanup_auth_audit_test(db, [email], [register_request_id, login_request_id])
        db.close()


def test_register_rejects_admin_self_registration() -> None:
    email = f"admin-self-register-{uuid.uuid4()}@example.com"
    response = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": "safe-password-123",
            "role": UserRole.ADMIN.value,
        },
    )

    assert response.status_code == 422


def test_register_requires_explicit_public_role() -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "email": f"missing-role-{uuid.uuid4()}@example.com",
            "password": "safe-password-123",
        },
    )

    assert response.status_code == 422


def test_register_rejects_legacy_user_role() -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "email": f"legacy-role-{uuid.uuid4()}@example.com",
            "password": "safe-password-123",
            "role": "USER",
        },
    )

    assert response.status_code == 422


def test_register_requires_letter_and_number_in_password() -> None:
    email_prefix = f"weak-password-{uuid.uuid4()}"

    letters_only = client.post(
        "/api/auth/register",
        json={
            "email": f"{email_prefix}-letters@example.com",
            "name": "Password Test",
            "password": "onlyletters",
            "role": UserRole.GUARDIAN.value,
        },
    )
    numbers_only = client.post(
        "/api/auth/register",
        json={
            "email": f"{email_prefix}-numbers@example.com",
            "name": "Password Test",
            "password": "12345678",
            "role": UserRole.GUARDIAN.value,
        },
    )

    assert letters_only.status_code == 422
    assert numbers_only.status_code == 422


def test_caregiver_registration_creates_minimal_profile() -> None:
    db = SessionLocal()
    email = f"caregiver-register-{uuid.uuid4()}@example.com"

    try:
        response = client.post(
            "/api/auth/register",
            json={
                "email": email,
                "name": "Caregiver Registration",
                "password": "safe-password-123",
                "role": UserRole.CAREGIVER.value,
            },
        )

        assert response.status_code == 201
        user_id = uuid.UUID(response.json()["id"])
        caregiver = db.query(Caregiver).filter(Caregiver.user_id == user_id).one()
        assert caregiver.name == "Caregiver Registration"
        assert caregiver.profile == {"onboarding_complete": False}
        assert caregiver.services == []
        assert caregiver.availability == {}
    finally:
        _cleanup_auth_audit_test(db, [email], [])
        db.close()


def test_caregiver_registration_requires_name() -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "email": f"caregiver-without-name-{uuid.uuid4()}@example.com",
            "password": "safe-password-123",
            "role": UserRole.CAREGIVER.value,
        },
    )

    assert response.status_code == 422


def test_guardian_login_creates_safe_user_audit_role() -> None:
    db = SessionLocal()
    email = f"guardian-auth-audit-{uuid.uuid4()}@example.com"
    password = "safe-password-123"
    request_id = f"test-login-guardian-{uuid.uuid4()}"
    user = User(
        email=email,
        password_hash=AuthService.hash_password(password),
        role=UserRole.GUARDIAN.value,
        is_active=True,
    )

    try:
        db.add(user)
        db.commit()
        db.refresh(user)

        response = client.post(
            "/api/auth/login",
            headers={"x-request-id": request_id},
            json={"email": email, "password": password},
        )

        assert response.status_code == 200
        audit_log = (
            db.query(AuditLog)
            .filter(
                AuditLog.action == AuditLogAction.USER_LOGGED_IN.value,
                AuditLog.request_id == request_id,
            )
            .first()
        )
        assert audit_log is not None
        assert audit_log.actor_role == "USER"
        assert audit_log.target_type == AuditTargetType.USER.value
        assert audit_log.actor_user_id == user.id
        assert audit_log.target_user_id == user.id
    finally:
        _cleanup_auth_audit_test(db, [email], [request_id])
        db.close()


def test_failed_login_creates_safe_system_audit_log_without_attempted_email() -> None:
    db = SessionLocal()
    attempted_email = f"missing-auth-audit-{uuid.uuid4()}@example.com"
    request_id = f"test-login-failed-{uuid.uuid4()}"

    try:
        response = client.post(
            "/api/auth/login",
            headers={"x-request-id": request_id},
            json={"email": attempted_email, "password": "wrong-password-123"},
        )

        assert response.status_code == 401
        audit_log = (
            db.query(AuditLog)
            .filter(
                AuditLog.action == AuditLogAction.USER_LOGIN_FAILED.value,
                AuditLog.request_id == request_id,
            )
            .first()
        )
        assert audit_log is not None
        assert audit_log.actor_user_id is None
        assert audit_log.actor_role == "SYSTEM"
        assert audit_log.target_type == AuditTargetType.SYSTEM.value
        assert audit_log.target_id is None
        assert audit_log.target_user_id is None
        assert audit_log.event_metadata == {
            "endpoint": "login",
            "success": False,
            "safe_failure_category": "invalid_credentials",
        }
        assert attempted_email not in str(audit_log.event_metadata)
        assert "wrong-password" not in str(audit_log.event_metadata)
    finally:
        _cleanup_auth_audit_test(db, [attempted_email], [request_id])
        db.close()


def test_inactive_user_login_creates_safe_system_audit_log() -> None:
    db = SessionLocal()
    email = f"inactive-auth-audit-{uuid.uuid4()}@example.com"
    request_id = f"test-login-inactive-{uuid.uuid4()}"
    user = User(
        email=email,
        password_hash=AuthService.hash_password("safe-password-123"),
        role=UserRole.GUARDIAN.value,
        is_active=False,
    )

    try:
        db.add(user)
        db.commit()

        response = client.post(
            "/api/auth/login",
            headers={"x-request-id": request_id},
            json={"email": email, "password": "safe-password-123"},
        )

        assert response.status_code == 403
        audit_log = (
            db.query(AuditLog)
            .filter(
                AuditLog.action == AuditLogAction.USER_LOGIN_FAILED.value,
                AuditLog.request_id == request_id,
            )
            .first()
        )
        assert audit_log is not None
        assert audit_log.actor_user_id is None
        assert audit_log.actor_role == "SYSTEM"
        assert audit_log.target_type == AuditTargetType.SYSTEM.value
        assert audit_log.event_metadata == {
            "endpoint": "login",
            "success": False,
            "safe_failure_category": "inactive_user",
        }
        assert email not in str(audit_log.event_metadata)
        assert "safe-password" not in str(audit_log.event_metadata)
    finally:
        _cleanup_auth_audit_test(db, [email], [request_id])
        db.close()


def test_swagger_token_login_creates_safe_success_audit_log() -> None:
    db = SessionLocal()
    email = f"swagger-token-{uuid.uuid4()}@example.com"
    password = "safe-password-123"
    request_id = f"test-swagger-token-{uuid.uuid4()}"
    user = User(
        email=email,
        password_hash=AuthService.hash_password(password),
        role=UserRole.ADMIN.value,
        is_active=True,
    )

    try:
        db.add(user)
        db.commit()
        db.refresh(user)

        response = client.post(
            "/api/auth/token",
            headers={"x-request-id": request_id},
            data={"username": email, "password": password},
        )

        assert response.status_code == 200
        assert response.json()["access_token"]
        audit_log = (
            db.query(AuditLog)
            .filter(
                AuditLog.action == AuditLogAction.USER_LOGGED_IN.value,
                AuditLog.request_id == request_id,
            )
            .first()
        )
        assert audit_log is not None
        assert audit_log.actor_role == "ADMIN"
        assert audit_log.actor_user_id == user.id
        assert audit_log.target_user_id == user.id
        assert audit_log.event_metadata == {
            "endpoint": "token",
            "success": True,
        }
        assert email not in str(audit_log.event_metadata)
        assert password not in str(audit_log.event_metadata)
    finally:
        _cleanup_auth_audit_test(db, [email], [request_id])
        db.close()


def test_swagger_token_failure_is_audited_without_credentials() -> None:
    db = SessionLocal()
    attempted_email = f"missing-swagger-token-{uuid.uuid4()}@example.com"
    request_id = f"test-swagger-token-failed-{uuid.uuid4()}"

    try:
        response = client.post(
            "/api/auth/token",
            headers={"x-request-id": request_id},
            data={
                "username": attempted_email,
                "password": "wrong-password-123",
            },
        )

        assert response.status_code == 401
        audit_log = (
            db.query(AuditLog)
            .filter(
                AuditLog.action == AuditLogAction.USER_LOGIN_FAILED.value,
                AuditLog.request_id == request_id,
            )
            .first()
        )
        assert audit_log is not None
        assert audit_log.actor_user_id is None
        assert audit_log.actor_role == "SYSTEM"
        assert audit_log.event_metadata == {
            "endpoint": "token",
            "success": False,
            "safe_failure_category": "invalid_credentials",
        }
        assert attempted_email not in str(audit_log.event_metadata)
        assert "wrong-password" not in str(audit_log.event_metadata)
    finally:
        _cleanup_auth_audit_test(db, [attempted_email], [request_id])
        db.close()
