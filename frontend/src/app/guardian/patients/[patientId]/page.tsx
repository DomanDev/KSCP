"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { apiClient } from "@/lib/apiClient";
import {
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

import {
  SENIOR_CARE_STORAGE_KEY,
  SENIOR_CARE_UPDATED_EVENT,
  SENIOR_TEST_DEFINITIONS,
  getSeniorTestDefinition,
  getSeniorTestResults,
  type SeniorTestId,
} from "../../_lib/seniorCare";

import {
  completeCareAssignment,
  formatAssignmentHourlyRate,
  formatAssignmentPeriod,
  getAssignmentDisplayStatusBadgeClass,
  getAssignmentDisplayStatusLabel,
  getAssignmentStatusBadgeClass,
  getAssignmentStatusLabel,
  getCurrentPatientAssignment,
  getGuardianCaregiverAssignments,
  getPatientAssignments,
  isCompletionPending,
  isConfirmedAssignmentStatus,
  type GuardianCaregiverAssignment,
} from "../../_lib/caregiverAssignmentApi";

type PatientTab =
  | "timeline"
  | "ai-schedule"
  | "info"
  | "care-records"
  | "memo"
  | "senior-care";

type AiScheduleView = "vip" | "weekly" | "today";

const CARE_SCHEDULE_TYPE_LABELS: Record<string, string> = {
  comprehensive: "기본 돌봄형",
  cognitive: "인지·정서 안정형",
  functional: "기능 회복·활동 유지형",
};

type MemoCategory = "일반" | "요청" | "질문" | "관찰" | "중요";

type Caregiver = {
  id: string;
  name: string;
  wage: string;
  status: string;
};

type Medication = {
  id: string;
  name: string | null;
  dose: string | null;
  timing: string[];
  afterMeal: string | null;
  note: string | null;
  specialTreatments: string[];
  insulinNote: string | null;
  recentAdmission: string | null;
  recentSurgery: string | null;
  regularCareCycle: string | null;
  nextAppointment: string | null;
};
type EmergencyContact = {
  name: string;
  type: string;
  phone: string;
};

type TimelineItem = {
  id: string;
  date: string;
  time: string;
  type: "ai" | "memo" | "care-record";
  title: string;
  status?: string;
  content: string;
};

type AiSchedule = {
  version: string;
  scheduleTypeIds: string[];
  status: string;
  createdAt: string;
  summary: string;
  goals: string[];
  recommendedSchedule: string[];
  cautions: string[];
  weeklySchedule: {
    day: string;
    morning: string;
    afternoon: string;
    evening: string;
  }[];
  todayPlan: {
    time: string;
    title: string;
    detail: string;
  }[];
};

type UserResultApiResponse = {
  id: string;
  patient_id: string | null;
  schedule_type_ids: string[];
  result: unknown;
  approved_at: string | null;
  created_at: string;
};

type CareRecord = {
  id: string;
  date: string;
  time: string;
  caregiverName: string;
  observation: string;
  nextMemo: string;
};

type SharedMemo = {
  id: string;
  author: string;
  role: string;
  category: MemoCategory;
  content: string;
  createdAt: string;
};

type SeniorTest = {
  id: SeniorTestId;
  name: string;
  score: number | null;
  status: "미완료" | "완료";
  completedAt?: string;
  resultLabel?: string;
};

type Patient = {
  id: string;
  name: string;
  age: string;
  gender: string;
  condition: string;
  diagnosis: string;
  mobility: string;
  diet: string;
  address: string;
  relation: string;
  caregiver: Caregiver | null;
  currentAssignment: GuardianCaregiverAssignment | null;
  assignments: GuardianCaregiverAssignment[];
  medications: Medication[];
  emergencyContacts: EmergencyContact[];
  timeline: TimelineItem[];
  aiSchedules: AiSchedule[];
  careRecords: CareRecord[];
  memos: SharedMemo[];
  seniorTests: SeniorTest[];
  
};

type PatientApiResponse = {
  id: string;
  guardian_id: string;
  name: string;
  birth_date: string | null;
  gender: string | null;
  relation: string | null;
  phone: string | null;
  diagnosis: string | null;
  address: string | null;
  memo: string | null;
  care_status: string;
  profile: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};

const tabs: { id: PatientTab; label: string; icon: string }[] = [
  { id: "timeline", label: "케어 타임라인", icon: "⟳" },
  { id: "ai-schedule", label: "AI 스케줄", icon: "▣" },
  { id: "info", label: "환자 정보", icon: "♙" },
  { id: "care-records", label: "케어 기록", icon: "▤" },
  { id: "memo", label: "공유 메모", icon: "☵" },
  { id: "senior-care", label: "시니어케어", icon: "🧠" },
];

const memoCategories: MemoCategory[] = [
  "일반",
  "요청",
  "질문",
  "관찰",
  "중요",
];

function mapPatientToDetailItem(
  patient: PatientApiResponse,
  resultRows:
    UserResultApiResponse[],
  assignmentRows:
    GuardianCaregiverAssignment[]
): Patient {
  const profile = patient.profile ?? {};

  const patientAssignments =
    getPatientAssignments(
      assignmentRows,
      patient.id
    );

  const currentAssignment =
    getCurrentPatientAssignment(
      assignmentRows,
      patient.id
    );

  const confirmedAssignment =
    currentAssignment &&
    isConfirmedAssignmentStatus(
      currentAssignment.status
    )
      ? currentAssignment
      : null;

  return {
    id: patient.id,
    name: patient.name,
    age: getAgeText(patient.birth_date),
    gender: patient.gender ?? "-",
    condition: patient.diagnosis || "진단 정보 없음",
    diagnosis: patient.diagnosis || "진단 정보 없음",
    mobility: getProfileText(
      profile,
      ["mobilityType", "mobility", "walkingStatus"],
      "이동 정보 없음"
    ),
    diet: getProfileText(
      profile,
      ["mealType", "diet", "meal"],
      "식이 정보 없음"
    ),
    address: patient.address || "주소 정보 없음",
    relation: patient.relation || "-",
    caregiver:
      confirmedAssignment
        ? {
            id:
              confirmedAssignment
                .caregiver_id,

            name:
              confirmedAssignment
                .caregiver_name ??
              "간병인 이름 없음",

            wage:
              formatAssignmentHourlyRate(
                confirmedAssignment
                  .hourly_rate
              ),

            status:
              getAssignmentStatusLabel(
                confirmedAssignment
                  .status
              ),
          }
        : null,

    currentAssignment,
    assignments:
      patientAssignments,
    medications: mapMedicationProfile(
      profile,
      patient.id
    ),
    emergencyContacts: patient.phone
      ? [
          {
            name: "연락처",
            type: "등록 연락처",
            phone: patient.phone,
          },
        ]
      : [],
    timeline: patient.memo
      ? [
          {
            id: `${patient.id}-memo`,
            date: formatDateText(patient.created_at),
            time: formatTimeText(patient.created_at),
            type: "memo",
            title: "보호자 메모",
            content: patient.memo,
          },
        ]
      : [],
    // /api/results/me는 현재 보호자 소유의 APPROVED 결과만 반환한다.
    aiSchedules: mapApprovedResultsToSchedules(resultRows, patient.id),
    careRecords: [],
    memos: patient.memo
      ? [
          {
            id: `${patient.id}-memo`,
            author: "보호자",
            role: "보호자",
            category: "일반",
            content: patient.memo,
            createdAt: formatDateTimeText(patient.created_at),
          },
        ]
      : [],
    seniorTests: createEmptySeniorTests(),
  };
}

function mapApprovedResultsToSchedules(
  resultRows: UserResultApiResponse[],
  patientId: string
): AiSchedule[] {
  return resultRows
    .filter((row) => row.patient_id === patientId)
    .sort(
      (first, second) =>
        getDateTimestamp(first.approved_at ?? first.created_at) -
        getDateTimestamp(second.approved_at ?? second.created_at)
    )
    .map((row, index) => mapApprovedResultToSchedule(row, index + 1))
    .reverse();
}

function mapApprovedResultToSchedule(
  row: UserResultApiResponse,
  versionNumber: number
): AiSchedule {
  const result = asRecord(row.result);
  const vipPlan = asRecord(result.vipPlan);
  const weeklySchedule = asRecordArray(result.weeklySchedule);
  const clinicalPurpose = getStringArray(vipPlan.clinicalPurpose);
  const behavioralInterventions = getStringArray(
    vipPlan.behavioralInterventions
  );
  const environmentalSafetyGuides = getStringArray(
    vipPlan.environmentalSafetyGuides
  );
  const riskCautions = asRecordArray(vipPlan.detailedCareRisks)
    .map((risk) => getString(risk.prevention_guide))
    .filter((item): item is string => Boolean(item));

  const mappedWeek = weeklySchedule.map((dayRow) => {
    const tasks = asRecordArray(dayRow.tasks);

    return {
      day: getString(dayRow.day) ?? "요일 미지정",
      morning: summarizeTasks(tasks, 0, 12),
      afternoon: summarizeTasks(tasks, 12, 18),
      evening: summarizeTasks(tasks, 18, 24),
    };
  });

  const todayTasks = asRecordArray(weeklySchedule[0]?.tasks).map((task) => ({
    time: getString(task.time) ?? "시간 미지정",
    title: getString(task.title) ?? "돌봄 일정",
    detail:
      getString(task.detail) ??
      getString(task.reason) ??
      "상세 내용이 없습니다.",
  }));

  return {
    version: `v${versionNumber}`,
    scheduleTypeIds: row.schedule_type_ids ?? [],
    status: "완료",
    createdAt: formatDateTimeText(row.approved_at ?? row.created_at),
    summary:
      getString(vipPlan.subtitle) ??
      getString(vipPlan.title) ??
      "관리자가 승인한 AI 케어 스케줄입니다.",
    goals: clinicalPurpose,
    recommendedSchedule: behavioralInterventions,
    cautions: [...riskCautions, ...environmentalSafetyGuides],
    weeklySchedule: mappedWeek,
    todayPlan: todayTasks,
  };
}

function summarizeTasks(
  tasks: Record<string, unknown>[],
  startHour: number,
  endHour: number
): string {
  const titles = tasks
    .filter((task) => {
      const hour = getTaskStartHour(getString(task.time));
      return hour !== null && hour >= startHour && hour < endHour;
    })
    .map((task) => getString(task.title))
    .filter((title): title is string => Boolean(title));

  return titles.length > 0 ? titles.join(", ") : "등록된 일정 없음";
}

function getTaskStartHour(time: string | null): number | null {
  if (!time) {
    return null;
  }

  const match = time.match(/^(\d{1,2}):\d{2}/);
  if (!match) {
    return null;
  }

  const hour = Number(match[1]);
  return Number.isInteger(hour) && hour >= 0 && hour < 24 ? hour : null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asRecordArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(asRecord) : [];
}

function getString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function getStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is string => typeof item === "string" && Boolean(item.trim())
      )
    : [];
}

function getDateTimestamp(value: string): number {
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function getAgeText(birthDate: string | null) {
  if (!birthDate) {
    return "-";
  }

  const birthYear = Number(birthDate.slice(0, 4));

  if (Number.isNaN(birthYear)) {
    return "-";
  }

  const currentYear = new Date().getFullYear();
  return `${currentYear - birthYear}세`;
}

function getProfileText(
  profile: Record<string, unknown>,
  keys: string[],
  fallback: string
) {
  for (const key of keys) {
    const value = profile[key];
    const text = stringifyProfileValue(value);

    if (text) {
      return text;
    }
  }

  return fallback;
}

function stringifyProfileValue(value: unknown) {
  if (typeof value === "string" && value.trim()) {
    return value;
  }

  if (Array.isArray(value) && value.length > 0) {
    return value.map(String).join(", ");
  }

  return null;
}

function mapMedicationProfile(
  profile: Record<string, unknown>,
  patientId: string
): Medication[] {
  const medication: Medication = {
    id: `${patientId}-medication-profile`,

    name: getNormalizedProfileText(
      profile,
      [
        "medicationName",
        "medication_name",
      ]
    ),

    dose: getNormalizedProfileText(
      profile,
      [
        "medicationDose",
        "medication_dose",
      ]
    ),

    timing: getNormalizedProfileStringList(
      profile,
      [
        "medicationTime",
        "medication_time",
      ]
    ),

    afterMeal: getNormalizedProfileText(
      profile,
      [
        "medicationAfterMeal",
        "medication_after_meal",
      ]
    ),

    note: getNormalizedProfileText(
      profile,
      [
        "medicationNote",
        "medication_note",
      ]
    ),

    specialTreatments:
      getNormalizedProfileStringList(
        profile,
        [
          "specialTreatments",
          "special_treatments",
        ]
      ),

    insulinNote: getNormalizedProfileText(
      profile,
      [
        "insulinNote",
        "insulin_note",
      ]
    ),

    recentAdmission:
      getNormalizedProfileText(
        profile,
        [
          "recentAdmission",
          "recent_admission",
        ]
      ),

    recentSurgery:
      getNormalizedProfileText(
        profile,
        [
          "recentSurgery",
          "recent_surgery",
        ]
      ),

    regularCareCycle:
      getNormalizedProfileText(
        profile,
        [
          "regularCareCycle",
          "regular_care_cycle",
        ]
      ),

    nextAppointment:
      formatMedicationDate(
        getNormalizedProfileText(
          profile,
          [
            "nextAppointment",
            "next_appointment",
          ]
        )
      ),
  };

  const hasTextValue = [
    medication.name,
    medication.dose,
    medication.afterMeal,
    medication.note,
    medication.insulinNote,
    medication.recentAdmission,
    medication.recentSurgery,
    medication.regularCareCycle,
    medication.nextAppointment,
  ].some(
    (value) => value !== null
  );

  const hasListValue =
    medication.timing.length > 0 ||
    medication.specialTreatments
      .length > 0;

  return hasTextValue ||
    hasListValue
    ? [medication]
    : [];
}

function getNormalizedProfileText(
  profile: Record<string, unknown>,
  keys: string[]
): string | null {
  for (const key of keys) {
    const normalized =
      normalizeProfileText(
        profile[key]
      );

    if (normalized) {
      return normalized;
    }
  }

  return null;
}

function getNormalizedProfileStringList(
  profile: Record<string, unknown>,
  keys: string[]
): string[] {
  for (const key of keys) {
    const normalized =
      normalizeProfileStringList(
        profile[key]
      );

    if (normalized.length > 0) {
      return normalized;
    }
  }

  return [];
}

function normalizeProfileText(
  value: unknown
): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();

    if (!trimmed) {
      return null;
    }

    const parsed =
      parseProfileJsonValue(
        trimmed
      );

    if (parsed !== trimmed) {
      return normalizeProfileText(
        parsed
      );
    }

    return trimmed;
  }

  if (
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value);
  }

  if (Array.isArray(value)) {
    const normalized =
      normalizeProfileStringList(
        value
      );

    return normalized.length > 0
      ? normalized.join(", ")
      : null;
  }

  if (
    value !== null &&
    typeof value === "object"
  ) {
    const record =
      value as Record<
        string,
        unknown
      >;

    const preferredKeys = [
      "name",
      "value",
      "label",
      "text",
      "dose",
      "time",
      "note",
    ];

    for (
      const key of preferredKeys
    ) {
      const normalized =
        normalizeProfileText(
          record[key]
        );

      if (normalized) {
        return normalized;
      }
    }

    const normalizedValues =
      dedupeProfileStrings(
        Object.values(
          record
        ).flatMap(
          (item) =>
            normalizeProfileStringList(
              item
            )
        )
      );

    return normalizedValues
      .length > 0
      ? normalizedValues.join(", ")
      : null;
  }

  return null;
}

function normalizeProfileStringList(
  value: unknown
): string[] {
  if (typeof value === "string") {
    const trimmed = value.trim();

    if (!trimmed) {
      return [];
    }

    const parsed =
      parseProfileJsonValue(
        trimmed
      );

    if (parsed !== trimmed) {
      return normalizeProfileStringList(
        parsed
      );
    }

    return dedupeProfileStrings(
      trimmed.split(
        /[,，\n]/
      )
    );
  }

  if (
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return [
      String(value),
    ];
  }

  if (Array.isArray(value)) {
    return dedupeProfileStrings(
      value.flatMap(
        (item) =>
          normalizeProfileStringList(
            item
          )
      )
    );
  }

  if (
    value !== null &&
    typeof value === "object"
  ) {
    return dedupeProfileStrings(
      Object.values(
        value
      ).flatMap(
        (item) =>
          normalizeProfileStringList(
            item
          )
      )
    );
  }

  return [];
}

function parseProfileJsonValue(
  value: string
): unknown {
  const firstCharacter =
    value[0];

  const lastCharacter =
    value[
      value.length - 1
    ];

  const isJsonCandidate =
    (
      firstCharacter === "[" &&
      lastCharacter === "]"
    ) ||
    (
      firstCharacter === "{" &&
      lastCharacter === "}"
    ) ||
    (
      firstCharacter === "\"" &&
      lastCharacter === "\""
    );

  if (!isJsonCandidate) {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function dedupeProfileStrings(
  values: string[]
): string[] {
  const normalized =
    values
      .map(
        (value) =>
          value.trim()
      )
      .filter(
        (value) =>
          value.length > 0
      );

  return Array.from(
    new Set(normalized)
  );
}

function formatMedicationDate(
  value: string | null
): string | null {
  if (!value) {
    return null;
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(
      value
    )
  ) {
    return value;
  }

  const date = new Date(
    `${value}T00:00:00`
  );

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return value;
  }

  return date.toLocaleDateString(
    "ko-KR",
    {
      year: "numeric",
      month: "long",
      day: "numeric",
    }
  );
}

function formatDateText(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleDateString("ko-KR");
}

function formatTimeText(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateTimeText(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleString("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getApiErrorMessage(error: unknown) {
  if (!(error instanceof Error) || !error.message) {
    return null;
  }

  try {
    const parsed = JSON.parse(error.message) as { detail?: unknown };

    if (typeof parsed.detail === "string") {
      return parsed.detail;
    }

    return error.message;
  } catch {
    return error.message;
  }
}

export default function GuardianPatientDetailPage() {
  const params = useParams<{ patientId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialTab = getInitialTab(searchParams.get("tab"));

  const [activeTab, setActiveTab] =
    useState<PatientTab>(initialTab);

  const [memoCategory, setMemoCategory] =
    useState<MemoCategory>("일반");

  const [patient, setPatient] = useState<Patient | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [memos, setMemos] = useState<SharedMemo[]>([]);
  const [seniorTests, setSeniorTests] = useState<SeniorTest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [
    isCompletionModalOpen,
    setIsCompletionModalOpen,
  ] = useState(false);

  const [
    completionRating,
    setCompletionRating,
  ] = useState(0);

  const [
    completionComment,
    setCompletionComment,
  ] = useState("");

  const [
    isCompletingCare,
    setIsCompletingCare,
  ] = useState(false);

  const [
    completionErrorMessage,
    setCompletionErrorMessage,
  ] = useState("");

  const [
    completionSuccessMessage,
    setCompletionSuccessMessage,
  ] = useState("");

    useEffect(() => {
      async function fetchPatient() {
        try {
          setIsLoading(true);
          setErrorMessage("");

          const [
            result,
            resultRows,
            assignmentRows,
          ] = await Promise.all([
            apiClient<
              PatientApiResponse
            >(
              `/api/patients/${params.patientId}`
            ),

            apiClient<
              UserResultApiResponse[]
            >("/api/results/me"),

            getGuardianCaregiverAssignments(),
          ]);

          const mappedPatient =
            mapPatientToDetailItem(
              result,
              resultRows,
              assignmentRows
            );

          setPatient(mappedPatient);
          setMemos(mappedPatient.memos);
          setSeniorTests(mappedPatient.seniorTests);
        } catch (error) {
          console.error(error);
          setPatient(null);
          setMemos([]);
          setSeniorTests([]);
          setErrorMessage(
            "환자 정보를 불러오지 못했습니다. 로그인 상태와 환자 정보를 확인해 주세요."
          );
        } finally {
          setIsLoading(false);
        }
      }

      void fetchPatient();
    }, [params.patientId]);

  useEffect(() => {
    setActiveTab(getInitialTab(searchParams.get("tab")));
  }, [searchParams]);

  useEffect(() => {
    setMemos(patient?.memos ?? []);
  }, [patient?.id]);

  useEffect(() => {
    if (!patient) {
      setSeniorTests([]);
      return;
    }

    const synchronizeSeniorTests = () => {
      const savedResults = getSeniorTestResults(patient.id);

      const synchronizedTests = patient.seniorTests.map((test) => {
        const savedResult = savedResults.find(
          (result) => result.testId === test.id
        );

        if (!savedResult) {
          return {
            ...test,
            score: null,
            status: "미완료" as const,
            completedAt: undefined,
            resultLabel: undefined,
          };
        }

        return {
          ...test,
          score: savedResult.score,
          status: "완료" as const,
          completedAt: savedResult.completedAt,
          resultLabel: savedResult.resultLabel,
        };
      });

      setSeniorTests(synchronizedTests);
    };

    synchronizeSeniorTests();

    const handleStorageChange = (event: StorageEvent) => {
      if (!event.key || event.key === SENIOR_CARE_STORAGE_KEY) {
        synchronizeSeniorTests();
      }
    };

    const handleSeniorCareUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{
        patientId?: string;
      }>;

      if (
        !customEvent.detail?.patientId ||
        customEvent.detail.patientId === patient.id
      ) {
        synchronizeSeniorTests();
      }
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener(
      SENIOR_CARE_UPDATED_EVENT,
      handleSeniorCareUpdated
    );

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(
        SENIOR_CARE_UPDATED_EVENT,
        handleSeniorCareUpdated
      );
    };
  }, [patient]);

  const handleCompleteCare =
    async () => {
      if (
        !patient ||
        !patient.currentAssignment
      ) {
        return;
      }

      const assignment =
        patient.currentAssignment;

      if (
        !isCompletionPending(
          assignment
        )
      ) {
        return;
      }

      if (
        completionRating < 1 ||
        completionRating > 5
      ) {
        setCompletionErrorMessage(
          "별점을 1점 이상 선택해 주세요."
        );
        return;
      }

      try {
        setIsCompletingCare(true);
        setCompletionErrorMessage("");

        const updatedAssignment =
          await completeCareAssignment(
            assignment.id,
            {
              rating:
                completionRating,
              comment:
                completionComment
                  .trim() ||
                null,
            }
          );

        setPatient((current) => {
          if (!current) {
            return current;
          }

          return {
            ...current,

            currentAssignment:
              null,

            caregiver:
              null,

            assignments:
              current.assignments.map(
                (item) =>
                  item.id ===
                  updatedAssignment.id
                    ? updatedAssignment
                    : item
              ),
          };
        });

        setIsCompletionModalOpen(
          false
        );

        setCompletionRating(0);
        setCompletionComment("");

        setCompletionSuccessMessage(
          "돌봄 완료가 확정되었습니다."
        );
      } catch (error) {
        console.error(error);

        setCompletionErrorMessage(
          getApiErrorMessage(
            error
          ) ??
            "돌봄 완료 처리에 실패했습니다."
        );
      } finally {
        setIsCompletingCare(false);
      }
    };

  const handleDeletePatient = async () => {
    if (!patient) {
      return;
    }

    const confirmed = window.confirm(
      `${patient.name} 환자 정보를 삭제하시겠습니까?\n\n케어 기록 또는 간병인 매칭이 진행된 환자는 삭제할 수 없습니다.`
    );

    if (!confirmed) {
      return;
    }

    setIsDeleting(true);

    try {
      await apiClient<void>(`/api/patients/${patient.id}`, {
        method: "DELETE",
      });

      alert("환자 정보가 삭제되었습니다.");
      router.push("/guardian/patients");
    } catch (error) {
      const apiErrorMessage = getApiErrorMessage(error);

      if (apiErrorMessage) {
        alert(apiErrorMessage);
        return;
      }

      console.error(error);
      alert("환자 정보 삭제에 실패했습니다. 백엔드 서버와 로그인 상태를 확인해 주세요.");
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <>
        <div className="mb-5">
          <Link
            href="/guardian/patients"
            className="text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
          >
            ← 환자 관리로
          </Link>
        </div>

        <section className="rounded-3xl border border-[#ead7c8] bg-white p-12 text-center shadow-sm">
          <p className="text-lg font-bold text-slate-700">
            환자 정보를 불러오는 중입니다.
          </p>
        </section>
      </>
    );
  }

  if (!patient) {
    return (
      <>
        <div className="mb-5">
          <Link
            href="/guardian/patients"
            className="text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
          >
            ← 환자 관리로
          </Link>
        </div>

        <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-12 text-center shadow-sm">
          <p className="text-lg font-bold text-slate-700">
            환자 정보를 찾을 수 없습니다.
          </p>

          <p className="mt-2 text-sm text-slate-500">
            {errorMessage || "현재 등록되지 않은 환자입니다."}
          </p>
        </section>
      </>
    );
  }

  const completedTests = seniorTests.filter(
    (test) => test.score !== null
  );

  const nextTest = seniorTests.find(
    (test) => test.score === null
  );

  const totalScore =
    completedTests.length === seniorTests.length &&
    seniorTests.length > 0
      ? Math.round(
          completedTests.reduce(
            (sum, test) => sum + Number(test.score),
            0
          ) / completedTests.length
        )
      : null;

  const mapLinks = getMapLinks(patient.address);

  return (
    <>
      <div className="mb-5">
        <Link
          href="/guardian/patients"
          className="text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
        >
          ← 환자 관리로
        </Link>
      </div>

      {completionSuccessMessage && (
        <section className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-semibold text-emerald-700">
          {completionSuccessMessage}
        </section>
      )}

      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-5">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-blue-50 text-2xl font-bold text-blue-500">
              {patient.name[0]}
            </div>

            <div>
              <h1 className="text-3xl font-bold text-slate-900">
                {patient.name}
              </h1>

              <p className="mt-2 text-sm text-slate-500">
                {patient.age} · {patient.gender} · {patient.condition}
              </p>

              <span className="mt-3 inline-flex rounded-md border border-blue-200 bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-600">
                {patient.diagnosis}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            
            <Link
              href={`/guardian/ai-schedule?patientId=${patient.id}`}
              className="whitespace-nowrap rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              ▣ AI 케어 스케줄 생성
            </Link>
            <Link
              href="/guardian/ai-schedule"
              className="whitespace-nowrap rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
            >
              ▣ 스케줄 관리
            </Link>
            <Link
              href={
                `/guardian/patients/${patient.id}/survey`
              }
              className="whitespace-nowrap rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
            >
              ▤ 설문 정보
            </Link>
            <Link
              href={`/guardian/patients/${patient.id}/edit`}
              className="whitespace-nowrap rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
            >
              ✎ 환자 정보 수정
            </Link>
            <button
              type="button"
              onClick={handleDeletePatient}
              disabled={isDeleting}
              className="whitespace-nowrap rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDeleting ? "삭제 중..." : "삭제"}
            </button>
          </div>
        </div>
      </header>

      <section className="mb-5 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="border-b border-[#ead7c8] px-5 py-4">
            <h2 className="font-bold text-slate-800">
              간병인 배정 현황
            </h2>
          </div>

          <div className="p-5">
            {patient.currentAssignment ? (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-500 text-xl font-bold text-white">
                    ♙
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-slate-800">
                        {patient.currentAssignment
                          .caregiver_name ??
                          "간병인 이름 없음"}
                      </p>

                      <span
                        className={
                          `rounded-md border px-2 py-1 text-xs font-semibold ` +
                          getAssignmentDisplayStatusBadgeClass(
                            patient.currentAssignment
                          )
                        }
                      >
                        {getAssignmentDisplayStatusLabel(
                          patient.currentAssignment
                        )}
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-slate-500">
                      {formatAssignmentHourlyRate(
                        patient
                          .currentAssignment
                          .hourly_rate
                      )}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      {formatAssignmentPeriod(
                        patient
                          .currentAssignment
                          .start_date,
                        patient
                          .currentAssignment
                          .end_date
                      )}
                    </p>

                    {patient.assignments.filter(
                      (assignment) =>
                        assignment.status ===
                        "REQUESTED"
                    ).length > 1 && (
                      <p className="mt-2 text-xs font-semibold text-yellow-700">
                        현재 수락 대기 요청이
                        {" "}
                        {
                          patient.assignments
                            .filter(
                              (assignment) =>
                                assignment
                                  .status ===
                                "REQUESTED"
                            ).length
                        }
                        건 있습니다.
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link
                    href={
                      `/guardian/caregivers?patientId=` +
                      patient.id
                    }
                    className="w-fit rounded-xl border border-[#ead7c8] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                  >
                    배정 요청 관리
                  </Link>

                  {isCompletionPending(
                    patient.currentAssignment
                  ) && (
                    <button
                      type="button"
                      onClick={() => {
                        setCompletionRating(0);
                        setCompletionComment("");
                        setCompletionErrorMessage("");
                        setIsCompletionModalOpen(
                          true
                        );
                      }}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
                    >
                      돌봄 완료
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-8 text-center">
                <p className="text-5xl text-slate-200">
                  ▱
                </p>

                <p className="mt-4 text-sm text-slate-500">
                  현재 진행 중인 간병인 배정이 없습니다.
                </p>

                {patient.assignments[0] && (
                  <p className="mt-2 text-xs text-slate-400">
                    최근 요청 상태:
                    {" "}
                    {getAssignmentStatusLabel(
                      patient.assignments[0]
                        .status
                    )}
                  </p>
                )}

                <Link
                  href={
                    `/guardian/caregivers?patientId=` +
                    patient.id
                  }
                  className="mt-4 inline-flex rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
                >
                  ♡ 간병인 찾기
                </Link>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="border-b border-[#ead7c8] px-5 py-4">
            <h2 className="font-bold text-slate-800">거주지 주소</h2>
          </div>

          <div className="p-5">
            <p className="text-sm text-slate-700">{patient.address}</p>

            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={mapLinks.naver}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-[#b85c3d] px-3 py-2 text-sm font-semibold text-white"
              >
                네이버 지도
              </a>

              <a
                href={mapLinks.kakao}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-[#ead7c8] bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:text-[#b85c3d]"
              >
                카카오맵
              </a>

              <a
                href={mapLinks.google}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-[#ead7c8] bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:text-[#b85c3d]"
              >
                Google 지도
              </a>
            </div>
          </div>
        </div>
      </section>

      {patient.assignments.length > 0 && (
        <section className="mb-5 rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-[#ead7c8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-bold text-slate-800">
              간병인 배정 이력
            </h2>

            <Link
              href={
                `/guardian/caregivers?patientId=` +
                patient.id
              }
              className="text-sm font-semibold text-[#b85c3d]"
            >
              전체 요청 현황 →
            </Link>
          </div>

          <div className="overflow-x-auto p-5">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-slate-50 text-center text-slate-600">
                <tr>
                  <th className="px-3 py-3 font-semibold">
                    간병인
                  </th>

                  <th className="px-3 py-3 font-semibold">
                    상태
                  </th>

                  <th className="px-3 py-3 font-semibold">
                    배정 기간
                  </th>

                  <th className="px-3 py-3 font-semibold">
                    요청 시급
                  </th>

                  <th className="px-3 py-3 font-semibold">
                    완료일
                  </th>

                  <th className="px-3 py-3 font-semibold">
                    메모
                  </th>

                  <th className="px-3 py-3 font-semibold">
                    상세
                  </th>

                  
                </tr>
              </thead>

              <tbody className="divide-y divide-[#f0e2d6]">
                {patient.assignments
                  .slice(0, 5)
                  .map(
                    (assignment) => (
                      <tr
                        key={
                          assignment.id
                        }
                        className="text-center"
                      >
                        <td className="px-3 py-4 font-semibold text-slate-800">
                          {assignment
                            .caregiver_name ??
                            "이름 없음"}
                        </td>

                        <td className="px-3 py-4">
                          <span
                            className={
                              `rounded-md border px-2 py-1 text-xs font-semibold ` +
                              getAssignmentDisplayStatusBadgeClass(
                                assignment
                              )
                            }
                          >
                            {getAssignmentDisplayStatusLabel(
                              assignment
                            )}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-3 py-4 text-slate-600">
                          {formatAssignmentPeriod(
                            assignment
                              .start_date,
                            assignment
                              .end_date
                          )}
                        </td>

                        

                        <td className="whitespace-nowrap px-3 py-4 text-slate-700">
                          {formatAssignmentHourlyRate(
                            assignment
                              .hourly_rate
                          )}
                        </td>

                        <td className="whitespace-nowrap px-3 py-4 text-slate-600">
                          {assignment.status ===
                            "COMPLETED" &&
                          assignment.completed_at
                            ? new Date(
                                assignment.completed_at
                              ).toLocaleDateString(
                                "ko-KR"
                              )
                            : "-"}
                        </td>
                        
                        <td className="max-w-xs truncate px-3 py-4 text-slate-600">
                          {assignment.memo ||
                            "-"}
                        </td>

                        <td className="px-3 py-4">
                        {assignment.status ===
                        "COMPLETED" ? (
                          <Link
                            href={
                              `/guardian/care-history/${assignment.id}`
                            }
                            className="rounded-lg border border-[#ddcdbd] bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                          >
                            상세보기
                          </Link>
                        ) : (
                          <span className="text-xs text-slate-300">
                            -
                          </span>
                        )}
                      </td>
                      </tr>
                    )
                  )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {patient.caregiver && (
        <section className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-bold text-slate-800">
              💡 케어 이어받기 - 빠른 파악
            </h2>

            <p className="text-sm text-slate-400">
              새로 배정된 간병인을 위한 요약
            </p>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <QuickSummaryCard
              label="주요 상태"
              value={patient.condition}
            />
            <QuickSummaryCard
              label="이동 방식"
              value={patient.mobility}
            />
            <QuickSummaryCard
              label="식이"
              value={patient.diet}
            />
          </div>
        </section>
      )}

      <nav className="mb-5 flex overflow-x-auto border-b border-[#d9cabb]">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold transition ${
                isActive
                  ? "border-[#1f3b2d] text-[#1f3b2d]"
                  : "border-transparent text-slate-600 hover:text-[#b85c3d]"
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          );
        })}
      </nav>

      {activeTab === "timeline" && <TimelineTab patient={patient} />}

      {activeTab === "ai-schedule" && (
        <AiScheduleTab key={patient.id} patient={patient} />
      )}

      {activeTab === "info" && <InfoTab patient={patient} />}

      {activeTab === "care-records" && (
        <CareRecordsTab patient={patient} />
      )}

      {activeTab === "memo" && (
        <MemoTab
          memos={memos}
          memoCategory={memoCategory}
          setMemoCategory={setMemoCategory}
          setMemos={setMemos}
        />
      )}

      {activeTab === "senior-care" && (
        <SeniorCareTab
          patient={patient}
          seniorTests={seniorTests}
          completedTests={completedTests.length}
          totalScore={totalScore}
          nextTest={nextTest}
        />
      )}

      <footer className="mt-20 border-t border-[#ead7c8] py-8 text-center text-sm text-slate-500">
        CareAdvisor © 2026 — 비의료 재가 돌봄 플랫폼
      </footer>

      {isCompletionModalOpen &&
        patient.currentAssignment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <section className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#b85c3d]">
                    돌봄 완료
                  </p>

                  <h2 className="mt-1 text-xl font-bold text-slate-900">
                    간병인 리뷰 작성
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {
                      patient
                        .currentAssignment
                        .caregiver_name ??
                      "담당 간병인"
                    }
                    님의 돌봄을 평가해 주세요.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={
                    isCompletingCare
                  }
                  onClick={() =>
                    setIsCompletionModalOpen(
                      false
                    )
                  }
                  className="text-xl text-slate-400 hover:text-slate-700"
                >
                  ×
                </button>
              </div>

              <div className="mt-6">
                <p className="text-sm font-semibold text-slate-700">
                  별점
                  <span className="ml-1 text-red-500">
                    *
                  </span>
                </p>

                <div className="mt-3 flex gap-2">
                  {[1, 2, 3, 4, 5].map(
                    (rating) => (
                      <button
                        key={rating}
                        type="button"
                        disabled={
                          isCompletingCare
                        }
                        onClick={() =>
                          setCompletionRating(
                            rating
                          )
                        }
                        className={
                          "text-3xl transition " +
                          (
                            rating <=
                            completionRating
                              ? "text-amber-400"
                              : "text-slate-200 hover:text-amber-300"
                          )
                        }
                        aria-label={`${rating}점`}
                      >
                        ★
                      </button>
                    )
                  )}
                </div>

                {completionRating > 0 && (
                  <p className="mt-2 text-sm font-semibold text-amber-600">
                    {completionRating}점
                  </p>
                )}
              </div>

              <div className="mt-6">
                <label
                  htmlFor="caregiver-review"
                  className="text-sm font-semibold text-slate-700"
                >
                  후기
                  <span className="ml-2 font-normal text-slate-400">
                    선택
                  </span>
                </label>

                <textarea
                  id="caregiver-review"
                  value={
                    completionComment
                  }
                  maxLength={1000}
                  disabled={
                    isCompletingCare
                  }
                  onChange={(event) =>
                    setCompletionComment(
                      event.target.value
                    )
                  }
                  placeholder="간병인의 돌봄에 대한 후기를 작성해 주세요."
                  className="mt-3 min-h-32 w-full resize-none rounded-2xl border border-[#ead7c8] p-4 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d]"
                />

                <p className="mt-2 text-right text-xs text-slate-400">
                  {
                    completionComment.length
                  }
                  /1000
                </p>
              </div>

              {completionErrorMessage && (
                <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
                  {
                    completionErrorMessage
                  }
                </p>
              )}

              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={
                    isCompletingCare ||
                    completionRating === 0
                  }
                  onClick={() => {
                    void handleCompleteCare();
                  }}
                  className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {isCompletingCare
                    ? "처리 중..."
                    : "돌봄 완료 확정"}
                </button>
                <button
                  type="button"
                  disabled={
                    isCompletingCare
                  }
                  onClick={() =>
                    setIsCompletionModalOpen(
                      false
                    )
                  }
                  className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-600"
                >
                  취소
                </button>
              </div>
            </section>
          </div>
        )}

    </>
  );
}

function TimelineTab({ patient }: { patient: Patient }) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-[#ead7c8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-bold text-slate-800">
          케어 히스토리 타임라인
        </h2>

        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-purple-600">
            AI {patient.aiSchedules.length}
          </span>

          <span className="rounded-md border border-green-200 bg-green-50 px-2 py-1 text-green-600">
            기록 {patient.careRecords.length}
          </span>

          <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-blue-600">
            메모 {patient.memos.length}
          </span>
        </div>
      </div>

      <div className="p-5">
        {patient.timeline.length === 0 ? (
          <EmptyState message="아직 기록된 케어 이력이 없습니다. AI 스케줄을 생성하고 케어를 시작하면 타임라인에 기록됩니다." />
        ) : (
          <div className="mx-auto max-w-4xl space-y-3">
            {patient.timeline.map((item) => (
              <article
                key={item.id}
                className={`rounded-2xl border-l-4 px-4 py-3 ${
                  item.type === "ai"
                    ? "border-l-purple-500 bg-purple-50"
                    : item.type === "care-record"
                      ? "border-l-green-500 bg-green-50"
                      : "border-l-blue-500 bg-blue-50"
                }`}
              >
                <p className="text-xs text-slate-500">
                  {item.date} · {item.time}
                </p>

                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-slate-800">
                    {item.title}
                  </h3>

                  {item.status && (
                    <span className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-xs text-orange-600">
                      {item.status}
                    </span>
                  )}
                </div>

                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {item.content}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function AiScheduleTab({ patient }: { patient: Patient }) {
  const [selectedVersion, setSelectedVersion] =
    useState(patient.aiSchedules[0]?.version ?? "");
  const [selectedView, setSelectedView] =
    useState<AiScheduleView>("vip");

  const selectedSchedule =
    patient.aiSchedules.find(
      (schedule) => schedule.version === selectedVersion
    ) ?? patient.aiSchedules[0];

  if (!selectedSchedule) {
    return (
      <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-800">
            AI 케어 스케줄
          </h2>

          <Link
            href={`/guardian/ai-schedule?patientId=${patient.id}`}
            className="rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white"
          >
            AI 케어 스케줄 생성
          </Link>
        </div>

        <EmptyState message="아직 생성된 AI 케어 스케줄이 없습니다." />
      </section>
    );
  }

  return (
    <section className="grid gap-5 xl:grid-cols-[280px_1fr]">
      <aside className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-800">
            생성 히스토리
          </h2>
        </div>

        <div className="space-y-2 p-3">
          {patient.aiSchedules.map((schedule) => {
            const isSelected =
              selectedSchedule.version === schedule.version;

            return (
              <button
                key={schedule.version}
                type="button"
                onClick={() =>
                  setSelectedVersion(schedule.version)
                }
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  isSelected
                    ? "border-blue-200 bg-blue-50"
                    : "border-transparent bg-white hover:bg-[#fffaf6]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800">
                      {schedule.version}
                    </p>
                    <ScheduleTypeBadges typeIds={schedule.scheduleTypeIds} className="mt-2" />
                  </div>

                  <span
                    className={`shrink-0 whitespace-nowrap rounded-md border px-2 py-1 text-xs font-semibold ${
                      schedule.status === "완료"
                        ? "border-green-200 bg-green-50 text-green-600"
                        : "border-orange-200 bg-orange-50 text-orange-600"
                    }`}
                  >
                    {schedule.status}
                  </span>
                </div>

                <p className="mt-2 text-xs text-slate-400">
                  {schedule.createdAt}
                </p>
              </button>
            );
          })}
        </div>
      </aside>

      <div className="space-y-5">
        <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-slate-400">
                선택한 버전
              </p>

              <div className="mt-1 flex items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900">
                  {selectedSchedule.version}
                </h2>

                <span className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-600">
                  {selectedSchedule.status}
                </span>
              </div>
              <ScheduleTypeBadges
                typeIds={selectedSchedule.scheduleTypeIds}
                className="mt-3"
              />
            </div>

            <Link
              href={`/guardian/ai-schedule?patientId=${patient.id}`}
              className="w-fit rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white"
            >
              새 버전 생성
            </Link>
          </div>
        </section>

        <nav className="flex overflow-x-auto border-b border-[#ddcdbd]">
          <ScheduleViewButton
            active={selectedView === "vip"}
            onClick={() => setSelectedView("vip")}
          >
            VIP 돌봄 계획서
          </ScheduleViewButton>

          <ScheduleViewButton
            active={selectedView === "weekly"}
            onClick={() => setSelectedView("weekly")}
          >
            주간 상세 스케줄
          </ScheduleViewButton>

          <ScheduleViewButton
            active={selectedView === "today"}
            onClick={() => setSelectedView("today")}
          >
            오늘 계획
          </ScheduleViewButton>
        </nav>

        {selectedView === "vip" && (
          <VipScheduleView schedule={selectedSchedule} />
        )}

        {selectedView === "weekly" && (
          <WeeklyScheduleView schedule={selectedSchedule} />
        )}

        {selectedView === "today" && (
          <TodayScheduleView schedule={selectedSchedule} />
        )}
      </div>
    </section>
  );
}

function VipScheduleView({ schedule }: { schedule: AiSchedule }) {
  return (
    <div className="space-y-5">
      <ScheduleSection title="AI 권고 요약">
        <p className="text-sm leading-7 text-slate-600">
          {schedule.summary}
        </p>
      </ScheduleSection>

      <ScheduleSection title="주요 목표">
        <ListItems items={schedule.goals} />
      </ScheduleSection>

      <ScheduleSection title="권장 돌봄 일정">
        <ListItems items={schedule.recommendedSchedule} />
      </ScheduleSection>

      <ScheduleSection title="주의 사항">
        <ListItems items={schedule.cautions} />
      </ScheduleSection>
    </div>
  );
}

function ScheduleTypeBadges({
  typeIds,
  className = "",
}: {
  typeIds: string[];
  className?: string;
}) {
  const labels = (typeIds.length > 0 ? typeIds : ["comprehensive"]).map(
    (typeId) => CARE_SCHEDULE_TYPE_LABELS[typeId] ?? typeId,
  );

  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      {labels.map((label) => (
        <span
          key={label}
          className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700"
        >
          {label}
        </span>
      ))}
    </div>
  );
}

function WeeklyScheduleView({
  schedule,
}: {
  schedule: AiSchedule;
}) {
  const [expandedDays, setExpandedDays] = useState<Set<number>>(
    () => new Set(schedule.weeklySchedule.map((_, index) => index)),
  );

  function toggleDay(index: number) {
    setExpandedDays((current) => {
      const next = new Set(current);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }

  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <div className="mb-4">
        <h2 className="font-bold text-slate-800">
          주간 상세 스케줄
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          요일을 선택해 오전·오후·저녁 일정을 확인할 수 있습니다.
        </p>
      </div>

      <div className="space-y-3">
        {schedule.weeklySchedule.map((item, index) => {
          const isExpanded = expandedDays.has(index);
          const contentId = `patient-weekly-schedule-${schedule.version}-${index}`;

          return (
            <article
              key={`${item.day}-${index}`}
              className="overflow-hidden rounded-2xl border border-[#ead7c8]"
            >
              <button
                type="button"
                aria-expanded={isExpanded}
                aria-controls={contentId}
                onClick={() => toggleDay(index)}
                className={`flex w-full items-center justify-between gap-4 bg-[#fffaf6] px-4 py-3 text-left transition hover:bg-[#fff4eb] ${
                  isExpanded ? "border-b border-[#ead7c8]" : ""
                }`}
              >
                <span className="font-bold text-slate-800">{item.day}</span>
                <span className="flex items-center gap-3 text-xs font-semibold text-slate-500">
                  상세 일정
                  <span className="inline-flex size-7 items-center justify-center rounded-full border border-[#dfc7b5] bg-white text-base text-[#1f3b2d]">
                    {isExpanded ? "−" : "+"}
                  </span>
                </span>
              </button>

              {isExpanded && (
                <div id={contentId} className="grid gap-3 p-4 md:grid-cols-3">
                  <SchedulePeriod label="오전" value={item.morning} />
                  <SchedulePeriod label="오후" value={item.afternoon} />
                  <SchedulePeriod label="저녁" value={item.evening} />
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function SchedulePeriod({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-4 py-3">
      <p className="text-xs font-bold text-[#b85c3d]">{label}</p>
      <p className="mt-2 text-sm leading-6 text-slate-600">{value}</p>
    </div>
  );
}

function TodayScheduleView({
  schedule,
}: {
  schedule: AiSchedule;
}) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <h2 className="font-bold text-slate-800">오늘 계획</h2>

      <div className="mt-5 space-y-3">
        {schedule.todayPlan.map((item) => (
          <article
            key={`${item.time}-${item.title}`}
            className="grid gap-3 rounded-2xl border border-[#ead7c8] p-4 sm:grid-cols-[80px_1fr]"
          >
            <p className="font-bold text-blue-600">
              {item.time}
            </p>

            <div>
              <h3 className="font-bold text-slate-800">
                {item.title}
              </h3>

              <p className="mt-1 text-sm leading-6 text-slate-500">
                {item.detail}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function InfoTab({ patient }: { patient: Patient }) {
  return (
    <section className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
      <div className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-800">기본 정보</h2>
        </div>

        <div className="space-y-4 p-5 text-sm text-slate-700">
          <InfoRow
            label="성별 / 나이"
            value={`${patient.gender} · ${patient.age}`}
          />
          <InfoRow label="인지 상태" value={patient.condition} />
          <InfoRow label="이동 형태" value={patient.mobility} />
          <InfoRow label="식이" value={patient.diet} />
          <InfoRow label="보호자 관계" value={patient.relation} />
          <InfoRow label="주소" value={patient.address} />

          <div>
            <p className="text-slate-400">진단</p>

            <span className="mt-2 inline-flex rounded-md border border-blue-200 bg-blue-50 px-3 py-1 text-blue-600">
              {patient.diagnosis}
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-5">
        <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-[#ead7c8] px-5 py-4">
            <h2 className="font-bold text-slate-800">
              복약·의료 정보
            </h2>

            <Link
              href={
                `/guardian/patients/${patient.id}/survey`
              }
              className="rounded-xl border border-[#ead7c8] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              설문 정보 보기
            </Link>
          </div>

          <div className="p-5">
            {patient.medications.length ===
            0 ? (
              <EmptyState message="등록된 복약 정보가 없습니다." />
            ) : (
              <div className="space-y-4">
                {patient.medications.map(
                  (medication) => (
                    <MedicationInfoCard
                      key={
                        medication.id
                      }
                      medication={
                        medication
                      }
                    />
                  )
                )}
              </div>
            )}
          </div>
        </section>

        <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="border-b border-[#ead7c8] px-5 py-4">
            <h2 className="font-bold text-slate-800">
              비상 연락처
            </h2>
          </div>

          <div className="space-y-3 p-5 text-sm">
            {patient.emergencyContacts.map((contact) => (
              <div
                key={`${contact.name}-${contact.type}`}
                className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="text-slate-700">
                  {contact.name} ({contact.type})
                </span>

                <a
                  href={`tel:${contact.phone}`}
                  className="font-semibold text-[#1f3b2d]"
                >
                  ☎ {contact.phone}
                </a>
              </div>
            ))}
          </div>
        </section>
      </div>
    </section>
  );
}

function MedicationInfoCard({
  medication,
}: {
  medication: Medication;
}) {
  const hasMedicationDetails =
    [
      medication.name,
      medication.dose,
      medication.afterMeal,
      medication.note,
    ].some(Boolean) ||
    medication.timing.length > 0;

  const hasSpecialTreatment =
    medication.specialTreatments
      .length > 0 ||
    Boolean(
      medication.insulinNote
    );

  const hasMedicalHistory =
    [
      medication.recentAdmission,
      medication.recentSurgery,
      medication.regularCareCycle,
      medication.nextAppointment,
    ].some(Boolean);

  return (
    <article className="space-y-4">
      {hasMedicationDetails && (
        <section className="rounded-2xl bg-slate-50 p-4">
          <h3 className="font-bold text-slate-800">
            복용 약물
          </h3>

          <div className="mt-4 space-y-3 text-sm">
            {medication.name && (
              <InfoRow
                label="약 이름"
                value={
                  medication.name
                }
              />
            )}

            {medication.dose && (
              <InfoRow
                label="1회 복용량"
                value={
                  medication.dose
                }
              />
            )}

            {medication.afterMeal && (
              <InfoRow
                label="복용 기준"
                value={
                  medication.afterMeal
                }
              />
            )}

            {medication.timing
              .length > 0 && (
              <div className="grid gap-2 sm:grid-cols-[120px_1fr]">
                <span className="text-slate-400">
                  복용 시간
                </span>

                <div className="flex flex-wrap gap-2">
                  {medication.timing.map(
                    (time) => (
                      <span
                        key={time}
                        className="rounded-full border border-yellow-300 bg-yellow-50 px-3 py-1 text-sm font-semibold text-yellow-700"
                      >
                        {time}
                      </span>
                    )
                  )}
                </div>
              </div>
            )}

            {medication.note && (
              <InfoRow
                label="주의사항"
                value={
                  medication.note
                }
              />
            )}
          </div>
        </section>
      )}

      {hasSpecialTreatment && (
        <section className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
          <h3 className="font-bold text-slate-800">
            특수 투약·처치
          </h3>

          <div className="mt-4 space-y-3 text-sm">
            {medication
              .specialTreatments
              .length > 0 && (
              <div className="grid gap-2 sm:grid-cols-[120px_1fr]">
                <span className="text-slate-400">
                  처치 항목
                </span>

                <div className="flex flex-wrap gap-2">
                  {medication
                    .specialTreatments
                    .map(
                      (
                        treatment
                      ) => (
                        <span
                          key={
                            treatment
                          }
                          className="rounded-full border border-blue-200 bg-white px-3 py-1 text-sm font-semibold text-blue-700"
                        >
                          {
                            treatment
                          }
                        </span>
                      )
                    )}
                </div>
              </div>
            )}

            {medication.insulinNote && (
              <InfoRow
                label="인슐린"
                value={
                  medication.insulinNote
                }
              />
            )}
          </div>
        </section>
      )}

      {hasMedicalHistory && (
        <section className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
          <h3 className="font-bold text-slate-800">
            정기 의료 일정·이력
          </h3>

          <div className="mt-4 space-y-3 text-sm">
            {medication
              .regularCareCycle && (
              <InfoRow
                label="진료 주기"
                value={
                  medication
                    .regularCareCycle
                }
              />
            )}

            {medication
              .nextAppointment && (
              <InfoRow
                label="다음 진료일"
                value={
                  medication
                    .nextAppointment
                }
              />
            )}

            {medication
              .recentAdmission && (
              <InfoRow
                label="최근 입원"
                value={
                  medication
                    .recentAdmission
                }
              />
            )}

            {medication
              .recentSurgery && (
              <InfoRow
                label="최근 수술"
                value={
                  medication
                    .recentSurgery
                }
              />
            )}
          </div>
        </section>
      )}
    </article>
  );
}

function CareRecordsTab({ patient }: { patient: Patient }) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
        <h2 className="font-bold text-slate-800">
          간병인 기록
        </h2>

        <span className="text-sm text-slate-500">최근 20회</span>
      </div>

      <div className="p-5">
        {patient.careRecords.length === 0 ? (
          <EmptyState message="아직 기록이 없습니다." />
        ) : (
          <div className="space-y-4">
            {patient.careRecords.map((record) => (
              <article
                key={record.id}
                className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4"
              >
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <p className="font-bold text-slate-800">
                    {record.caregiverName}
                  </p>

                  <p className="text-sm text-slate-500">
                    {record.date} · {record.time}
                  </p>
                </div>

                <p className="mt-3 text-sm text-slate-700">
                  관찰 사항: {record.observation}
                </p>

                <p className="mt-2 text-sm text-slate-500">
                  다음 방문 메모: {record.nextMemo}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function MemoTab({
  memos,
  memoCategory,
  setMemoCategory,
  setMemos,
}: {
  memos: SharedMemo[];
  memoCategory: MemoCategory;
  setMemoCategory: (category: MemoCategory) => void;
  setMemos: Dispatch<SetStateAction<SharedMemo[]>>;
}) {
  const [memoContent, setMemoContent] = useState("");

  const handleAddMemo = () => {
    const trimmedContent = memoContent.trim();

    if (!trimmedContent) {
      return;
    }

    const now = new Date();

    const newMemo: SharedMemo = {
      id: `memo-${now.getTime()}`,
      author: "홍수진",
      role: "보호자",
      category: memoCategory,
      content: trimmedContent,
      createdAt: new Intl.DateTimeFormat("ko-KR", {
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(now),
    };

    setMemos((previousMemos) => [
      newMemo,
      ...previousMemos,
    ]);

    setMemoContent("");
  };

  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-bold text-slate-800">
          공유 메모
        </h2>

        <p className="text-sm text-slate-400">
          보호자 ↔ 간병인 실시간 공유
        </p>
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        {memoCategories.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setMemoCategory(category)}
            className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
              memoCategory === category
                ? "border-[#b85c3d] bg-[#fff1e8] text-[#b85c3d]"
                : "border-[#ead7c8] bg-white text-slate-600"
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      <textarea
        value={memoContent}
        onChange={(event) =>
          setMemoContent(event.target.value)
        }
        placeholder="간병인에게 전달할 내용을 남겨주세요. 예: 오늘은 컨디션이 안 좋아요."
        className="h-28 w-full resize-none rounded-xl border border-[#ead7c8] bg-white p-4 text-sm outline-none focus:border-[#b85c3d]"
      />

      <div className="mt-3 flex justify-end">
        <button
          type="button"
          disabled={!memoContent.trim()}
          onClick={handleAddMemo}
          className={`rounded-xl px-5 py-3 text-sm font-semibold transition ${
            memoContent.trim()
              ? "bg-[#b85c3d] text-white hover:bg-[#a64f34]"
              : "cursor-not-allowed bg-slate-200 text-slate-400"
          }`}
        >
          공유하기
        </button>
      </div>

      <div className="mt-6 space-y-4">
        {memos.length === 0 ? (
          <EmptyState message="아직 공유된 메모가 없습니다." />
        ) : (
          memos.map((memo) => (
            <article
              key={memo.id}
              className="rounded-2xl bg-slate-50 p-4"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="font-bold text-slate-800">
                  {memo.author}

                  <span className="ml-2 rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-xs text-purple-600">
                    {memo.role}
                  </span>

                  <span className="ml-2 rounded-md border border-green-200 bg-green-50 px-2 py-1 text-xs text-green-600">
                    {memo.category}
                  </span>
                </p>

                <p className="text-sm text-slate-400">
                  {memo.createdAt}
                </p>
              </div>

              <p className="mt-2 text-sm leading-6 text-slate-700">
                {memo.content}
              </p>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

function SeniorCareTab({
  patient,
  seniorTests,
  completedTests,
  totalScore,
  nextTest,
}: {
  patient: Patient;
  seniorTests: SeniorTest[];
  completedTests: number;
  totalScore: number | null;
  nextTest: SeniorTest | undefined;
}) {
  return (
    <section className="space-y-5">
      <div className="rounded-3xl bg-[#738178] p-6 text-white">
        <p className="font-bold">참고용 데이터입니다.</p>

        <p className="mt-3 text-sm leading-6 text-white/85">
          시니어케어 검사 결과는 의료 진단이 아닙니다.
          모든 검사가 완료되어야 종합 점수가 확정됩니다.
        </p>
      </div>

      <section className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="grid gap-6 lg:grid-cols-[180px_1fr] lg:items-center">
          <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-full border-[10px] border-slate-100 text-center">
            <div>
              <p className="text-4xl font-bold text-yellow-500">
                {completedTests}
                <span className="text-lg text-slate-500">
                  /6
                </span>
              </p>

              <p className="mt-1 text-sm text-slate-500">
                검사 완료
              </p>
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-bold text-[#b85c3d]">
              {totalScore === null
                ? "종합 점수 미확정"
                : `종합 점수 ${totalScore}점`}
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              {totalScore === null
                ? `6개 검사를 모두 완료하면 종합 점수가 확정됩니다. 남은 ${
                    seniorTests.length - completedTests
                  }개 검사를 진행해 주세요.`
                : "모든 검사가 완료되었습니다. 검사 결과는 참고용으로 활용해 주세요."}
            </p>

            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all"
                style={{
                  width: `${
                    (completedTests /
                      Math.max(seniorTests.length, 1)) *
                    100
                  }%`,
                }}
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {seniorTests.map((test) => (
                <span
                  key={test.id}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                    test.status === "완료"
                      ? "border-green-200 bg-green-50 text-green-600"
                      : "border-slate-200 bg-slate-50 text-slate-500"
                  }`}
                >
                  {test.name}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#ead7c8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold text-slate-800">
              6개 검사 진행 현황
            </h2>

            <p className="mt-1 text-sm text-slate-400">
              건강 테스트 페이지에서 완료한 결과가 자동으로
              반영됩니다.
            </p>
          </div>

          {nextTest ? (
            <Link
              href={`/guardian/health-test?patientId=${patient.id}&test=${nextTest.id}`}
              className="w-fit whitespace-nowrap rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white"
            >
              다음 검사: {nextTest.name}
            </Link>
          ) : (
            <Link
              href={`/guardian/health-test?patientId=${patient.id}`}
              className="w-fit whitespace-nowrap rounded-xl border border-green-200 bg-green-50 px-4 py-2 text-sm font-semibold text-green-600"
            >
              검사 기록 보기
            </Link>
          )}
        </div>

        <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
          {seniorTests.map((test) => {
            const definition =
              getSeniorTestDefinition(test.id);

            return (
              <article
                key={test.id}
                className="rounded-2xl border border-[#ead7c8] bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl">
                        {definition?.icon ?? "●"}
                      </span>

                      <h3 className="font-bold text-slate-800">
                        {test.name}
                      </h3>
                    </div>

                    <p className="mt-2 text-xs text-slate-400">
                      {definition?.domain ?? "인지 기능"}
                    </p>
                  </div>

                  <span
                    className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                      test.status === "완료"
                        ? "border-green-200 bg-green-50 text-green-600"
                        : "border-slate-200 bg-slate-50 text-slate-500"
                    }`}
                  >
                    {test.status}
                  </span>
                </div>

                <div className="mt-4 rounded-xl bg-slate-50 px-3 py-3">
                  {test.score === null ? (
                    <p className="text-sm text-slate-500">
                      아직 수행하지 않음
                    </p>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-400">
                          최근 점수
                        </p>

                        <p className="mt-1 text-xl font-bold text-blue-600">
                          {test.score}점
                        </p>
                      </div>

                      {test.resultLabel && (
                        <ResultBadge
                          score={test.score}
                          label={test.resultLabel}
                        />
                      )}
                    </div>
                  )}
                </div>

                {test.completedAt && (
                  <p className="mt-3 text-xs text-slate-400">
                    완료일 {formatDateTime(test.completedAt)}
                  </p>
                )}

                <Link
                  href={`/guardian/health-test?patientId=${patient.id}&test=${test.id}`}
                  className={`mt-4 inline-flex rounded-lg px-4 py-2 text-sm font-semibold ${
                    test.status === "완료"
                      ? "border border-[#ddcdbd] bg-white text-slate-600"
                      : "bg-[#b85c3d] text-white"
                  }`}
                >
                  {test.status === "완료"
                    ? "다시 검사"
                    : "시작"}
                </Link>
              </article>
            );
          })}
        </div>
      </section>
    </section>
  );
}

function ScheduleViewButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold transition ${
        active
          ? "border-[#1f3b2d] text-[#1f3b2d]"
          : "border-transparent text-slate-600 hover:text-[#b85c3d]"
      }`}
    >
      {children}
    </button>
  );
}

function ScheduleSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="border-b border-[#ead7c8] px-5 py-4">
        <h2 className="font-bold text-slate-800">{title}</h2>
      </div>

      <div className="p-5">{children}</div>
    </section>
  );
}

function ListItems({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3 text-sm leading-6 text-slate-600">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#b85c3d]" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function QuickSummaryCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-[#fffaf6] p-4">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-2 font-bold text-slate-800">{value}</p>
    </div>
  );
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="grid gap-1 sm:grid-cols-[120px_1fr]">
      <span className="text-slate-400">{label}</span>
      <span className="font-medium text-slate-700">{value}</span>
    </div>
  );
}

function ResultBadge({
  score,
  label,
}: {
  score: number;
  label: string;
}) {
  const className =
    score >= 80
      ? "border-green-200 bg-green-50 text-green-600"
      : score >= 60
        ? "border-amber-200 bg-amber-50 text-amber-600"
        : "border-red-200 bg-red-50 text-red-600";

  return (
    <span
      className={`inline-flex rounded-md border px-2 py-1 text-xs font-semibold ${className}`}
    >
      {label}
    </span>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="py-12 text-center">
      <p className="text-5xl text-slate-200">▱</p>
      <p className="mt-4 text-sm text-slate-500">{message}</p>
    </div>
  );
}

function createEmptySeniorTests(): SeniorTest[] {
  return SENIOR_TEST_DEFINITIONS.map((test) => ({
    id: test.id,
    name: test.name,
    score: null,
    status: "미완료",
  }));
}

function getInitialTab(tab: string | null): PatientTab {
  if (tab === "memo") return "memo";
  if (tab === "care-records") return "care-records";
  if (tab === "ai-schedule") return "ai-schedule";
  if (tab === "info") return "info";
  if (tab === "senior-care") return "senior-care";
  return "timeline";
}

function getMapLinks(address: string) {
  const encodedAddress = encodeURIComponent(address);

  return {
    naver: `https://map.naver.com/p/search/${encodedAddress}`,
    kakao: `https://map.kakao.com/link/search/${encodedAddress}`,
    google: `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`,
  };
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
