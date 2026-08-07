import { apiClient } from "@/lib/apiClient";

export type AssignmentStatus =
  | "REQUESTED"
  | "ACCEPTED"
  | "REJECTED"
  | "ACTIVE"
  | "CANCELLED"
  | "COMPLETED";

export type CaregiverProfileResponse = {
  id: string;
  user_id: string | null;
  name: string;
  phone: string | null;
  gender: string | null;
  birth_date: string | null;
  experience_years: number | null;
  introduction: string | null;
  services: unknown[];
  service_regions: unknown[];
  languages: unknown[];
  certifications: unknown[];
  preferred_work_types: unknown[];
  availability: Record<
    string,
    unknown
  >;
  base_hourly_rate:
    | string
    | number
    | null;
  rating: string | number | null;
  review_count: number;
  status: string;
  profile: Record<
    string,
    unknown
  >;
  created_at: string;
  updated_at: string;
};

export type CaregiverProfileUpdatePayload = {
  name?: string;
  phone?: string | null;
  gender?: string | null;
  birth_date?: string | null;
  experience_years?: number | null;
  introduction?: string | null;
  services?: string[];
  service_regions?: string[];
  languages?: string[];
  certifications?: string[];
  preferred_work_types?: string[];
  availability?: Record<string, unknown>;
  base_hourly_rate?: number | null;
  profile?: Record<string, unknown>;
};

export const CAREGIVER_PROFILE_UPDATED_EVENT =
  "caregiver-profile-updated";
  
export type CaregiverAssignment = {
  id: string;
  patient_id: string;
  report_revision_id:
    | string
    | null;
  guardian_id: string;
  caregiver_id: string;

  patient_name: string | null;
  patient_gender: string | null;
  guardian_name: string | null;
  caregiver_name: string | null;

  hourly_rate:
    | string
    | number
    | null;

  start_date: string;
  end_date: string;
  status: AssignmentStatus;
  memo: string | null;

  requested_by: string | null;
  approved_by: string | null;
  cancelled_by: string | null;

  caregiver_completion_requested_by: string | null;
  guardian_completed_by: string | null;

  requested_at: string;
  approved_at: string | null;
  cancelled_at: string | null;

  caregiver_completion_requested_at: string | null;
  completed_at: string | null;

  created_at: string;
  updated_at: string;
};

export type ScheduleTask = {
  time?: string;
  category?: string;
  title?: string;
  detail?: string;
  reason?: string;
  priority?: string;
};

export type DaySchedule = {
  day?: string;
  tasks?: ScheduleTask[];
};

export type AssignmentSchedule = {
  assignment_id: string;
  patient_id: string;
  patient_name: string;
  report_revision_id: string;
  assignment_status:
    AssignmentStatus;
  start_date: string;
  end_date: string;
  result: {
    format?: string;
    weeklySchedule?: DaySchedule[];
    vipPlan?: {
      title?: string;
      subtitle?: string;
      clinicalPurpose?: string[];
      behavioralInterventions?: string[];
      environmentalSafetyGuides?: string[];
    };
  };
  approved_at: string | null;
};

export type AssignedPatientResponse = {
  assignment_id: string;
  assignment_status:
    | "ACCEPTED"
    | "ACTIVE";

  assignment_start_date: string;
  assignment_end_date: string;
  caregiver_completion_requested_at:
  | string
  | null;
  hourly_rate:
    | string
    | number
    | null;
  assignment_memo: string | null;

  patient_id: string;
  patient_name: string;
  birth_date: string | null;
  gender: string | null;
  relation: string | null;
  patient_phone: string | null;
  diagnosis: string | null;
  cognitive_status: string | null;
  mobility_status: string | null;
  address: string | null;
  patient_memo: string | null;
  care_status: string;
  profile: Record<
    string,
    unknown
  >;

  guardian_id: string;
  guardian_name: string | null;
  guardian_phone: string | null;
};

export type CaregiverSurveySummaryItem = {
  key: string;
  label: string;
  value: string;
};

export type CaregiverSurveySummarySection = {
  title: string;
  items: CaregiverSurveySummaryItem[];
};

export type CaregiverPatientSurveySummary = {
  patient_id: string;
  patient_name: string;
  survey_response_id: string;
  submitted_at: string | null;
  sections: CaregiverSurveySummarySection[];
};

export type AssignedPatientWithSchedule = {
  patient: AssignedPatientResponse;
  schedule: AssignmentSchedule | null;
};

export type CareRecordChecklist =
  Record<
    string,
    {
      checked: boolean;
      note: string;
    }
  >;

export type CareRecordObservation = {
  energy: string;
  appetite: string;
  mood: string;
  communication: string;
  bodyTemperature: string;
};

export type CareRecordMeals =
  Record<
    string,
    {
      intake: string;
      water: string;
      memo: string;
    }
  >;

export type CareRecordBowelSleep = {
  bowelCount: string;
  bowelType: string;
  bowelIssue: boolean;
  sleepHours: string;
  nightWake: string;
  sleepQuality: string;
};

export type CareRecordHandover = {
  observationMemo: string;
  nextCareMemo: string;
};

export type CareRecordUpsertPayload = {
  assignment_id: string;
  care_date: string;
  checklist: CareRecordChecklist;
  observation: CareRecordObservation;
  meals: CareRecordMeals;
  bowel_sleep: CareRecordBowelSleep;
  handover: CareRecordHandover;
};

export type CareRecordResponse =
  CareRecordUpsertPayload & {
    id: string;
    patient_id: string;
    caregiver_id: string;
    schedule_checklist: Record<string, unknown>;
    created_at: string;
    updated_at: string;
  };

export type ScheduleChecklistUpsertPayload = {
    assignment_id: string;
    care_date: string;
    report_revision_id: string;
    item_ids: string[];
    checked_item_ids: string[];
  };

export async function getDailyCareRecord(
    assignmentId: string,
    careDate: string
  ) {
    const params =
      new URLSearchParams({
        assignment_id: assignmentId,
        care_date: careDate,
      });

    return apiClient<
      CareRecordResponse
    >(
      `/api/caregivers/care-records/daily?${params.toString()}`
    );
  }

export async function getCareRecordsForDate(
  careDate: string
) {
  const params =
    new URLSearchParams({
      date_from: careDate,
      date_to: careDate,
      limit: "100",
    });

  return apiClient<
    CareRecordResponse[]
  >(
    `/api/caregivers/care-records?${params.toString()}`
  );
}

export async function getCareRecordsForPatient(
  patientId: string
) {
  const params =
    new URLSearchParams({
      patient_id: patientId,
      limit: "100",
    });

  return apiClient<
    CareRecordResponse[]
  >(
    `/api/caregivers/care-records?${params.toString()}`
  );
}

export async function upsertDailyCareRecord(
  payload: CareRecordUpsertPayload
) {
  return apiClient<
    CareRecordResponse
  >(
    "/api/caregivers/care-records/daily",
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
}

export async function upsertDailyScheduleChecklist(
  payload:
    ScheduleChecklistUpsertPayload
) {
  return apiClient<
    CareRecordResponse
  >(
    (
      "/api/caregivers/" +
      "care-records/daily/" +
      "schedule-checklist"
    ),
    {
      method: "PUT",
      body: JSON.stringify(
        payload
      ),
    }
  );
}
export async function getMyCaregiverProfile() {
  return apiClient<
    CaregiverProfileResponse
  >("/api/caregivers/me");
}

export async function updateMyCaregiverProfile(
  payload: CaregiverProfileUpdatePayload
) {
  return apiClient<CaregiverProfileResponse>(
    "/api/caregivers/me",
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export async function getReceivedAssignments() {
  return apiClient<
    CaregiverAssignment[]
  >(
    "/api/caregivers/assignments/received?limit=100"
  );
}

export async function acceptReceivedAssignment(
  assignmentId: string
) {
  return apiClient<CaregiverAssignment>(
    `/api/caregivers/assignments/${assignmentId}/accept`,
    {
      method: "PATCH",
    }
  );
}

export async function rejectReceivedAssignment(
  assignmentId: string
) {
  return apiClient<CaregiverAssignment>(
    `/api/caregivers/assignments/${assignmentId}/reject`,
    {
      method: "PATCH",
    }
  );
}

export async function startAcceptedAssignment(
  assignmentId: string
) {
  return apiClient<
    CaregiverAssignment
  >(
    `/api/caregivers/assignments/${assignmentId}/start`,
    {
      method: "PATCH",
    }
  );
}

export async function requestAssignmentCompletion(
  assignmentId: string
) {
  return apiClient<
    CaregiverAssignment
  >(
    `/api/caregivers/assignments/${assignmentId}/request-completion`,
    {
      method: "PATCH",
    }
  );
}

export function canViewAssignmentSchedule(
  status: AssignmentStatus
) {
  return (
    status === "REQUESTED" ||
    status === "ACCEPTED" ||
    status === "ACTIVE" ||
    status === "COMPLETED"
  );
}

export async function getAssignmentSchedule(
  assignmentId: string
) {
  return apiClient<
    AssignmentSchedule
  >(
    `/api/caregivers/assignments/${assignmentId}/schedule`
  );
}

export async function getAssignedPatients() {
  return apiClient<
    AssignedPatientResponse[]
  >("/api/caregivers/patients");
}

export async function getAssignedPatient(
  patientId: string
) {
  return apiClient<
    AssignedPatientResponse
  >(
    `/api/caregivers/patients/${patientId}`
  );
}

export async function getAssignedPatientSurveySummary(
  patientId: string
) {
  return apiClient<
    CaregiverPatientSurveySummary
  >(
    `/api/caregivers/patients/${patientId}/survey-summary`
  );
}

export async function loadAssignedPatientsWithSchedules() {
  const patients =
    await getAssignedPatients();

  const rows =
    await Promise.all(
      patients.map(
        async (
          patient
        ): Promise<AssignedPatientWithSchedule> => {
          try {
            const schedule =
              await getAssignmentSchedule(
                patient.assignment_id
              );

            return {
              patient,
              schedule,
            };
          } catch (error) {
            console.error(error);

            return {
              patient,
              schedule: null,
            };
          }
        }
      )
    );

  return rows;
}

export function getScheduleTasksForDate(
  schedule: AssignmentSchedule | null,
  targetDate: Date
): ScheduleTask[] {
  if (
    !schedule ||
    !isDateWithinSchedulePeriod(
      schedule,
      targetDate
    )
  ) {
    return [];
  }

  const dayNames = [
    "일요일",
    "월요일",
    "화요일",
    "수요일",
    "목요일",
    "금요일",
    "토요일",
  ];

  const targetDay =
    dayNames[targetDate.getDay()];

  return (
    schedule.result.weeklySchedule
      ?.find(
        (day) =>
          normalizeDay(day.day) ===
          targetDay
      )
      ?.tasks ?? []
  );
}

export function getTodayScheduleTasks(
  schedule: AssignmentSchedule | null
): ScheduleTask[] {
  return getScheduleTasksForDate(
    schedule,
    new Date()
  );
}

export function isDateWithinSchedulePeriod(
  schedule: AssignmentSchedule | null,
  targetDate: Date
) {
  if (
    !schedule ||
    Number.isNaN(targetDate.getTime())
  ) {
    return false;
  }

  const targetDateKey =
    toLocalDateKey(targetDate);

  return (
    schedule.start_date <= targetDateKey &&
    targetDateKey <= schedule.end_date
  );
}

function toLocalDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(
    date.getMonth() + 1
  ).padStart(2, "0");
  const day = String(
    date.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function getAgeText(
  birthDate: string | null
) {
  if (!birthDate) {
    return "-";
  }

  const birth = new Date(
    `${birthDate}T00:00:00`
  );

  if (
    Number.isNaN(
      birth.getTime()
    )
  ) {
    return "-";
  }

  const today = new Date();

  let age =
    today.getFullYear() -
    birth.getFullYear();

  const birthdayNotPassed =
    today.getMonth() <
      birth.getMonth() ||
    (
      today.getMonth() ===
        birth.getMonth() &&
      today.getDate() <
        birth.getDate()
    );

  if (birthdayNotPassed) {
    age -= 1;
  }

  return `${Math.max(
    age,
    0
  )}세`;
}

export function getGenderText(
  gender: string | null
) {
  switch (gender) {
    case "MALE":
    case "남":
    case "남자":
      return "남자";

    case "FEMALE":
    case "여":
    case "여자":
      return "여자";

    case "OTHER":
    case "기타":
      return "기타";

    default:
      return "-";
  }
}

export function getProfileText(
  profile: Record<
    string,
    unknown
  >,
  key: string,
  fallback = "-"
) {
  const value = profile[key];

  return typeof value === "string" &&
    value.trim()
    ? value.trim()
    : fallback;
}

function normalizeDay(
  day: string | undefined
) {
  if (!day) {
    return "";
  }

  const normalized =
    day
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "");

  const koreanDays = [
    "월요일",
    "화요일",
    "수요일",
    "목요일",
    "금요일",
    "토요일",
    "일요일",
  ];

  for (
    const koreanDay of
    koreanDays
  ) {
    if (
      normalized.includes(
        koreanDay
      )
    ) {
      return koreanDay;
    }
  }

  const aliases: Record<
    string,
    string
  > = {
    월: "월요일",
    화: "화요일",
    수: "수요일",
    목: "목요일",
    금: "금요일",
    토: "토요일",
    일: "일요일",

    mon: "월요일",
    monday: "월요일",

    tue: "화요일",
    tuesday: "화요일",

    wed: "수요일",
    wednesday: "수요일",

    thu: "목요일",
    thursday: "목요일",

    fri: "금요일",
    friday: "금요일",

    sat: "토요일",
    saturday: "토요일",

    sun: "일요일",
    sunday: "일요일",
  };

  return (
    aliases[normalized] ??
    ""
  );
}

export function getKoreaDateKey() {
  const parts =
    new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone: "Asia/Seoul",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }
    ).formatToParts(
      new Date()
    );

  const values =
    Object.fromEntries(
      parts.map(
        (part) => [
          part.type,
          part.value,
        ]
      )
    );

  return (
    `${values.year}-` +
    `${values.month}-` +
    `${values.day}`
  );
}

export function isKoreaTodayWithinPeriod(
  startDate: string,
  endDate: string
) {
  const today =
    getKoreaDateKey();

  return (
    startDate <= today &&
    today <= endDate
  );
}

export function getCaregiverApiErrorMessage(
  error: unknown,
  fallback: string
) {
  if (
    !(error instanceof Error)
  ) {
    return fallback;
  }

  try {
    const parsed =
      JSON.parse(
        error.message
      ) as {
        detail?: unknown;
      };

    if (
      typeof parsed.detail ===
      "string"
    ) {
      return parsed.detail;
    }
  } catch {
    // JSON 응답이 아니면 일반 오류 메시지를 사용합니다.
  }

  return (
    error.message.trim() ||
    fallback
  );
}

export function canRequestCareCompletion(
  assignmentStatus: string,
  assignmentEndDate: string,
  completionRequestedAt:
    | string
    | null
) {
  return (
    assignmentStatus === "ACTIVE" &&
    completionRequestedAt === null &&
    getKoreaDateKey() >=
      assignmentEndDate
  );
}