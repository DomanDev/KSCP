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
    pending_assignment_requests: int
    pending_care_completion_confirmations: int

    pending_ai_requests: int
    approved_ai_schedules: int

    audit_log_count: int
    open_high_risk_operational_log_count: int