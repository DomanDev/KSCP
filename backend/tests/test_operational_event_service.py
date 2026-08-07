from uuid import uuid4

import pytest
from sqlalchemy.exc import IntegrityError

from app.models.audit_log import AuditActorRole
from app.models.operational_event import (
    OperationalEvent,
    OperationalEventOccurrence,
    OperationalEventOccurrenceType,
    OperationalEventStatus,
    OperationalEventTargetType,
    OperationalEventType,
)
from app.services.operational_event_service import OperationalEventService


class FakeSession:
    def __init__(self, commit_error: Exception | None = None):
        self.added = []
        self.commit_count = 0
        self.rollback_count = 0
        self.refreshed = []
        self.commit_error = commit_error

    def add(self, value):
        self.added.append(value)

    def commit(self):
        self.commit_count += 1
        if self.commit_error is not None:
            error = self.commit_error
            self.commit_error = None
            raise error

    def rollback(self):
        self.rollback_count += 1

    def refresh(self, value):
        self.refreshed.append(value)


def make_event(status: str = OperationalEventStatus.OPEN.value):
    return OperationalEvent(
        id=uuid4(),
        event_type=OperationalEventType.AI_GENERATION_FAILED.value,
        category="AI",
        severity="HIGH",
        status=status,
        target_type=OperationalEventTargetType.AI_REPORT.value,
        target_id=uuid4(),
        dedupe_key="existing-key",
        occurrence_count=1,
    )


def test_record_event_creates_classified_parent_and_safe_occurrence(monkeypatch):
    db = FakeSession()
    target_id = uuid4()
    monkeypatch.setattr(
        OperationalEventService,
        "_find_active_event_for_update",
        lambda _db, _dedupe_key: None,
    )

    event = OperationalEventService.record_event(
        db,
        event_type=OperationalEventType.AI_GENERATION_FAILED,
        target_type=OperationalEventTargetType.AI_REPORT,
        target_id=target_id,
        actor_role=AuditActorRole.SYSTEM,
        request_id="request-1",
        safe_failure_category="provider_timeout",
        metadata={
            "endpoint": "generate_ai_report",
            "provider": "openai",
            "prompt": "sensitive prompt",
            "raw_response": "sensitive response",
        },
    )

    occurrence = next(
        item for item in db.added if isinstance(item, OperationalEventOccurrence)
    )
    assert event.event_type == "AI_GENERATION_FAILED"
    assert event.category == "AI"
    assert event.severity == "HIGH"
    assert event.status == "OPEN"
    assert event.target_id == target_id
    assert event.occurrence_count == 1
    assert occurrence.occurrence_type == "EVENT_OCCURRED"
    assert occurrence.safe_failure_category == "provider_timeout"
    assert occurrence.safe_metadata == {
        "endpoint": "generate_ai_report",
        "provider": "openai",
    }
    assert db.commit_count == 1
    assert db.refreshed == [event]


def test_record_event_increments_existing_active_event(monkeypatch):
    db = FakeSession()
    event = make_event()
    monkeypatch.setattr(
        OperationalEventService,
        "_find_active_event_for_update",
        lambda _db, _dedupe_key: event,
    )

    result = OperationalEventService.record_event(
        db,
        event_type=OperationalEventType.AI_GENERATION_FAILED,
        target_type=OperationalEventTargetType.AI_REPORT,
        target_id=event.target_id,
    )

    assert result is event
    assert event.occurrence_count == 2
    assert event.last_occurred_at is not None
    assert sum(
        isinstance(item, OperationalEventOccurrence) for item in db.added
    ) == 1


def test_repeated_event_reopens_acknowledged_parent(monkeypatch):
    db = FakeSession()
    event = make_event(OperationalEventStatus.ACKNOWLEDGED.value)
    event.acknowledged_by_user_id = uuid4()
    monkeypatch.setattr(
        OperationalEventService,
        "_find_active_event_for_update",
        lambda _db, _dedupe_key: event,
    )

    OperationalEventService.record_event(
        db,
        event_type=OperationalEventType.AI_GENERATION_FAILED,
        target_type=OperationalEventTargetType.AI_REPORT,
        target_id=event.target_id,
    )

    occurrence = next(
        item for item in db.added if isinstance(item, OperationalEventOccurrence)
    )
    assert event.status == "OPEN"
    assert event.acknowledged_by_user_id is None
    assert event.acknowledged_at is None
    assert occurrence.status_before == "ACKNOWLEDGED"
    assert occurrence.status_after == "OPEN"


def test_record_event_recovers_from_concurrent_dedupe_insert(monkeypatch):
    db = FakeSession(
        commit_error=IntegrityError("duplicate", params=None, orig=Exception())
    )
    concurrent_event = make_event()
    responses = iter([None, concurrent_event])
    monkeypatch.setattr(
        OperationalEventService,
        "_find_active_event_for_update",
        lambda _db, _dedupe_key: next(responses),
    )

    result = OperationalEventService.record_event(
        db,
        event_type=OperationalEventType.AI_GENERATION_FAILED,
        target_type=OperationalEventTargetType.AI_REPORT,
        target_id=concurrent_event.target_id,
    )

    assert result is concurrent_event
    assert concurrent_event.occurrence_count == 2
    assert db.rollback_count == 1
    assert db.commit_count == 2


def test_acknowledge_event_records_transition_and_is_idempotent(monkeypatch):
    db = FakeSession()
    event = make_event()
    admin_user_id = uuid4()
    monkeypatch.setattr(
        OperationalEventService,
        "_get_event_for_update",
        lambda _db, _event_id: event,
    )

    result = OperationalEventService.acknowledge_event(
        db,
        event_id=event.id,
        admin_user_id=admin_user_id,
    )

    occurrence = next(
        item for item in db.added if isinstance(item, OperationalEventOccurrence)
    )
    assert result.status == "ACKNOWLEDGED"
    assert result.acknowledged_by_user_id == admin_user_id
    assert result.acknowledged_at is not None
    assert occurrence.occurrence_type == "EVENT_ACKNOWLEDGED"
    assert occurrence.status_before == "OPEN"
    assert occurrence.status_after == "ACKNOWLEDGED"

    db.added.clear()
    same_result = OperationalEventService.acknowledge_event(
        db,
        event_id=event.id,
        admin_user_id=admin_user_id,
    )
    assert same_result is event
    assert db.added == []
    assert db.commit_count == 1


def test_resolve_event_records_transition_and_blocks_later_acknowledgement(
    monkeypatch,
):
    db = FakeSession()
    event = make_event(OperationalEventStatus.ACKNOWLEDGED.value)
    admin_user_id = uuid4()
    monkeypatch.setattr(
        OperationalEventService,
        "_get_event_for_update",
        lambda _db, _event_id: event,
    )

    result = OperationalEventService.resolve_event(
        db,
        event_id=event.id,
        admin_user_id=admin_user_id,
    )

    occurrence = next(
        item for item in db.added if isinstance(item, OperationalEventOccurrence)
    )
    assert result.status == "RESOLVED"
    assert result.resolved_by_user_id == admin_user_id
    assert occurrence.occurrence_type == "EVENT_RESOLVED"
    assert occurrence.status_before == "ACKNOWLEDGED"
    assert occurrence.status_after == "RESOLVED"

    with pytest.raises(ValueError, match="cannot be acknowledged"):
        OperationalEventService.acknowledge_event(
            db,
            event_id=event.id,
            admin_user_id=admin_user_id,
        )


def test_resolve_active_event_can_record_retry_success(monkeypatch):
    db = FakeSession()
    event = make_event()
    monkeypatch.setattr(
        OperationalEventService,
        "_find_active_event_for_update",
        lambda _db, _dedupe_key: event,
    )

    result = OperationalEventService.resolve_active_event(
        db,
        event_type=OperationalEventType.AI_GENERATION_FAILED,
        target_type=OperationalEventTargetType.AI_REPORT,
        target_id=event.target_id,
        retry_succeeded=True,
    )

    occurrence = next(
        item for item in db.added if isinstance(item, OperationalEventOccurrence)
    )
    assert result is event
    assert result.status == "RESOLVED"
    assert result.resolved_by_user_id is None
    assert occurrence.occurrence_type == "RETRY_SUCCEEDED"
    assert occurrence.actor_role == "SYSTEM"


def test_record_event_safely_does_not_propagate_failure(monkeypatch):
    db = FakeSession()
    monkeypatch.setattr(
        OperationalEventService,
        "record_event",
        lambda _db, **_kwargs: (_ for _ in ()).throw(RuntimeError("secret")),
    )

    result = OperationalEventService.record_event_safely(db)

    assert result is None
    assert db.rollback_count == 1


def test_sanitizers_drop_sensitive_content_and_unknown_failure_details():
    metadata = OperationalEventService.sanitize_metadata(
        {
            "endpoint": "x" * 150,
            "success": False,
            "retry_count": 2,
            "password": "secret",
            "prompt": "sensitive prompt",
            "raw_response": {"secret": True},
        }
    )

    assert metadata == {
        "endpoint": "x" * 100,
        "success": False,
        "retry_count": 2,
    }
    assert (
        OperationalEventService.sanitize_failure_category("api-key=secret")
        == "unknown_failure"
    )
    assert OperationalEventService._sanitize_request_id("request-1") == "request-1"
    assert OperationalEventService._sanitize_request_id("secret request body") is None


def test_event_type_rejects_unrelated_target_type():
    with pytest.raises(ValueError, match="Unsupported target type"):
        OperationalEventService.record_event(
            FakeSession(),
            event_type=OperationalEventType.NOTIFICATION_DELIVERY_FAILED,
            target_type=OperationalEventTargetType.CARE_RECORD,
            target_id=uuid4(),
        )


def test_ai_failure_is_grouped_by_survey_response_without_raw_error(monkeypatch):
    captured = {}
    monkeypatch.setattr(
        OperationalEventService,
        "record_event_safely",
        lambda _db, **kwargs: captured.update(kwargs),
    )
    ai_report_id = uuid4()
    survey_response_id = uuid4()

    OperationalEventService.track_ai_generation_outcome_safely(
        FakeSession(),
        ai_report_id=ai_report_id,
        survey_response_id=survey_response_id,
        target_user_id=uuid4(),
        generated=False,
        safe_error_message="AI generation provider timed out.",
    )

    assert captured["target_type"] == OperationalEventTargetType.SURVEY_RESPONSE
    assert captured["target_id"] == survey_response_id
    assert captured["safe_failure_category"] == "provider_timeout"
    assert captured["metadata"] == {
        "endpoint": "ai_generation",
        "success": False,
        "ai_report_id": ai_report_id,
    }
    assert "safe_error_message" not in captured


def test_ai_success_resolves_active_failure_by_survey_response(monkeypatch):
    captured = {}
    monkeypatch.setattr(
        OperationalEventService,
        "resolve_active_event_safely",
        lambda _db, **kwargs: captured.update(kwargs),
    )
    survey_response_id = uuid4()

    OperationalEventService.track_ai_generation_outcome_safely(
        FakeSession(),
        ai_report_id=uuid4(),
        survey_response_id=survey_response_id,
        target_user_id=uuid4(),
        generated=True,
    )

    assert captured == {
        "event_type": OperationalEventType.AI_GENERATION_FAILED,
        "target_type": OperationalEventTargetType.SURVEY_RESPONSE,
        "target_id": survey_response_id,
        "retry_succeeded": True,
        "request_id": None,
    }


def test_notification_failure_and_retry_success_use_same_target(monkeypatch):
    recorded = {}
    resolved = {}
    monkeypatch.setattr(
        OperationalEventService,
        "record_event_safely",
        lambda _db, **kwargs: recorded.update(kwargs),
    )
    monkeypatch.setattr(
        OperationalEventService,
        "resolve_active_event_safely",
        lambda _db, **kwargs: resolved.update(kwargs),
    )
    notification_id = uuid4()

    OperationalEventService.track_notification_delivery_outcome_safely(
        FakeSession(),
        notification_id=notification_id,
        target_user_id=uuid4(),
        delivered=False,
        provider_name="placeholder",
        missing_recipient=True,
    )
    OperationalEventService.track_notification_delivery_outcome_safely(
        FakeSession(),
        notification_id=notification_id,
        target_user_id=uuid4(),
        delivered=True,
        provider_name="placeholder",
        retry_succeeded=True,
    )

    assert recorded["target_id"] == notification_id
    assert recorded["safe_failure_category"] == "recipient_missing"
    assert resolved["target_id"] == notification_id
    assert resolved["retry_succeeded"] is True


def test_care_risk_high_records_and_normal_resolves(monkeypatch):
    recorded = {}
    resolved = {}
    monkeypatch.setattr(
        OperationalEventService,
        "record_event_safely",
        lambda _db, **kwargs: recorded.update(kwargs),
    )
    monkeypatch.setattr(
        OperationalEventService,
        "resolve_active_event_safely",
        lambda _db, **kwargs: resolved.update(kwargs),
    )
    care_record_id = uuid4()

    OperationalEventService.track_care_record_risk_safely(
        FakeSession(),
        care_record_id=care_record_id,
        target_user_id=uuid4(),
        high_risk=True,
        actor_user_id=uuid4(),
    )
    OperationalEventService.track_care_record_risk_safely(
        FakeSession(),
        care_record_id=care_record_id,
        target_user_id=uuid4(),
        high_risk=False,
        actor_user_id=uuid4(),
    )

    assert recorded["target_id"] == care_record_id
    assert recorded["safe_failure_category"] == "care_risk_detected"
    assert "risk_category" not in recorded["metadata"]
    assert resolved["target_id"] == care_record_id
