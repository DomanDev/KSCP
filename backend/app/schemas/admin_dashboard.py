from pydantic import BaseModel


class AdminDashboardSummary(
    BaseModel
):
    total_users: int
    guardian_users: int
    caregiver_users: int
    admin_users: int

    total_patients: int
    active_patients: int

    total_assignments: int
    active_assignments: int

    pending_ai_requests: int
    audit_log_count: int
    open_high_risk_operational_log_count: int
