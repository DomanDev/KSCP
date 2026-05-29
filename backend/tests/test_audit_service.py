import uuid

from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.services.audit_service import AuditService


def test_audit_metadata_sanitizer_uses_allowlist_and_drops_sensitive_values() -> None:
    safe_id = uuid.uuid4()

    sanitized = AuditService.sanitize_metadata(
        {
            "endpoint": "test_endpoint",
            "success": True,
            "status_before": "REVISED",
            "status_after": "APPROVED",
            "report_revision_id": safe_id,
            "count": 3,
            "password": "must-not-store",
            "token": "must-not-store",
            "answers": {"sensitive": "health answer"},
            "original_result": {"sensitive": "ai output"},
            "revised_result": {"sensitive": "final output"},
            "result": {"sensitive": "user result"},
            "request_body": {"sensitive": "body"},
            "safe_failure_category": {"nested": "not stored"},
        }
    )

    assert sanitized == {
        "endpoint": "test_endpoint",
        "success": True,
        "status_before": "REVISED",
        "status_after": "APPROVED",
        "report_revision_id": str(safe_id),
        "count": 3,
    }


def test_audit_creation_failure_returns_none_without_raising() -> None:
    class FailingDb:
        rolled_back = False

        def add(self, _audit_log):
            raise RuntimeError("database unavailable")

        def rollback(self):
            self.rolled_back = True

    db = FailingDb()

    audit_log = AuditService.create_audit_log(
        db,
        actor_user_id=None,
        actor_role=AuditActorRole.SYSTEM,
        action=AuditLogAction.USER_LOGIN_FAILED,
        target_type=AuditTargetType.SYSTEM,
        metadata={"endpoint": "test_endpoint", "password": "must-not-store"},
    )

    assert audit_log is None
    assert db.rolled_back is True
