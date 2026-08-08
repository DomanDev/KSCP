import uuid
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.audit_log import (
    AuditActorRole,
    AuditLog,
    AuditLogAction,
    AuditRiskLevel,
    AuditTargetType,
)
from app.models.user import User, UserRole
from app.services.auth_service import AuthService

client = TestClient(app)


@pytest.fixture()
def admin_audit_log_context():
    db = SessionLocal()
    admin_email = f"audit-admin-{uuid.uuid4()}@example.com"
    user_email = f"audit-user-{uuid.uuid4()}@example.com"
    target_user_email = f"audit-target-{uuid.uuid4()}@example.com"

    admin = User(
        email=admin_email,
        name="Audit Admin",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.ADMIN.value,
    )
    user = User(
        email=user_email,
        name="Audit User",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    target_user = User(
        email=target_user_email,
        name="Audit Target User",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    try:
        db.add_all([admin, user, target_user])
        db.flush()

        approved_target_id = uuid.uuid4()
        viewed_target_id = uuid.uuid4()
        approved_log = AuditLog(
            actor_user_id=admin.id,
            actor_role=AuditActorRole.ADMIN.value,
            action=AuditLogAction.ADMIN_APPROVED_REPORT_REVISION.value,
            target_type=AuditTargetType.REPORT_REVISION.value,
            target_id=approved_target_id,
            target_user_id=target_user.id,
            request_id="req-admin-approval",
            ip_address="127.0.0.1",
            user_agent="pytest",
            event_metadata={
                "endpoint": "approve_report_revision",
                "success": True,
                "status_before": "REVISED",
                "status_after": "APPROVED",
                "report_revision_id": str(approved_target_id),
            },
            risk_level=AuditRiskLevel.HIGH.value,
            requires_review=True,
            created_at=datetime.now(timezone.utc),
        )
        viewed_log = AuditLog(
            actor_user_id=user.id,
            actor_role=AuditActorRole.USER.value,
            action=AuditLogAction.USER_VIEWED_FINAL_RESULT.value,
            target_type=AuditTargetType.FINAL_RESULT.value,
            target_id=viewed_target_id,
            target_user_id=user.id,
            event_metadata={
                "endpoint": "get_final_result",
                "success": True,
                "result_id": str(viewed_target_id),
            },
            created_at=datetime.now(timezone.utc),
        )
        db.add_all([approved_log, viewed_log])
        db.commit()
        db.refresh(admin)
        db.refresh(user)
        db.refresh(target_user)
        db.refresh(approved_log)
        db.refresh(viewed_log)

        yield {
            "db": db,
            "admin": admin,
            "user": user,
            "target_user": target_user,
            "approved_log": approved_log,
            "viewed_log": viewed_log,
            "admin_headers": {"Authorization": f"Bearer {create_access_token(admin.id)}"},
            "user_headers": {"Authorization": f"Bearer {create_access_token(user.id)}"},
        }
    finally:
        db.rollback()
        db.query(AuditLog).filter(
            AuditLog.actor_user_id.in_([admin.id, user.id, target_user.id])
            | AuditLog.target_user_id.in_([admin.id, user.id, target_user.id])
        ).delete(synchronize_session=False)
        db.query(User).filter(
            User.email.in_([admin_email, user_email, target_user_email])
        ).delete(synchronize_session=False)
        db.commit()
        db.close()


def assert_audit_log_response_is_safe(data: dict) -> None:
    assert "password" not in str(data)
    assert "password_hash" not in str(data)
    assert "access_token" not in str(data)
    assert "refresh_token" not in str(data)
    assert "api_key" not in str(data)
    assert "answers" not in str(data)
    assert "original_result" not in str(data)
    assert "revised_result" not in str(data)
    assert "final_result" not in str(data)
    assert "stack_trace" not in str(data)
    assert "request_body" not in str(data)


def test_admin_can_list_audit_logs_with_pagination_and_filters(
    admin_audit_log_context,
) -> None:
    db = admin_audit_log_context["db"]
    approved_log = admin_audit_log_context["approved_log"]
    request_id = f"test-view-audit-list-{uuid.uuid4()}"

    response = client.get(
        "/api/admin/audit-logs",
        headers={**admin_audit_log_context["admin_headers"], "x-request-id": request_id},
        params={
            "skip": 0,
            "limit": 1,
            "action": AuditLogAction.ADMIN_APPROVED_REPORT_REVISION.value,
            "target_type": AuditTargetType.REPORT_REVISION.value,
            "target_id": str(approved_log.target_id),
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    assert data["skip"] == 0
    assert data["limit"] == 1
    assert data["snapshot_at"]
    assert len(data["items"]) == 1
    assert data["items"][0]["id"] == str(approved_log.id)
    assert data["items"][0]["actor_name"] == "Audit Admin"
    assert data["items"][0]["actor_account_role"] == UserRole.ADMIN.value
    assert data["items"][0]["target_user_name"] == "Audit Target User"
    assert (
        data["items"][0]["action"]
        == AuditLogAction.ADMIN_APPROVED_REPORT_REVISION.value
    )
    assert (
        data["items"][0]["target_type"]
        == AuditTargetType.REPORT_REVISION.value
    )
    assert data["items"][0]["metadata"] == approved_log.event_metadata
    assert_audit_log_response_is_safe(data["items"][0])

    view_log = (
        db.query(AuditLog)
        .filter(
            AuditLog.action == "ADMIN_VIEWED_AUDIT_LOG",
            AuditLog.request_id == request_id,
        )
        .first()
    )
    assert view_log is None


def test_admin_can_filter_audit_logs_by_actor_and_target_user(
    admin_audit_log_context,
) -> None:
    user = admin_audit_log_context["user"]

    response = client.get(
        "/api/admin/audit-logs",
        headers=admin_audit_log_context["admin_headers"],
        params={
            "actor_user_id": str(user.id),
            "target_user_id": str(user.id),
            "action": AuditLogAction.USER_VIEWED_FINAL_RESULT.value,
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    assert len(data["items"]) == 1
    assert data["items"][0]["actor_user_id"] == str(user.id)
    assert data["items"][0]["actor_name"] == "Audit User"
    assert data["items"][0]["actor_account_role"] == UserRole.GUARDIAN.value
    assert data["items"][0]["target_user_id"] == str(user.id)
    assert data["items"][0]["target_user_name"] == "Audit User"


def test_admin_can_sort_audit_logs(
    admin_audit_log_context,
) -> None:
    db = admin_audit_log_context["db"]
    admin = admin_audit_log_context["admin"]
    target_user = (
        admin_audit_log_context[
            "target_user"
        ]
    )
    approved_log = (
        admin_audit_log_context[
            "approved_log"
        ]
    )

    sort_log = AuditLog(
        actor_user_id=admin.id,
        actor_role=(
            AuditActorRole.ADMIN.value
        ),
        action=(
            AuditLogAction
            .ADMIN_UPDATED_REPORT_REVISION
            .value
        ),
        target_type=(
            AuditTargetType
            .REPORT_REVISION.value
        ),
        target_id=uuid.uuid4(),
        target_user_id=target_user.id,
        event_metadata={
            "endpoint": (
                "update_report_revision"
            ),
            "success": True,
        },
        created_at=(
            approved_log.created_at
            + timedelta(seconds=1)
        ),
    )

    db.add(sort_log)
    db.commit()
    db.refresh(sort_log)

    common_params = {
        "actor_user_id": str(
            admin.id
        ),
        "target_user_id": str(
            target_user.id
        ),
        "target_type": (
            AuditTargetType
            .REPORT_REVISION.value
        ),
        "limit": 100,
    }

    by_time = client.get(
        "/api/admin/audit-logs",
        headers=(
            admin_audit_log_context[
                "admin_headers"
            ]
        ),
        params={
            **common_params,
            "sort_by": "created_at",
            "sort_order": "asc",
        },
    )

    by_action = client.get(
        "/api/admin/audit-logs",
        headers=(
            admin_audit_log_context[
                "admin_headers"
            ]
        ),
        params={
            **common_params,
            "sort_by": "action",
            "sort_order": "asc",
        },
    )

    assert by_time.status_code == 200

    time_data = by_time.json()

    assert time_data["total"] == 2

    time_ids = [
        item["id"]
        for item in time_data["items"]
    ]

    assert time_ids == [
        str(approved_log.id),
        str(sort_log.id),
    ]

    assert by_action.status_code == 200

    action_data = by_action.json()

    assert action_data["total"] == 2

    actions = [
        item["action"]
        for item in action_data["items"]
    ]

    assert actions == sorted(actions)

    assert set(actions) == {
        (
            AuditLogAction
            .ADMIN_APPROVED_REPORT_REVISION
            .value
        ),
        (
            AuditLogAction
            .ADMIN_UPDATED_REPORT_REVISION
            .value
        ),
    }

def test_audit_log_total_and_snapshot_are_stable_across_pages(
    admin_audit_log_context,
) -> None:
    db = admin_audit_log_context["db"]
    admin = admin_audit_log_context["admin"]
    target_user = admin_audit_log_context["target_user"]
    approved_log = admin_audit_log_context["approved_log"]

    additional_log = AuditLog(
        actor_user_id=admin.id,
        actor_role=AuditActorRole.ADMIN.value,
        action=AuditLogAction.ADMIN_APPROVED_REPORT_REVISION.value,
        target_type=AuditTargetType.REPORT_REVISION.value,
        target_id=uuid.uuid4(),
        target_user_id=target_user.id,
        event_metadata={
            "endpoint": "approve_report_revision",
            "success": True,
        },
        created_at=datetime.now(timezone.utc) + timedelta(microseconds=1),
    )
    db.add(additional_log)
    db.commit()
    db.refresh(additional_log)

    common_params = {
        "limit": 1,
        "action": (
            AuditLogAction
            .ADMIN_APPROVED_REPORT_REVISION
            .value
        ),
        "target_type": (
            AuditTargetType
            .REPORT_REVISION.value
        ),
        "actor_user_id": str(
            admin.id
        ),
        "target_user_id": str(
            target_user.id
        ),
    }
    first_page = client.get(
        "/api/admin/audit-logs",
        headers=admin_audit_log_context["admin_headers"],
        params={**common_params, "skip": 0},
    )

    assert first_page.status_code == 200
    first_data = first_page.json()
    assert first_data["total"] == 2
    assert len(first_data["items"]) == 1

    second_page = client.get(
        "/api/admin/audit-logs",
        headers=admin_audit_log_context["admin_headers"],
        params={
            **common_params,
            "skip": 1,
            "created_to": first_data["snapshot_at"],
        },
    )

    assert second_page.status_code == 200
    second_data = second_page.json()
    assert second_data["total"] == 2
    assert len(second_data["items"]) == 1
    assert second_data["snapshot_at"] == first_data["snapshot_at"]
    assert second_data["items"][0]["id"] != first_data["items"][0]["id"]
    assert {
        first_data["items"][0]["id"],
        second_data["items"][0]["id"],
    } == {str(approved_log.id), str(additional_log.id)}


def test_admin_can_get_audit_log_detail(admin_audit_log_context) -> None:
    db = admin_audit_log_context["db"]
    approved_log = admin_audit_log_context["approved_log"]
    request_id = f"test-view-audit-detail-{uuid.uuid4()}"

    response = client.get(
        f"/api/admin/audit-logs/{approved_log.id}",
        headers={**admin_audit_log_context["admin_headers"], "x-request-id": request_id},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["id"] == str(approved_log.id)
    assert data["actor_user_id"] == str(approved_log.actor_user_id)
    assert data["actor_name"] == "Audit Admin"
    assert data["actor_account_role"] == UserRole.ADMIN.value
    assert data["target_user_id"] == str(approved_log.target_user_id)
    assert data["target_user_name"] == "Audit Target User"
    assert data["request_id"] == "req-admin-approval"
    assert data["ip_address"] == "127.0.0.1"
    assert data["user_agent"] == "pytest"
    assert data["metadata"] == approved_log.event_metadata
    assert_audit_log_response_is_safe(data)

    view_log = (
        db.query(AuditLog)
        .filter(
            AuditLog.action == "ADMIN_VIEWED_AUDIT_LOG",
            AuditLog.request_id == request_id,
        )
        .first()
    )
    assert view_log is None


def test_missing_audit_log_detail_returns_404(admin_audit_log_context) -> None:
    response = client.get(
        f"/api/admin/audit-logs/{uuid.uuid4()}",
        headers=admin_audit_log_context["admin_headers"],
    )

    assert response.status_code == 404


def test_invalid_audit_log_filters_return_400(admin_audit_log_context) -> None:
    invalid_action = client.get(
        "/api/admin/audit-logs",
        headers=admin_audit_log_context["admin_headers"],
        params={"action": "INVALID_ACTION"},
    )
    invalid_target_type = client.get(
        "/api/admin/audit-logs",
        headers=admin_audit_log_context["admin_headers"],
        params={"target_type": "INVALID_TARGET"},
    )

    assert invalid_action.status_code == 400
    assert invalid_target_type.status_code == 400


def test_invalid_audit_log_sort_returns_422(admin_audit_log_context) -> None:
    invalid_sort_field = client.get(
        "/api/admin/audit-logs",
        headers=admin_audit_log_context["admin_headers"],
        params={"sort_by": "metadata"},
    )
    invalid_sort_order = client.get(
        "/api/admin/audit-logs",
        headers=admin_audit_log_context["admin_headers"],
        params={"sort_order": "sideways"},
    )

    assert invalid_sort_field.status_code == 422
    assert invalid_sort_order.status_code == 422


def test_normal_user_cannot_access_admin_audit_logs(admin_audit_log_context) -> None:
    approved_log = admin_audit_log_context["approved_log"]

    list_response = client.get(
        "/api/admin/audit-logs",
        headers=admin_audit_log_context["user_headers"],
    )
    detail_response = client.get(
        f"/api/admin/audit-logs/{approved_log.id}",
        headers=admin_audit_log_context["user_headers"],
    )
    acknowledge_response = client.post(
        f"/api/admin/audit-logs/{approved_log.id}/acknowledge",
        headers=admin_audit_log_context["user_headers"],
    )

    assert list_response.status_code == 403
    assert detail_response.status_code == 403
    assert acknowledge_response.status_code == 403


def test_admin_can_filter_and_acknowledge_high_risk_log(
    admin_audit_log_context,
) -> None:
    approved_log = admin_audit_log_context["approved_log"]

    filtered = client.get(
        "/api/admin/audit-logs",
        headers=admin_audit_log_context["admin_headers"],
        params={
            "risk_level": AuditRiskLevel.HIGH.value,
            "requires_review": "true",
            "acknowledged": "false",
            "target_id": str(approved_log.target_id),
        },
    )

    assert filtered.status_code == 200
    assert filtered.json()["total"] == 1
    assert filtered.json()["items"][0]["acknowledged_at"] is None

    acknowledged = client.post(
        f"/api/admin/audit-logs/{approved_log.id}/acknowledge",
        headers=admin_audit_log_context["admin_headers"],
    )

    assert acknowledged.status_code == 200
    data = acknowledged.json()
    assert data["risk_level"] == AuditRiskLevel.HIGH.value
    assert data["requires_review"] is True
    assert data["acknowledged_by_user_id"] == str(
        admin_audit_log_context["admin"].id
    )
    assert data["acknowledged_by_name"] == "Audit Admin"
    assert data["acknowledged_at"] is not None

    no_longer_unacknowledged = client.get(
        "/api/admin/audit-logs",
        headers=admin_audit_log_context["admin_headers"],
        params={
            "requires_review": "true",
            "acknowledged": "false",
            "target_id": str(approved_log.target_id),
        },
    )
    assert no_longer_unacknowledged.status_code == 200
    assert no_longer_unacknowledged.json()["total"] == 0
