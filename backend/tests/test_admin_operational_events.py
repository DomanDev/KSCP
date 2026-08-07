import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.audit_log import AuditActorRole
from app.models.operational_event import (
    OperationalEvent,
    OperationalEventCategory,
    OperationalEventOccurrence,
    OperationalEventSeverity,
    OperationalEventStatus,
    OperationalEventTargetType,
    OperationalEventType,
)
from app.models.user import User, UserRole
from app.services.auth_service import AuthService
from app.services.operational_event_service import OperationalEventService

client = TestClient(app)


@pytest.fixture()
def admin_operational_event_context():
    db = SessionLocal()
    admin_email = f"operational-admin-{uuid.uuid4()}@example.com"
    user_email = f"operational-user-{uuid.uuid4()}@example.com"
    admin = User(
        email=admin_email,
        name="Operational Admin",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.ADMIN.value,
    )
    user = User(
        email=user_email,
        name="Operational User",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    event_ids: list[uuid.UUID] = []
    try:
        db.add_all([admin, user])
        db.commit()
        db.refresh(admin)
        db.refresh(user)

        ai_target_id = uuid.uuid4()
        ai_event = OperationalEventService.record_event(
            db,
            event_type=OperationalEventType.AI_GENERATION_FAILED,
            target_type=OperationalEventTargetType.SURVEY_RESPONSE,
            target_id=ai_target_id,
            target_user_id=user.id,
            actor_role=AuditActorRole.SYSTEM,
            request_id="operational-request-1",
            safe_failure_category="provider_timeout",
            metadata={
                "endpoint": "ai_generation",
                "success": False,
                "provider": "openai",
                "prompt": "must-not-be-stored",
            },
        )
        OperationalEventService.record_event(
            db,
            event_type=OperationalEventType.AI_GENERATION_FAILED,
            target_type=OperationalEventTargetType.SURVEY_RESPONSE,
            target_id=ai_target_id,
            target_user_id=user.id,
            actor_role=AuditActorRole.SYSTEM,
            request_id="operational-request-2",
            safe_failure_category="provider_unavailable",
            metadata={"endpoint": "ai_generation", "success": False},
        )
        notification_event = OperationalEventService.record_event(
            db,
            event_type=OperationalEventType.NOTIFICATION_DELIVERY_FAILED,
            target_type=OperationalEventTargetType.NOTIFICATION,
            target_id=uuid.uuid4(),
            target_user_id=user.id,
            actor_role=AuditActorRole.SYSTEM,
            safe_failure_category="delivery_rejected",
            metadata={
                "endpoint": "send_notification",
                "success": False,
                "provider": "placeholder",
            },
        )
        event_ids.extend([ai_event.id, notification_event.id])

        yield {
            "db": db,
            "admin": admin,
            "user": user,
            "ai_event": ai_event,
            "notification_event": notification_event,
            "admin_headers": {
                "Authorization": f"Bearer {create_access_token(admin.id)}"
            },
            "user_headers": {
                "Authorization": f"Bearer {create_access_token(user.id)}"
            },
        }
    finally:
        db.rollback()
        if event_ids:
            db.query(OperationalEventOccurrence).filter(
                OperationalEventOccurrence.operational_event_id.in_(event_ids)
            ).delete(synchronize_session=False)
            db.query(OperationalEvent).filter(
                OperationalEvent.id.in_(event_ids)
            ).delete(synchronize_session=False)
        db.query(User).filter(User.email.in_([admin_email, user_email])).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()


def assert_operational_response_is_safe(data: object) -> None:
    serialized = str(data).lower()
    for forbidden in (
        "password",
        "access_token",
        "api_key",
        "prompt",
        "raw_response",
        "survey_answers",
        "original_result",
        "revised_result",
        "stack_trace",
        "request_body",
        "dedupe_key",
    ):
        assert forbidden not in serialized


def test_admin_can_list_operational_events_with_filters_and_pagination(
    admin_operational_event_context,
) -> None:
    ai_event = admin_operational_event_context["ai_event"]
    response = client.get(
        "/api/admin/operational-events",
        headers=admin_operational_event_context["admin_headers"],
        params={
            "skip": 0,
            "limit": 1,
            "event_type": OperationalEventType.AI_GENERATION_FAILED.value,
            "category": OperationalEventCategory.AI.value,
            "severity": OperationalEventSeverity.HIGH.value,
            "status": OperationalEventStatus.OPEN.value,
            "target_type": OperationalEventTargetType.SURVEY_RESPONSE.value,
            "target_id": str(ai_event.target_id),
            "target_user_id": str(admin_operational_event_context["user"].id),
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    assert data["skip"] == 0
    assert data["limit"] == 1
    assert data["snapshot_at"]
    assert data["items"][0]["id"] == str(ai_event.id)
    assert data["items"][0]["occurrence_count"] == 2
    assert_operational_response_is_safe(data)


def test_admin_dashboard_counts_open_high_and_critical_operational_logs(
    admin_operational_event_context,
) -> None:
    headers = admin_operational_event_context["admin_headers"]
    high_total = client.get(
        "/api/admin/operational-events",
        headers=headers,
        params={"status": "OPEN", "severity": "HIGH", "limit": 1},
    ).json()["total"]
    critical_total = client.get(
        "/api/admin/operational-events",
        headers=headers,
        params={"status": "OPEN", "severity": "CRITICAL", "limit": 1},
    ).json()["total"]

    response = client.get("/api/admin/dashboard/summary", headers=headers)

    assert response.status_code == 200
    assert response.json()["open_high_risk_operational_log_count"] == (
        high_total + critical_total
    )


def test_admin_can_get_event_detail_and_paginated_occurrences(
    admin_operational_event_context,
) -> None:
    ai_event = admin_operational_event_context["ai_event"]
    detail = client.get(
        f"/api/admin/operational-events/{ai_event.id}",
        headers=admin_operational_event_context["admin_headers"],
    )
    occurrences = client.get(
        f"/api/admin/operational-events/{ai_event.id}/occurrences",
        headers=admin_operational_event_context["admin_headers"],
        params={"skip": 0, "limit": 1, "occurrence_type": "EVENT_OCCURRED"},
    )

    assert detail.status_code == 200
    assert detail.json()["target_id"] == str(ai_event.target_id)
    assert "dedupe_key" not in detail.json()

    assert occurrences.status_code == 200
    occurrence_data = occurrences.json()
    assert occurrence_data["total"] == 2
    assert len(occurrence_data["items"]) == 1
    assert occurrence_data["items"][0]["metadata"]["endpoint"] == "ai_generation"
    assert_operational_response_is_safe(occurrence_data)


def test_admin_can_acknowledge_and_resolve_event(
    admin_operational_event_context,
) -> None:
    event_id = admin_operational_event_context["notification_event"].id
    headers = {
        **admin_operational_event_context["admin_headers"],
        "x-request-id": "admin-operational-transition",
    }

    acknowledged = client.post(
        f"/api/admin/operational-events/{event_id}/acknowledge",
        headers=headers,
    )
    resolved = client.post(
        f"/api/admin/operational-events/{event_id}/resolve",
        headers=headers,
    )
    blocked = client.post(
        f"/api/admin/operational-events/{event_id}/acknowledge",
        headers=headers,
    )

    assert acknowledged.status_code == 200
    assert acknowledged.json()["status"] == OperationalEventStatus.ACKNOWLEDGED.value
    assert acknowledged.json()["acknowledged_by_user_id"] == str(
        admin_operational_event_context["admin"].id
    )
    assert resolved.status_code == 200
    assert resolved.json()["status"] == OperationalEventStatus.RESOLVED.value
    assert resolved.json()["resolved_by_user_id"] == str(
        admin_operational_event_context["admin"].id
    )
    assert blocked.status_code == 409

    history = client.get(
        f"/api/admin/operational-events/{event_id}/occurrences",
        headers=admin_operational_event_context["admin_headers"],
    )
    occurrence_types = {
        item["occurrence_type"] for item in history.json()["items"]
    }
    assert occurrence_types == {
        "EVENT_OCCURRED",
        "EVENT_ACKNOWLEDGED",
        "EVENT_RESOLVED",
    }


def test_operational_event_admin_endpoints_enforce_admin_role(
    admin_operational_event_context,
) -> None:
    event_id = admin_operational_event_context["ai_event"].id
    headers = admin_operational_event_context["user_headers"]

    responses = [
        client.get("/api/admin/operational-events", headers=headers),
        client.get(f"/api/admin/operational-events/{event_id}", headers=headers),
        client.get(
            f"/api/admin/operational-events/{event_id}/occurrences",
            headers=headers,
        ),
        client.post(
            f"/api/admin/operational-events/{event_id}/acknowledge",
            headers=headers,
        ),
        client.post(
            f"/api/admin/operational-events/{event_id}/resolve",
            headers=headers,
        ),
    ]

    assert all(response.status_code == 403 for response in responses)


def test_operational_event_endpoints_return_safe_validation_errors(
    admin_operational_event_context,
) -> None:
    headers = admin_operational_event_context["admin_headers"]
    missing_id = uuid.uuid4()

    invalid_filter = client.get(
        "/api/admin/operational-events",
        headers=headers,
        params={"severity": "INVALID"},
    )
    invalid_limit = client.get(
        "/api/admin/operational-events",
        headers=headers,
        params={"limit": 101},
    )
    missing_detail = client.get(
        f"/api/admin/operational-events/{missing_id}",
        headers=headers,
    )
    missing_history = client.get(
        f"/api/admin/operational-events/{missing_id}/occurrences",
        headers=headers,
    )
    missing_acknowledge = client.post(
        f"/api/admin/operational-events/{missing_id}/acknowledge",
        headers=headers,
    )
    missing_resolve = client.post(
        f"/api/admin/operational-events/{missing_id}/resolve",
        headers=headers,
    )

    assert invalid_filter.status_code == 400
    assert invalid_limit.status_code == 422
    assert missing_detail.status_code == 404
    assert missing_history.status_code == 404
    assert missing_acknowledge.status_code == 404
    assert missing_resolve.status_code == 404
