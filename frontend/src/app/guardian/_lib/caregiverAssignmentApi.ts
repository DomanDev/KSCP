import { apiClient } from "@/lib/apiClient";

export type GuardianCaregiverAssignment = {
  id: string;
  patient_id: string;
  report_revision_id: string | null;
  guardian_id: string;
  caregiver_id: string;

  patient_name: string | null;
  patient_gender?: string | null;
  guardian_name: string | null;
  caregiver_name: string | null;

  hourly_rate: string | number | null;
  start_date: string;
  end_date: string;

  status: string;
  memo: string | null;

  requested_by: string | null;
  approved_by: string | null;
  cancelled_by: string | null;

  caregiver_completion_requested_by:
    | string
    | null;

  guardian_completed_by:
    | string
    | null;

  requested_at: string;
  approved_at: string | null;
  cancelled_at: string | null;

  caregiver_completion_requested_at:
    | string
    | null;

  completed_at: string | null;

  created_at: string;
  updated_at: string;
};

const OPEN_ASSIGNMENT_STATUSES =
  new Set([
    "REQUESTED",
    "ACCEPTED",
    "ACTIVE",
  ]);

const CONFIRMED_ASSIGNMENT_STATUSES =
  new Set([
    "ACCEPTED",
    "ACTIVE",
  ]);

const CURRENT_STATUS_PRIORITY:
  Record<string, number> = {
    ACTIVE: 3,
    ACCEPTED: 2,
    REQUESTED: 1,
  };

export async function getGuardianCaregiverAssignments() {
  return apiClient<
    GuardianCaregiverAssignment[]
  >(
    "/api/caregivers/assignments/me?limit=100"
  );
}

export function getPatientAssignments(
  assignments:
    GuardianCaregiverAssignment[],
  patientId: string
) {
  return assignments
    .filter(
      (assignment) =>
        assignment.patient_id ===
        patientId
    )
    .sort(
      (first, second) =>
        getAssignmentTimestamp(
          second
        ) -
        getAssignmentTimestamp(
          first
        )
    );
}

export function getCurrentPatientAssignment(
  assignments:
    GuardianCaregiverAssignment[],
  patientId: string
) {
  const currentAssignments =
    getPatientAssignments(
      assignments,
      patientId
    ).filter(
      (assignment) =>
        isOpenAssignmentStatus(
          assignment.status
        )
    );

  return (
    currentAssignments.sort(
      (first, second) => {
        const priorityDifference =
          (
            CURRENT_STATUS_PRIORITY[
              second.status
            ] ?? 0
          ) -
          (
            CURRENT_STATUS_PRIORITY[
              first.status
            ] ?? 0
          );

        if (
          priorityDifference !== 0
        ) {
          return priorityDifference;
        }

        return (
          getAssignmentTimestamp(
            second
          ) -
          getAssignmentTimestamp(
            first
          )
        );
      }
    )[0] ?? null
  );
}

export function isOpenAssignmentStatus(
  status: string
) {
  return (
    OPEN_ASSIGNMENT_STATUSES.has(
      status
    )
  );
}

export function isConfirmedAssignmentStatus(
  status: string
) {
  return (
    CONFIRMED_ASSIGNMENT_STATUSES.has(
      status
    )
  );
}

export function getAssignmentStatusLabel(
  status: string
) {
  const labels:
    Record<string, string> = {
      REQUESTED:
        "간병인 수락 대기",
      ACCEPTED:
        "간병인 수락 완료",
      ACTIVE:
        "돌봄 진행 중",
      COMPLETED:
        "돌봄 완료",
      REJECTED:
        "배정 요청 거절",
      CANCELLED:
        "배정 요청 취소",

      REGISTERED:
        "간병인 미배정",
      ASSIGNED:
        "간병인 수락 완료",
    };

  return labels[status] ?? status;
}

export function getAssignmentStatusBadgeClass(
  status: string
) {
  const classes:
    Record<string, string> = {
      REQUESTED:
        "border-yellow-200 bg-yellow-50 text-yellow-700",

      ACCEPTED:
        "border-blue-200 bg-blue-50 text-blue-600",

      ACTIVE:
        "border-emerald-200 bg-emerald-50 text-emerald-700",

      COMPLETED:
        "border-green-200 bg-green-50 text-green-700",

      REJECTED:
        "border-red-200 bg-red-50 text-red-600",

      CANCELLED:
        "border-slate-200 bg-slate-50 text-slate-500",

      REGISTERED:
        "border-slate-200 bg-slate-50 text-slate-500",

      ASSIGNED:
        "border-blue-200 bg-blue-50 text-blue-600",
    };

  return (
    classes[status] ??
    "border-slate-200 bg-slate-50 text-slate-500"
  );
}

export function getAssignmentStageIndex(
  status: string
) {
  switch (
    status.trim().toUpperCase()
  ) {
    case "REQUESTED":
      return 1;

    case "ACCEPTED":
    case "ASSIGNED":
      return 2;

    case "ACTIVE":
      return 3;

    case "COMPLETED":
    case "DISCHARGED":
      return 4;

    case "REGISTERED":
    case "REJECTED":
    case "CANCELLED":
    case "INACTIVE":
    default:
      return 0;
  }
}


export function getAssignmentProgress(
  status: string
) {
  const stageIndex =
    getAssignmentStageIndex(
      status
    );

  return `${(
    stageIndex + 1
  ) * 20}%`;
}

export function formatAssignmentHourlyRate(
  value: string | number | null
) {
  const amount = Number(value);

  if (
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    return "시급 미입력";
  }

  return (
    `시급 ${amount.toLocaleString(
      "ko-KR"
    )}원`
  );
}

export function formatAssignmentPeriod(
  startDate: string,
  endDate: string
) {
  if (
    !startDate ||
    !endDate
  ) {
    return "기간 미입력";
  }

  return (
    `${startDate} ~ ${endDate}`
  );
}

function getAssignmentTimestamp(
  assignment:
    GuardianCaregiverAssignment
) {
  const timestamp =
    new Date(
      assignment.updated_at ||
      assignment.created_at ||
      assignment.requested_at
    ).getTime();

  return Number.isNaN(timestamp)
    ? 0
    : timestamp;
}

export type CompleteCareAssignmentPayload = {
  rating: number;
  comment?: string | null;
};

export async function completeCareAssignment(
  assignmentId: string,
  payload: CompleteCareAssignmentPayload
) {
  return apiClient<
    GuardianCaregiverAssignment
  >(
    `/api/caregivers/assignments/${assignmentId}/complete`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function isCompletionPending(
  assignment:
    GuardianCaregiverAssignment | null
) {
  return Boolean(
    assignment &&
      assignment.status === "ACTIVE" &&
      assignment
        .caregiver_completion_requested_at
  );
}

export function getAssignmentDisplayStatusLabel(
  assignment:
    GuardianCaregiverAssignment
) {
  if (
    isCompletionPending(
      assignment
    )
  ) {
    return "돌봄 완료 확인 필요";
  }

  return getAssignmentStatusLabel(
    assignment.status
  );
}

export function getAssignmentDisplayStatusBadgeClass(
  assignment:
    GuardianCaregiverAssignment
) {
  if (
    isCompletionPending(
      assignment
    )
  ) {
    return (
      "border-amber-200 " +
      "bg-amber-50 " +
      "text-amber-700"
    );
  }

  return getAssignmentStatusBadgeClass(
    assignment.status
  );
}