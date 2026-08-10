from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Query, Session

from app.models.audit_log import AuditActorRole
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

logger = logging.getLogger(__name__)


class OperationalEventService:
    ACTIVE_STATUSES = {
        OperationalEventStatus.OPEN.value,
        OperationalEventStatus.ACKNOWLEDGED.value,
    }
    EVENT_CLASSIFICATION = {
        OperationalEventType.AI_GENERATION_FAILED: (
            OperationalEventCategory.AI,
            OperationalEventSeverity.HIGH,
        ),
        OperationalEventType.NOTIFICATION_DELIVERY_FAILED: (
            OperationalEventCategory.NOTIFICATION,
            OperationalEventSeverity.MEDIUM,
        ),
        OperationalEventType.CARE_RECORD_RISK_DETECTED: (
            OperationalEventCategory.CARE,
            OperationalEventSeverity.HIGH,
        ),
    }
    ALLOWED_TARGET_TYPES = {
        OperationalEventType.AI_GENERATION_FAILED: {
            OperationalEventTargetType.SURVEY_RESPONSE,
            OperationalEventTargetType.AI_REPORT,
        },
        OperationalEventType.NOTIFICATION_DELIVERY_FAILED: {
            OperationalEventTargetType.NOTIFICATION,
        },
        OperationalEventType.CARE_RECORD_RISK_DETECTED: {
            OperationalEventTargetType.CARE_RECORD,
        },
    }
    ALLOWED_FAILURE_CATEGORIES = {
        "provider_timeout",
        "provider_unavailable",
        "content_filtered",
        "output_truncated",
        "schema_validation_failed",
        "recipient_missing",
        "delivery_rejected",
        "care_risk_detected",
        "unknown_failure",
    }
    ALLOWED_METADATA_KEYS = {
        "endpoint",
        "success",
        "provider",
        "retry_count",
        "ai_report_id",
    }

    @staticmethod
    def get_event_by_id(
        db: Session,
        event_id: UUID,
    ) -> OperationalEvent | None:
        return (
            db.query(OperationalEvent)
            .filter(OperationalEvent.id == event_id)
            .first()
        )

    @staticmethod
    def list_events(
        db: Session,
        *,
        skip: int = 0,
        limit: int = 50,
        event_type: OperationalEventType | None = None,
        category: OperationalEventCategory | None = None,
        severity: OperationalEventSeverity | None = None,
        event_status: OperationalEventStatus | None = None,
        target_type: OperationalEventTargetType | None = None,
        target_id: UUID | None = None,
        target_user_id: UUID | None = None,
        occurred_from: datetime | None = None,
        occurred_to: datetime | None = None,
        sort_by: str = "last_occurred_at",
        sort_order: str = "desc",
    ) -> list[OperationalEvent]:
        query = OperationalEventService._apply_event_filters(
            db.query(OperationalEvent),
            event_type=event_type,
            category=category,
            severity=severity,
            event_status=event_status,
            target_type=target_type,
            target_id=target_id,
            target_user_id=target_user_id,
            occurred_from=occurred_from,
            occurred_to=occurred_to,
        )
        sort_column = getattr(OperationalEvent, sort_by)
        primary_order = (
            sort_column.asc() if sort_order == "asc" else sort_column.desc()
        )
        id_order = (
            OperationalEvent.id.asc()
            if sort_order == "asc"
            else OperationalEvent.id.desc()
        )
        return query.order_by(primary_order, id_order).offset(skip).limit(limit).all()

    @staticmethod
    def count_events(
        db: Session,
        *,
        event_type: OperationalEventType | None = None,
        category: OperationalEventCategory | None = None,
        severity: OperationalEventSeverity | None = None,
        event_status: OperationalEventStatus | None = None,
        target_type: OperationalEventTargetType | None = None,
        target_id: UUID | None = None,
        target_user_id: UUID | None = None,
        occurred_from: datetime | None = None,
        occurred_to: datetime | None = None,
    ) -> int:
        query = OperationalEventService._apply_event_filters(
            db.query(OperationalEvent),
            event_type=event_type,
            category=category,
            severity=severity,
            event_status=event_status,
            target_type=target_type,
            target_id=target_id,
            target_user_id=target_user_id,
            occurred_from=occurred_from,
            occurred_to=occurred_to,
        )
        return query.count()

    @staticmethod
    def count_open_high_events(
        db: Session,
    ) -> int:
        return (
            db.query(
                OperationalEvent
            )
            .filter(
                OperationalEvent.status
                == (
                    OperationalEventStatus
                    .OPEN.value
                ),
                OperationalEvent.severity
                == (
                    OperationalEventSeverity
                    .HIGH.value
                ),
            )
            .count()
        )

    @staticmethod
    def list_occurrences(
        db: Session,
        *,
        event_id: UUID,
        skip: int = 0,
        limit: int = 50,
        occurrence_type: OperationalEventOccurrenceType | None = None,
    ) -> list[OperationalEventOccurrence]:
        query = db.query(OperationalEventOccurrence).filter(
            OperationalEventOccurrence.operational_event_id == event_id
        )
        if occurrence_type is not None:
            query = query.filter(
                OperationalEventOccurrence.occurrence_type
                == occurrence_type.value
            )
        return (
            query.order_by(
                OperationalEventOccurrence.occurred_at.desc(),
                OperationalEventOccurrence.id.desc(),
            )
            .offset(skip)
            .limit(limit)
            .all()
        )

    @staticmethod
    def count_occurrences(
        db: Session,
        *,
        event_id: UUID,
        occurrence_type: OperationalEventOccurrenceType | None = None,
    ) -> int:
        query = db.query(OperationalEventOccurrence).filter(
            OperationalEventOccurrence.operational_event_id == event_id
        )
        if occurrence_type is not None:
            query = query.filter(
                OperationalEventOccurrence.occurrence_type
                == occurrence_type.value
            )
        return query.count()

    @staticmethod
    def record_event(
        db: Session,
        *,
        event_type: OperationalEventType,
        target_type: OperationalEventTargetType,
        target_id: UUID,
        target_user_id: UUID | None = None,
        actor_user_id: UUID | None = None,
        actor_role: AuditActorRole = AuditActorRole.SYSTEM,
        request_id: str | None = None,
        safe_failure_category: str | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> OperationalEvent:
        OperationalEventService._validate_target_type(event_type, target_type)
        category, severity = OperationalEventService.EVENT_CLASSIFICATION[event_type]
        dedupe_key = OperationalEventService.build_dedupe_key(
            event_type=event_type,
            target_type=target_type,
            target_id=target_id,
        )
        occurred_at = datetime.now(timezone.utc)
        sanitized_metadata = OperationalEventService.sanitize_metadata(metadata)
        sanitized_failure_category = (
            OperationalEventService.sanitize_failure_category(
                safe_failure_category
            )
        )

        event = OperationalEventService._find_active_event_for_update(
            db,
            dedupe_key,
        )
        created = event is None
        status_before: str | None = None
        if event is None:
            event = OperationalEvent(
                event_type=event_type.value,
                category=category.value,
                severity=severity.value,
                status=OperationalEventStatus.OPEN.value,
                target_type=target_type.value,
                target_id=target_id,
                target_user_id=target_user_id,
                dedupe_key=dedupe_key,
                occurrence_count=1,
                first_occurred_at=occurred_at,
                last_occurred_at=occurred_at,
            )
            db.add(event)
        else:
            status_before = event.status
            OperationalEventService._apply_repeat(
                event,
                occurred_at=occurred_at,
                target_user_id=target_user_id,
            )

        OperationalEventService._add_occurrence(
            db,
            event=event,
            occurrence_type=OperationalEventOccurrenceType.EVENT_OCCURRED,
            actor_user_id=actor_user_id,
            actor_role=actor_role,
            request_id=request_id,
            safe_failure_category=sanitized_failure_category,
            status_before=status_before,
            status_after=event.status,
            safe_metadata=sanitized_metadata,
            occurred_at=occurred_at,
        )

        try:
            db.commit()
        except IntegrityError:
            if not created:
                db.rollback()
                raise
            db.rollback()
            event = OperationalEventService._record_after_concurrent_insert(
                db,
                dedupe_key=dedupe_key,
                occurred_at=occurred_at,
                target_user_id=target_user_id,
                actor_user_id=actor_user_id,
                actor_role=actor_role,
                request_id=request_id,
                safe_failure_category=sanitized_failure_category,
                safe_metadata=sanitized_metadata,
            )

        db.refresh(event)
        return event

    @staticmethod
    def record_event_safely(
        db: Session,
        **kwargs: Any,
    ) -> OperationalEvent | None:
        try:
            return OperationalEventService.record_event(db, **kwargs)
        except Exception:
            db.rollback()
            logger.warning("Operational event recording failed.", exc_info=False)
            return None

    @staticmethod
    def acknowledge_event(
        db: Session,
        *,
        event_id: UUID,
        admin_user_id: UUID,
        request_id: str | None = None,
    ) -> OperationalEvent:
        event = OperationalEventService._get_event_for_update(db, event_id)
        if event is None:
            raise ValueError("Operational event not found.")
        if event.status == OperationalEventStatus.RESOLVED.value:
            raise ValueError("Resolved operational events cannot be acknowledged.")
        if event.status == OperationalEventStatus.ACKNOWLEDGED.value:
            return event

        occurred_at = datetime.now(timezone.utc)
        status_before = event.status
        event.status = OperationalEventStatus.ACKNOWLEDGED.value
        event.acknowledged_by_user_id = admin_user_id
        event.acknowledged_at = occurred_at
        OperationalEventService._add_occurrence(
            db,
            event=event,
            occurrence_type=OperationalEventOccurrenceType.EVENT_ACKNOWLEDGED,
            actor_user_id=admin_user_id,
            actor_role=AuditActorRole.ADMIN,
            request_id=request_id,
            status_before=status_before,
            status_after=event.status,
            occurred_at=occurred_at,
        )
        db.commit()
        db.refresh(event)
        return event

    @staticmethod
    def resolve_event(
        db: Session,
        *,
        event_id: UUID,
        admin_user_id: UUID,
        request_id: str | None = None,
    ) -> OperationalEvent:
        event = OperationalEventService._get_event_for_update(db, event_id)
        if event is None:
            raise ValueError("Operational event not found.")
        if event.status == OperationalEventStatus.RESOLVED.value:
            return event

        return OperationalEventService._resolve_locked_event(
            db,
            event=event,
            actor_user_id=admin_user_id,
            actor_role=AuditActorRole.ADMIN,
            occurrence_type=OperationalEventOccurrenceType.EVENT_RESOLVED,
            request_id=request_id,
        )

    @staticmethod
    def resolve_active_event(
        db: Session,
        *,
        event_type: OperationalEventType,
        target_type: OperationalEventTargetType,
        target_id: UUID,
        retry_succeeded: bool = False,
        request_id: str | None = None,
    ) -> OperationalEvent | None:
        OperationalEventService._validate_target_type(event_type, target_type)
        dedupe_key = OperationalEventService.build_dedupe_key(
            event_type=event_type,
            target_type=target_type,
            target_id=target_id,
        )
        event = OperationalEventService._find_active_event_for_update(db, dedupe_key)
        if event is None:
            return None

        occurrence_type = (
            OperationalEventOccurrenceType.RETRY_SUCCEEDED
            if retry_succeeded
            else OperationalEventOccurrenceType.EVENT_RESOLVED
        )
        return OperationalEventService._resolve_locked_event(
            db,
            event=event,
            actor_user_id=None,
            actor_role=AuditActorRole.SYSTEM,
            occurrence_type=occurrence_type,
            request_id=request_id,
        )

    @staticmethod
    def resolve_active_event_safely(
        db: Session,
        **kwargs: Any,
    ) -> OperationalEvent | None:
        try:
            return OperationalEventService.resolve_active_event(db, **kwargs)
        except Exception:
            db.rollback()
            logger.warning("Operational event resolution failed.", exc_info=False)
            return None

    @staticmethod
    def track_ai_generation_outcome_safely(
        db: Session,
        *,
        ai_report_id: UUID,
        survey_response_id: UUID,
        target_user_id: UUID | None,
        generated: bool,
        safe_error_message: str | None = None,
        actor_user_id: UUID | None = None,
        request_id: str | None = None,
    ) -> OperationalEvent | None:
        if generated:
            return OperationalEventService.resolve_active_event_safely(
                db,
                event_type=OperationalEventType.AI_GENERATION_FAILED,
                target_type=OperationalEventTargetType.SURVEY_RESPONSE,
                target_id=survey_response_id,
                retry_succeeded=True,
                request_id=request_id,
            )

        return OperationalEventService.record_event_safely(
            db,
            event_type=OperationalEventType.AI_GENERATION_FAILED,
            target_type=OperationalEventTargetType.SURVEY_RESPONSE,
            target_id=survey_response_id,
            target_user_id=target_user_id,
            actor_user_id=actor_user_id,
            actor_role=(
                AuditActorRole.ADMIN
                if actor_user_id is not None
                else AuditActorRole.SYSTEM
            ),
            request_id=request_id,
            safe_failure_category=(
                OperationalEventService._classify_ai_failure(safe_error_message)
            ),
            metadata={
                "endpoint": "ai_generation",
                "success": False,
                "ai_report_id": ai_report_id,
            },
        )

    @staticmethod
    def track_notification_delivery_outcome_safely(
        db: Session,
        *,
        notification_id: UUID,
        target_user_id: UUID | None,
        delivered: bool,
        provider_name: str | None,
        missing_recipient: bool = False,
        retry_succeeded: bool = False,
    ) -> OperationalEvent | None:
        if delivered:
            return OperationalEventService.resolve_active_event_safely(
                db,
                event_type=OperationalEventType.NOTIFICATION_DELIVERY_FAILED,
                target_type=OperationalEventTargetType.NOTIFICATION,
                target_id=notification_id,
                retry_succeeded=retry_succeeded,
            )

        return OperationalEventService.record_event_safely(
            db,
            event_type=OperationalEventType.NOTIFICATION_DELIVERY_FAILED,
            target_type=OperationalEventTargetType.NOTIFICATION,
            target_id=notification_id,
            target_user_id=target_user_id,
            actor_role=AuditActorRole.SYSTEM,
            safe_failure_category=(
                "recipient_missing" if missing_recipient else "provider_unavailable"
            ),
            metadata={
                "endpoint": "send_notification",
                "success": False,
                "provider": provider_name,
            },
        )

    @staticmethod
    def track_care_record_risk_safely(
        db: Session,
        *,
        care_record_id: UUID,
        target_user_id: UUID | None,
        high_risk: bool,
        actor_user_id: UUID | None,
    ) -> OperationalEvent | None:
        if not high_risk:
            return OperationalEventService.resolve_active_event_safely(
                db,
                event_type=OperationalEventType.CARE_RECORD_RISK_DETECTED,
                target_type=OperationalEventTargetType.CARE_RECORD,
                target_id=care_record_id,
            )

        return OperationalEventService.record_event_safely(
            db,
            event_type=OperationalEventType.CARE_RECORD_RISK_DETECTED,
            target_type=OperationalEventTargetType.CARE_RECORD,
            target_id=care_record_id,
            target_user_id=target_user_id,
            actor_user_id=actor_user_id,
            actor_role=AuditActorRole.USER,
            safe_failure_category="care_risk_detected",
            metadata={
                "endpoint": "upsert_daily_care_record",
                "success": True,
            },
        )

    @staticmethod
    def _apply_event_filters(
        query: Query,
        *,
        event_type: OperationalEventType | None,
        category: OperationalEventCategory | None,
        severity: OperationalEventSeverity | None,
        event_status: OperationalEventStatus | None,
        target_type: OperationalEventTargetType | None,
        target_id: UUID | None,
        target_user_id: UUID | None,
        occurred_from: datetime | None,
        occurred_to: datetime | None,
    ) -> Query:
        if event_type is not None:
            query = query.filter(OperationalEvent.event_type == event_type.value)
        if category is not None:
            query = query.filter(OperationalEvent.category == category.value)
        if severity is not None:
            query = query.filter(OperationalEvent.severity == severity.value)
        if event_status is not None:
            query = query.filter(OperationalEvent.status == event_status.value)
        if target_type is not None:
            query = query.filter(OperationalEvent.target_type == target_type.value)
        if target_id is not None:
            query = query.filter(OperationalEvent.target_id == target_id)
        if target_user_id is not None:
            query = query.filter(OperationalEvent.target_user_id == target_user_id)
        if occurred_from is not None:
            query = query.filter(
                OperationalEvent.last_occurred_at >= occurred_from
            )
        if occurred_to is not None:
            query = query.filter(
                OperationalEvent.last_occurred_at <= occurred_to
            )
        return query

    @staticmethod
    def build_dedupe_key(
        *,
        event_type: OperationalEventType,
        target_type: OperationalEventTargetType,
        target_id: UUID,
    ) -> str:
        return f"{event_type.value}:{target_type.value}:{target_id}"

    @staticmethod
    def sanitize_failure_category(value: str | None) -> str | None:
        if value is None:
            return None
        if value in OperationalEventService.ALLOWED_FAILURE_CATEGORIES:
            return value
        return "unknown_failure"

    @staticmethod
    def sanitize_metadata(
        metadata: dict[str, Any] | None,
    ) -> dict[str, str | int | float | bool] | None:
        if not metadata:
            return None

        sanitized: dict[str, str | int | float | bool] = {}
        for key, value in metadata.items():
            if key not in OperationalEventService.ALLOWED_METADATA_KEYS:
                continue
            if isinstance(value, UUID):
                sanitized[key] = str(value)
            elif isinstance(value, str):
                sanitized[key] = value[:100]
            elif isinstance(value, bool | int | float):
                sanitized[key] = value
        return sanitized or None

    @staticmethod
    def _validate_target_type(
        event_type: OperationalEventType,
        target_type: OperationalEventTargetType,
    ) -> None:
        if target_type not in OperationalEventService.ALLOWED_TARGET_TYPES[event_type]:
            raise ValueError("Unsupported target type for operational event.")

    @staticmethod
    def _classify_ai_failure(safe_error_message: str | None) -> str:
        lowered = (safe_error_message or "").lower()
        if "timed out" in lowered:
            return "provider_timeout"
        if "invalid output" in lowered:
            return "schema_validation_failed"
        return "provider_unavailable"

    @staticmethod
    def _find_active_event_for_update(
        db: Session,
        dedupe_key: str,
    ) -> OperationalEvent | None:
        return (
            db.query(OperationalEvent)
            .filter(
                OperationalEvent.dedupe_key == dedupe_key,
                OperationalEvent.status.in_(
                    OperationalEventService.ACTIVE_STATUSES
                ),
            )
            .with_for_update()
            .first()
        )

    @staticmethod
    def _get_event_for_update(
        db: Session,
        event_id: UUID,
    ) -> OperationalEvent | None:
        return (
            db.query(OperationalEvent)
            .filter(OperationalEvent.id == event_id)
            .with_for_update()
            .first()
        )

    @staticmethod
    def _apply_repeat(
        event: OperationalEvent,
        *,
        occurred_at: datetime,
        target_user_id: UUID | None,
    ) -> None:
        event.occurrence_count += 1
        event.last_occurred_at = occurred_at
        if event.target_user_id is None and target_user_id is not None:
            event.target_user_id = target_user_id
        if event.status == OperationalEventStatus.ACKNOWLEDGED.value:
            event.status = OperationalEventStatus.OPEN.value
            event.acknowledged_by_user_id = None
            event.acknowledged_at = None

    @staticmethod
    def _add_occurrence(
        db: Session,
        *,
        event: OperationalEvent,
        occurrence_type: OperationalEventOccurrenceType,
        actor_user_id: UUID | None,
        actor_role: AuditActorRole,
        occurred_at: datetime,
        request_id: str | None = None,
        safe_failure_category: str | None = None,
        status_before: str | None = None,
        status_after: str | None = None,
        safe_metadata: dict[str, Any] | None = None,
    ) -> None:
        sanitized_request_id = OperationalEventService._sanitize_request_id(
            request_id
        )
        db.add(
            OperationalEventOccurrence(
                operational_event=event,
                occurrence_type=occurrence_type.value,
                actor_user_id=actor_user_id,
                actor_role=actor_role.value,
                request_id=sanitized_request_id,
                safe_failure_category=safe_failure_category,
                status_before=status_before,
                status_after=status_after,
                safe_metadata=safe_metadata,
                occurred_at=occurred_at,
            )
        )

    @staticmethod
    def _record_after_concurrent_insert(
        db: Session,
        *,
        dedupe_key: str,
        occurred_at: datetime,
        target_user_id: UUID | None,
        actor_user_id: UUID | None,
        actor_role: AuditActorRole,
        request_id: str | None,
        safe_failure_category: str | None,
        safe_metadata: dict[str, Any] | None,
    ) -> OperationalEvent:
        event = OperationalEventService._find_active_event_for_update(db, dedupe_key)
        if event is None:
            raise RuntimeError("Concurrent operational event could not be loaded.")

        status_before = event.status
        OperationalEventService._apply_repeat(
            event,
            occurred_at=occurred_at,
            target_user_id=target_user_id,
        )
        OperationalEventService._add_occurrence(
            db,
            event=event,
            occurrence_type=OperationalEventOccurrenceType.EVENT_OCCURRED,
            actor_user_id=actor_user_id,
            actor_role=actor_role,
            request_id=request_id,
            safe_failure_category=safe_failure_category,
            status_before=status_before,
            status_after=event.status,
            safe_metadata=safe_metadata,
            occurred_at=occurred_at,
        )
        db.commit()
        return event

    @staticmethod
    def _resolve_locked_event(
        db: Session,
        *,
        event: OperationalEvent,
        actor_user_id: UUID | None,
        actor_role: AuditActorRole,
        occurrence_type: OperationalEventOccurrenceType,
        request_id: str | None,
    ) -> OperationalEvent:
        occurred_at = datetime.now(timezone.utc)
        status_before = event.status
        event.status = OperationalEventStatus.RESOLVED.value
        event.resolved_by_user_id = actor_user_id
        event.resolved_at = occurred_at
        OperationalEventService._add_occurrence(
            db,
            event=event,
            occurrence_type=occurrence_type,
            actor_user_id=actor_user_id,
            actor_role=actor_role,
            request_id=request_id,
            status_before=status_before,
            status_after=event.status,
            occurred_at=occurred_at,
        )
        db.commit()
        db.refresh(event)
        return event

    @staticmethod
    def _sanitize_request_id(value: str | None) -> str | None:
        if not value:
            return None
        sanitized = value[:100]
        if not all(character.isalnum() or character in "-_.:" for character in sanitized):
            return None
        return sanitized
