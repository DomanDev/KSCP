import {
  apiClient,
} from "@/lib/apiClient";

export type CompletedCareRecord = {
  id: string;
  assignment_id: string;
  patient_id: string;
  caregiver_id: string;
  care_date: string;

  checklist:
    Record<string, unknown>;

  schedule_checklist:
    Record<string, unknown>;

  observation:
    Record<string, unknown>;

  meals:
    Record<string, unknown>;

  bowel_sleep:
    Record<string, unknown>;

  handover:
    Record<string, unknown>;

  risk_level:
    "NORMAL" | "HIGH";

  risk_category:
    string | null;

  created_at: string;
  updated_at: string;
};

export type CompletedCareHistory = {
  assignment_id: string;
  patient_id: string;
  caregiver_id: string;

  patient_name: string;
  caregiver_name: string;

  start_date: string;
  end_date: string;

  hourly_rate:
    | string
    | number
    | null;

  assignment_memo:
    | string
    | null;

  completed_at:
    | string
    | null;

  review: {
    rating: number;
    comment: string | null;
    created_at: string;
  } | null;

  care_records:
    CompletedCareRecord[];
};

export async function getCaregiverCompletedCareHistory(
  assignmentId: string
) {
  return apiClient<
    CompletedCareHistory
  >(
    `/api/caregivers/completed-assignments/${assignmentId}`
  );
}

export async function getGuardianCompletedCareHistory(
  assignmentId: string
) {
  return apiClient<
    CompletedCareHistory
  >(
    `/api/caregivers/assignments/${assignmentId}/completed-history`
  );
}

export async function getAdminCompletedCareHistory(
  assignmentId: string
) {
  return apiClient<
    CompletedCareHistory
  >(
    `/api/admin/caregiver-assignments/${assignmentId}/completed-history`
  );
}