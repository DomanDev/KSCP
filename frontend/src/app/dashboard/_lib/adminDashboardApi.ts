import {
  apiClient,
} from "@/lib/apiClient";


export type AdminDashboardSummary = {
  total_users: number;
  guardian_users: number;
  caregiver_users: number;
  admin_users: number;

  total_patients: number;
  active_patients: number;

  total_assignments: number;
  active_assignments: number;
  pending_assignment_requests: number;
  pending_care_completion_confirmations: number;

  pending_ai_requests: number;
  approved_ai_schedules: number;

  audit_log_count: number;
  open_high_risk_operational_log_count: number;
};


export async function
getAdminDashboardSummary() {
  return apiClient<
    AdminDashboardSummary
  >(
    "/api/admin/dashboard/summary"
  );
}
