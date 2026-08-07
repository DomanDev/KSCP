from app.db.base import Base
from app.models.operational_event import (
    OperationalEvent,
    OperationalEventCategory,
    OperationalEventOccurrence,
    OperationalEventOccurrenceType,
    OperationalEventSeverity,
    OperationalEventStatus,
    OperationalEventTargetType,
    OperationalEventType,
)


def test_operational_event_enums_define_initial_scope():
    assert {item.value for item in OperationalEventType} == {
        "AI_GENERATION_FAILED",
        "NOTIFICATION_DELIVERY_FAILED",
        "CARE_RECORD_RISK_DETECTED",
    }
    assert {item.value for item in OperationalEventCategory} == {
        "AI",
        "NOTIFICATION",
        "CARE",
    }
    assert {item.value for item in OperationalEventSeverity} == {
        "INFO",
        "LOW",
        "MEDIUM",
        "HIGH",
        "CRITICAL",
    }
    assert {item.value for item in OperationalEventStatus} == {
        "OPEN",
        "ACKNOWLEDGED",
        "RESOLVED",
    }
    assert {item.value for item in OperationalEventTargetType} == {
        "SURVEY_RESPONSE",
        "AI_REPORT",
        "NOTIFICATION",
        "CARE_RECORD",
    }
    assert {item.value for item in OperationalEventOccurrenceType} == {
        "EVENT_OCCURRED",
        "EVENT_ACKNOWLEDGED",
        "EVENT_RESOLVED",
        "RETRY_SUCCEEDED",
    }


def test_operational_event_tables_are_registered_in_metadata():
    assert OperationalEvent.__table__ is Base.metadata.tables["operational_events"]
    assert (
        OperationalEventOccurrence.__table__
        is Base.metadata.tables["operational_event_occurrences"]
    )


def test_active_dedupe_key_is_unique_only_until_resolution():
    index = next(
        item
        for item in OperationalEvent.__table__.indexes
        if item.name == "uq_operational_events_active_dedupe_key"
    )

    assert index.unique is True
    assert [column.name for column in index.columns] == ["dedupe_key"]
    assert str(index.dialect_options["postgresql"]["where"]) == (
        "status IN ('OPEN', 'ACKNOWLEDGED')"
    )


def test_occurrences_are_deleted_with_parent_event():
    foreign_key = next(
        item
        for item in OperationalEventOccurrence.__table__.foreign_keys
        if item.parent.name == "operational_event_id"
    )

    assert foreign_key.target_fullname == "operational_events.id"
    assert foreign_key.ondelete == "CASCADE"


def test_operational_event_models_do_not_define_sensitive_content_columns():
    forbidden_columns = {
        "recipient",
        "email_body",
        "prompt",
        "raw_response",
        "error_message",
        "stack_trace",
        "survey_answers",
        "original_result",
        "revised_result",
    }

    assert forbidden_columns.isdisjoint(OperationalEvent.__table__.columns.keys())
    assert forbidden_columns.isdisjoint(
        OperationalEventOccurrence.__table__.columns.keys()
    )
