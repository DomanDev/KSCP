"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  AppIcon,
  type AppIconName,
} from "@/components/icons/AppIcon";
import { apiClient } from "@/lib/apiClient";
import {
  loadAssignedPatientsWithSchedules,
  type AssignedPatientWithSchedule,
} from "../_lib/caregiverApi";

type RecordTab =
  | "checklist"
  | "observation"
  | "meal"
  | "bowel-sleep"
  | "handover";

type Quality = "좋음" | "보통" | "나쁨";
type MealPercent = "0%" | "25%" | "50%" | "75%" | "100%";

type CareCategory = {
  id: string;
  title: string;
  code: string;
  icon: AppIconName;
  tone: string;
  description: string;
};

type CareRecordChecklist = Record<
  string,
  {
    checked: boolean;
    note: string;
  }
>;

type CareRecordObservation = {
  energy: Quality;
  appetite: Quality;
  mood: Quality;
  communication: Quality;
  bodyTemperature: string;
};

type CareRecordMeals = Record<
  string,
  {
    intake: MealPercent;
    water: string;
    memo: string;
  }
>;

type CareRecordBowelSleep = {
  bowelCount: string;
  bowelType: string;
  bowelIssue: boolean;
  sleepHours: string;
  nightWake: string;
  sleepQuality: Quality;
};

type CareRecordHandover = {
  observationMemo: string;
  nextCareMemo: string;
};

type CareRecordFormState = {
  checklist: CareRecordChecklist;
  observation: CareRecordObservation;
  meals: CareRecordMeals;
  bowelSleep: CareRecordBowelSleep;
  handover: CareRecordHandover;
};

type CareRecordUpsertPayload = {
  assignment_id: string;
  care_date: string;
  checklist: CareRecordChecklist;
  observation: CareRecordObservation;
  meals: CareRecordMeals;
  bowel_sleep: CareRecordBowelSleep;
  handover: CareRecordHandover;
};

type CareRecordResponse = CareRecordUpsertPayload & {
  id: string;
  patient_id: string;
  caregiver_id: string;
  created_at: string;
  updated_at: string;
};

const tabs: { id: RecordTab; label: string; icon: AppIconName }[] = [
  { id: "checklist", label: "돌봄 체크리스트", icon: "checklist" },
  { id: "observation", label: "전반적 관찰", icon: "audit" },
  { id: "meal", label: "식사/영양 기록", icon: "carePlan" },
  { id: "bowel-sleep", label: "배변/수면 기록", icon: "schedule" },
  { id: "handover", label: "관찰 및 인수인계", icon: "messages" },
];

const careCategories: CareCategory[] = [
  {
    id: "physical-care",
    title: "신체 돌봄",
    code: "PC",
    icon: "caregivers",
    tone: "border-pink-200 bg-pink-50 text-pink-600",
    description: "세면 · 목욕 · 구강위생 · 착탈의 · 배변 보조 · 체위 변경 · 피부 보습",
  },
  {
    id: "mobility-support",
    title: "이동 지원",
    code: "MS",
    icon: "assignments",
    tone: "border-orange-200 bg-orange-50 text-orange-600",
    description: "침대↔휠체어 이동 · 보행 보조 · 외출 동행 · 낙상 예방",
  },
  {
    id: "meal-nutrition",
    title: "식사 · 영양",
    code: "NC",
    icon: "carePlan",
    tone: "border-amber-200 bg-amber-50 text-amber-600",
    description: "식단 준비 · 식사 보조 · 수분 섭취 관리 · 연하곤란식 대응 · 식사량 기록",
  },
  {
    id: "daily-living",
    title: "생활 가사",
    code: "DL",
    icon: "home",
    tone: "border-yellow-200 bg-yellow-50 text-yellow-700",
    description: "청소 · 세탁 · 장보기 · 우편 관리 · 병원 동행",
  },
  {
    id: "exercise-assist",
    title: "운동 보조",
    code: "EA",
    icon: "workHours",
    tone: "border-lime-200 bg-lime-50 text-lime-700",
    description: "스트레칭 · 관절 운동 · 산책 · 호흡 운동 보조",
  },
  {
    id: "emotional-care",
    title: "정서 돌봄",
    code: "EC",
    icon: "messages",
    tone: "border-emerald-200 bg-emerald-50 text-emerald-700",
    description: "말벗 · 취미 활동 · 사회 활동 지원 · 종교 활동 동행",
  },
  {
    id: "cognitive-activity",
    title: "인지 활동",
    code: "CA",
    icon: "audit",
    tone: "border-cyan-200 bg-cyan-50 text-cyan-700",
    description: "퍼즐 · 독서 · 회상 대화 · 달력 확인 · 일기 쓰기 보조",
  },
  {
    id: "safety-management",
    title: "안전 관리",
    code: "SM",
    icon: "notifications",
    tone: "border-blue-200 bg-blue-50 text-blue-700",
    description: "안전 점검 · 환기 · 온습도 관리 · 침구 교환 · 비상 연락 체계",
  },
  {
    id: "medication-reminder",
    title: "복약 알림",
    code: "MR",
    icon: "records",
    tone: "border-indigo-200 bg-indigo-50 text-indigo-700",
    description: "복약 시간 알림 · 약 챙겨드리기 · 복약 확인 · 의료 행위 아닌 보조만",
  },
  {
    id: "sleep-care",
    title: "수면 돌봄",
    code: "SC",
    icon: "schedule",
    tone: "border-purple-200 bg-purple-50 text-purple-700",
    description: "취침 준비 · 야간 체위 변경 · 수면 패턴 관찰 · 수면 환경 조성",
  },
];

const mealSections = ["아침 식사", "점심 식사", "저녁 식사"] as const;
const qualityOptions: Quality[] = ["좋음", "보통", "나쁨"];
const mealPercentOptions: MealPercent[] = ["0%", "25%", "50%", "75%", "100%"];

function createEmptyChecklist(): CareRecordChecklist {
  return careCategories.reduce<CareRecordChecklist>((result, category) => {
    result[category.id] = { checked: false, note: "" };
    return result;
  }, {});
}

function createEmptyObservation(): CareRecordObservation {
  return {
    energy: "보통",
    appetite: "보통",
    mood: "보통",
    communication: "보통",
    bodyTemperature: "",
  };
}

function createEmptyMeals(): CareRecordMeals {
  return mealSections.reduce<CareRecordMeals>((result, section) => {
    result[section] = { intake: "0%", water: "", memo: "" };
    return result;
  }, {});
}

function createEmptyBowelSleep(): CareRecordBowelSleep {
  return {
    bowelCount: "",
    bowelType: "",
    bowelIssue: false,
    sleepHours: "",
    nightWake: "",
    sleepQuality: "보통",
  };
}

function createEmptyHandover(): CareRecordHandover {
  return {
    observationMemo: "",
    nextCareMemo: "",
  };
}

function CaregiverCareRecordsFallback() {
  return (
    <>
      <header className="mb-5">
        <h1 className="text-2xl font-bold text-slate-900">비의료 돌봄 기록 작성</h1>
        <p className="mt-2 text-sm text-slate-500">돌봄 기록 화면을 불러오는 중입니다.</p>
      </header>

      <section className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="h-6 w-48 animate-pulse rounded-lg bg-slate-200" />
        <div className="mt-5 space-y-3">
          <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
        </div>
      </section>
    </>
  );
}

export default function CaregiverCareRecordsPage() {
  return (
    <Suspense fallback={<CaregiverCareRecordsFallback />}>
      <CaregiverCareRecordsContent />
    </Suspense>
  );
}

function CaregiverCareRecordsContent() {
  const searchParams = useSearchParams();

  const assignmentIdFromQuery = searchParams.get("assignmentId")?.trim() ?? "";
  const patientIdFromQuery = searchParams.get("patientId")?.trim() ?? "";
  const careDateFromQuery =
    normalizeDateKey(searchParams.get("careDate")) ?? getServiceDateKey();

  const [activeTab, setActiveTab] = useState<RecordTab>("checklist");
  const [rows, setRows] = useState<AssignedPatientWithSchedule[]>([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState("");
  const [careDate, setCareDate] = useState(careDateFromQuery);

  const [checklist, setChecklist] = useState<CareRecordChecklist>(createEmptyChecklist);
  const [observation, setObservation] =
    useState<CareRecordObservation>(createEmptyObservation);
  const [meals, setMeals] = useState<CareRecordMeals>(createEmptyMeals);
  const [bowelSleep, setBowelSleep] =
    useState<CareRecordBowelSleep>(createEmptyBowelSleep);
  const [handover, setHandover] = useState<CareRecordHandover>(createEmptyHandover);

  const [loadedRecordId, setLoadedRecordId] = useState<string | null>(null);
  const [isRecordReady, setIsRecordReady] = useState(false);
  const [isLoadingAssignments, setIsLoadingAssignments] = useState(true);
  const [isLoadingRecord, setIsLoadingRecord] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const resetForm = useCallback(() => {
    setChecklist(createEmptyChecklist());
    setObservation(createEmptyObservation());
    setMeals(createEmptyMeals());
    setBowelSleep(createEmptyBowelSleep());
    setHandover(createEmptyHandover());
    setLoadedRecordId(null);
  }, []);

  const applyRecord = useCallback((record: CareRecordResponse) => {
    setChecklist(normalizeChecklist(record.checklist));
    setObservation(normalizeObservation(record.observation));
    setMeals(normalizeMeals(record.meals));
    setBowelSleep(normalizeBowelSleep(record.bowel_sleep));
    setHandover(normalizeHandover(record.handover));
    setLoadedRecordId(record.id);
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadAssignments() {
      try {
        setIsLoadingAssignments(true);
        setIsRecordReady(false);
        setErrorMessage("");
        setMessage("");
        setNoticeMessage("");

        const result = await loadAssignedPatientsWithSchedules();

        if (!isMounted) {
          return;
        }

        const activeRows = result.filter(
          (row) => row.patient.assignment_status === "ACTIVE"
        );

        setRows(activeRows);

        const preferredRow =
          activeRows.find(
            (row) => row.patient.assignment_id === assignmentIdFromQuery
          ) ??
          activeRows.find((row) => row.patient.patient_id === patientIdFromQuery) ??
          activeRows[0] ??
          null;

        if (!preferredRow) {
          setSelectedAssignmentId("");
          setCareDate(careDateFromQuery);
          resetForm();
          setNoticeMessage(
            "현재 돌봄 기록을 작성할 수 있는 ACTIVE 배정이 없습니다."
          );
          return;
        }

        const resolvedDate = resolveCareDate(preferredRow, careDateFromQuery);

        setSelectedAssignmentId(preferredRow.patient.assignment_id);
        setCareDate(resolvedDate);

        if (!resolvedDate) {
          setNoticeMessage(
            "이 배정에는 오늘을 기준으로 기록할 수 있는 날짜가 없습니다."
          );
        }
      } catch (error) {
        console.error(error);

        if (!isMounted) {
          return;
        }

        setRows([]);
        setSelectedAssignmentId("");
        resetForm();
        setErrorMessage(
          getErrorMessage(
            error,
            "담당 환자와 승인 케어 계획을 불러오지 못했습니다."
          )
        );
      } finally {
        if (isMounted) {
          setIsLoadingAssignments(false);
        }
      }
    }

    void loadAssignments();

    return () => {
      isMounted = false;
    };
  }, [
    assignmentIdFromQuery,
    patientIdFromQuery,
    careDateFromQuery,
    resetForm,
  ]);

  const selectedRow = useMemo(
    () =>
      rows.find(
        (row) => row.patient.assignment_id === selectedAssignmentId
      ) ?? null,
    [rows, selectedAssignmentId]
  );

  const recordDateRange = useMemo(
    () => getRecordDateRange(selectedRow),
    [selectedRow]
  );

  const isCareDateAllowed = Boolean(
    selectedRow &&
      careDate &&
      recordDateRange &&
      recordDateRange.min <= careDate &&
      careDate <= recordDateRange.max
  );

  useEffect(() => {
    let isMounted = true;

    async function loadDailyRecord() {
      if (!selectedRow || !careDate || !isCareDateAllowed) {
        resetForm();
        setIsRecordReady(false);
        setIsLoadingRecord(false);
        return;
      }

      try {
        setIsLoadingRecord(true);
        setIsRecordReady(false);
        setErrorMessage("");
        setMessage("");
        setNoticeMessage("");
        resetForm();

        const record = await getDailyCareRecord(
          selectedRow.patient.assignment_id,
          careDate
        );

        if (!isMounted) {
          return;
        }

        applyRecord(record);
        setIsRecordReady(true);
        setNoticeMessage(
          "기존 돌봄 기록을 불러왔습니다. 내용을 수정한 뒤 다시 저장할 수 있습니다."
        );
      } catch (error) {
        if (!isMounted) {
          return;
        }

        resetForm();

        if (isMissingDailyRecordError(error)) {
          setIsRecordReady(true);
          setNoticeMessage(
            "이 날짜에 작성된 돌봄 기록이 없습니다. 새 기록을 작성할 수 있습니다."
          );
          return;
        }

        console.error(error);
        setIsRecordReady(false);
        setErrorMessage(
          getErrorMessage(error, "기존 돌봄 기록을 불러오지 못했습니다.")
        );
      } finally {
        if (isMounted) {
          setIsLoadingRecord(false);
        }
      }
    }

    void loadDailyRecord();

    return () => {
      isMounted = false;
    };
  }, [
    selectedRow,
    careDate,
    isCareDateAllowed,
    resetForm,
    applyRecord,
  ]);

  const completionCount = careCategories.filter(
    (category) => checklist[category.id]?.checked
  ).length;

  function handleAssignmentChange(assignmentId: string) {
    const nextRow =
      rows.find((row) => row.patient.assignment_id === assignmentId) ?? null;
    const nextDate = nextRow ? resolveCareDate(nextRow, careDate) : "";

    setSelectedAssignmentId(assignmentId);
    setCareDate(nextDate);
    setIsRecordReady(false);
    setMessage("");
    setErrorMessage("");
    setNoticeMessage(
      nextRow && !nextDate
        ? "이 배정에는 오늘을 기준으로 기록할 수 있는 날짜가 없습니다."
        : ""
    );
  }

  function handleCareDateChange(value: string) {
    setCareDate(value);
    setIsRecordReady(false);
    setMessage("");
    setNoticeMessage("");
    setErrorMessage("");
  }

  function toggleChecklist(categoryId: string) {
    setChecklist((current) => ({
      ...current,
      [categoryId]: {
        ...current[categoryId],
        checked: !current[categoryId]?.checked,
      },
    }));
  }

  function updateChecklistNote(categoryId: string, note: string) {
    setChecklist((current) => ({
      ...current,
      [categoryId]: {
        checked: current[categoryId]?.checked ?? false,
        note,
      },
    }));
  }

  async function saveRecord() {
    if (
      !selectedRow ||
      !careDate ||
      !isCareDateAllowed ||
      !isRecordReady ||
      isLoadingRecord ||
      isSaving
    ) {
      setErrorMessage(
        "기록 정보를 정상적으로 불러온 뒤 ACTIVE 배정과 유효한 돌봄 날짜를 선택해 주세요."
      );
      return;
    }

    const wasExisting = Boolean(loadedRecordId);

    try {
      setIsSaving(true);
      setErrorMessage("");
      setMessage("");
      setNoticeMessage("");

      const savedRecord = await upsertDailyCareRecord({
        assignment_id: selectedRow.patient.assignment_id,
        care_date: careDate,
        checklist,
        observation,
        meals,
        bowel_sleep: bowelSleep,
        handover,
      });

      applyRecord(savedRecord);
      setIsRecordReady(true);
      setMessage(
        wasExisting
          ? "돌봄 기록이 수정되었습니다."
          : "돌봄 기록이 저장되었습니다."
      );
    } catch (error) {
      console.error(error);
      setErrorMessage(
        getErrorMessage(error, "돌봄 기록을 저장하지 못했습니다.")
      );
    } finally {
      setIsSaving(false);
    }
  }

  const isFormBusy = isLoadingAssignments || isLoadingRecord || isSaving;
  const isSaveDisabled =
    !selectedRow ||
    !careDate ||
    !isCareDateAllowed ||
    !isRecordReady ||
    isFormBusy;

  return (
    <>
      <header className="mb-5">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-500">
            <AppIcon
              name="records"
              size={19}
              strokeWidth={2}
            />
          </span>
          <h1 className="text-2xl font-bold text-slate-900">비의료 돌봄 기록 작성</h1>
        </div>
        <p className="mt-2 text-sm text-slate-500">
          방문 스케줄과 돌봄 날짜를 선택한 뒤 비의료 범위의 돌봄 수행 내용과 관찰 사항을 기록합니다.
        </p>
      </header>

      <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <nav className="mb-5 flex gap-5 overflow-x-auto border-b border-[#ddcdbd] text-sm font-semibold text-slate-600">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={activeTab === tab.id}
              className={`shrink-0 border-b-2 px-1 pb-3 transition ${
                activeTab === tab.id
                  ? "border-[#1f3b2d] text-[#1f3b2d]"
                  : "border-transparent hover:text-[#b85c3d]"
              }`}
            >
              <span className="flex items-center gap-1.5">
                <AppIcon
                  name={tab.icon}
                  size={15}
                  strokeWidth={2}
                />
                <span>{tab.label}</span>
              </span>
            </button>
          ))}
        </nav>

        <div className="mb-6">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">
                <span className="text-red-500">*</span> 방문 스케줄
              </span>
              <select
                value={selectedAssignmentId}
                onChange={(event) => handleAssignmentChange(event.target.value)}
                disabled={isLoadingAssignments || rows.length === 0}
                className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">
                  {isLoadingAssignments
                    ? "방문 정보를 불러오는 중입니다."
                    : rows.length === 0
                      ? "기록 가능한 ACTIVE 배정이 없습니다."
                      : "방문을 선택하세요"}
                </option>
                {rows.map((row) => (
                  <option
                    key={row.patient.assignment_id}
                    value={row.patient.assignment_id}
                  >
                    {row.patient.patient_name} · {formatDateRange(
                      row.patient.assignment_start_date,
                      row.patient.assignment_end_date
                    )}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-slate-700">
                <span className="text-red-500">*</span> 돌봄 날짜
              </span>
              <input
                type="date"
                value={careDate}
                min={recordDateRange?.min ?? ""}
                max={recordDateRange?.max ?? ""}
                onChange={(event) => handleCareDateChange(event.target.value)}
                disabled={!selectedRow || !recordDateRange || isLoadingAssignments}
                className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              />
            </label>
          </div>

          {selectedRow && (
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-blue-600">
                대상: {selectedRow.patient.patient_name}
              </span>
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-slate-600">
                배정 기간: {formatDateRange(
                  selectedRow.patient.assignment_start_date,
                  selectedRow.patient.assignment_end_date
                )}
              </span>
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-emerald-700">
                {selectedRow.schedule?.approved_at
                  ? `계획 승인일: ${formatDateText(selectedRow.schedule.approved_at)}`
                  : selectedRow.schedule
                    ? "최종 승인 케어 계획 연결됨"
                    : "승인 케어 계획 조회 불가"}
              </span>
              <Link
                href={`/caregiver/patients/${selectedRow.patient.patient_id}`}
                className="rounded-md border border-[#ead7c8] px-2 py-1 text-slate-500 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
              >
                환자 상세 보기
              </Link>
            </div>
          )}
        </div>

        {isLoadingAssignments && (
          <p className="mb-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-600">
            담당 환자와 배정 정보를 불러오는 중입니다.
          </p>
        )}

        {!isLoadingAssignments && selectedRow && isLoadingRecord && (
          <p className="mb-5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-700">
            선택한 날짜의 돌봄 기록을 불러오는 중입니다.
          </p>
        )}

        {noticeMessage && (
          <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
            {noticeMessage}
          </p>
        )}

        {errorMessage && (
          <p className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {errorMessage}
          </p>
        )}

        <fieldset
          disabled={isFormBusy || !selectedRow || !isCareDateAllowed || !isRecordReady}
          className={isLoadingRecord ? "opacity-60" : ""}
        >
          {activeTab === "checklist" && (
            <ChecklistTab
              checklist={checklist}
              completionCount={completionCount}
              onToggle={toggleChecklist}
              onNoteChange={updateChecklistNote}
            />
          )}
          {activeTab === "observation" && (
            <ObservationTab observation={observation} onChange={setObservation} />
          )}
          {activeTab === "meal" && <MealTab meals={meals} onChange={setMeals} />}
          {activeTab === "bowel-sleep" && (
            <BowelSleepTab bowelSleep={bowelSleep} onChange={setBowelSleep} />
          )}
          {activeTab === "handover" && (
            <HandoverTab handover={handover} onChange={setHandover} />
          )}
        </fieldset>

        <div className="mt-6">
          {message && (
            <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
              {message}
            </p>
          )}
          <button
            type="button"
            onClick={() => void saveRecord()}
            disabled={isSaveDisabled}
            className="w-full rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {isSaving
              ? "저장 중..."
              : loadedRecordId
                ? "돌봄 기록 수정"
                : "돌봄 기록 저장"}
          </button>
        </div>
      </section>
    </>
  );
}

function ChecklistTab({
  checklist,
  completionCount,
  onToggle,
  onNoteChange,
}: {
  checklist: CareRecordFormState["checklist"];
  completionCount: number;
  onToggle: (categoryId: string) => void;
  onNoteChange: (categoryId: string, note: string) => void;
}) {
  return (
    <section>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-bold text-slate-900">
          10개 카테고리별 수행 기록
        </h2>
        <span className="w-fit rounded-md border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-600">
          {completionCount}/10 완료
        </span>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {careCategories.map((category) => (
          <article
            key={category.id}
            className="rounded-2xl border border-[#ead7c8] bg-white p-4 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={checklist[category.id]?.checked ?? false}
                onChange={() => onToggle(category.id)}
                aria-label={`${category.title} 수행 완료`}
                className="mt-1 h-4 w-4 accent-[#b85c3d]"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="flex items-center gap-1.5 font-bold text-slate-900">
                    <AppIcon
                      name={category.icon}
                      size={15}
                      strokeWidth={2}
                    />
                    <span>{category.title}</span>
                  </h3>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-xs font-bold ${category.tone}`}
                  >
                    {category.code}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-400">
                  {category.description}
                </p>
              </div>
            </div>
            <textarea
              value={checklist[category.id]?.note ?? ""}
              onChange={(event) => onNoteChange(category.id, event.target.value)}
              rows={2}
              placeholder="수행 내용 (의료 행위 표현 금지)"
              className="mt-4 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm leading-6 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
            />
          </article>
        ))}
      </div>
    </section>
  );
}

function ObservationTab({
  observation,
  onChange,
}: {
  observation: CareRecordFormState["observation"];
  onChange: (value: CareRecordFormState["observation"]) => void;
}) {
  return (
    <section className="grid gap-6 xl:grid-cols-4">
      <QualityField
        label="활력"
        icon="workHours"
        value={observation.energy}
        onChange={(value) => onChange({ ...observation, energy: value })}
      />
      <QualityField
        label="식욕"
        icon="carePlan"
        value={observation.appetite}
        onChange={(value) => onChange({ ...observation, appetite: value })}
      />
      <QualityField
        label="기분"
        icon="healthTest"
        value={observation.mood}
        onChange={(value) => onChange({ ...observation, mood: value })}
      />
      <QualityField
        label="의사소통"
        icon="messages"
        value={observation.communication}
        onChange={(value) => onChange({ ...observation, communication: value })}
      />
      <label className="block xl:col-span-1">
        <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
          <AppIcon
            name="healthTest"
            size={15}
            strokeWidth={2}
          />
          <span>체온 (비접촉 체온계)</span>
        </span>
        <div className="mt-3 flex max-w-xs overflow-hidden rounded-xl border border-[#ddcdbd] bg-white">
          <input
            value={observation.bodyTemperature}
            onChange={(event) =>
              onChange({ ...observation, bodyTemperature: event.target.value })
            }
            inputMode="decimal"
            placeholder="36.5"
            className="min-w-0 flex-1 px-4 py-2 text-sm outline-none"
          />
          <span className="border-l border-[#ddcdbd] px-4 py-2 text-sm font-semibold text-slate-600">
            ℃
          </span>
        </div>
      </label>
    </section>
  );
}

function MealTab({
  meals,
  onChange,
}: {
  meals: CareRecordFormState["meals"];
  onChange: (value: CareRecordFormState["meals"]) => void;
}) {
  function updateMeal(
    section: string,
    nextValue: Partial<{
      intake: MealPercent;
      water: string;
      memo: string;
    }>
  ) {
    onChange({
      ...meals,
      [section]: {
        ...meals[section],
        ...nextValue,
      },
    });
  }

  return (
    <section className="space-y-4">
      {mealSections.map((section) => (
        <article
          key={section}
          className="rounded-2xl border border-[#ead7c8] bg-white shadow-sm"
        >
          <div className="border-b border-[#ead7c8] px-5 py-4">
            <h2 className="font-bold text-slate-900">{section}</h2>
          </div>
          <div className="grid gap-4 p-5 lg:grid-cols-[0.8fr_0.8fr_1.1fr]">
            <div>
              <p className="mb-2 text-xs font-semibold text-slate-400">섭취량</p>
              <div className="inline-flex overflow-hidden rounded-xl border border-[#ddcdbd] bg-white">
                {mealPercentOptions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => updateMeal(section, { intake: option })}
                    aria-pressed={meals[section]?.intake === option}
                    className={`border-r border-[#ddcdbd] px-4 py-2 text-sm font-semibold last:border-r-0 ${
                      meals[section]?.intake === option
                        ? "bg-[#b85c3d] text-white"
                        : "text-slate-600 hover:bg-[#fff1e8]"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className="text-xs font-semibold text-slate-400">수분 (ml)</span>
              <input
                value={meals[section]?.water ?? ""}
                onChange={(event) =>
                  updateMeal(section, { water: event.target.value })
                }
                inputMode="numeric"
                placeholder="200"
                className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-2 text-sm outline-none focus:border-[#b85c3d]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-400">메모</span>
              <input
                value={meals[section]?.memo ?? ""}
                onChange={(event) =>
                  updateMeal(section, { memo: event.target.value })
                }
                placeholder="식사 내용, 특이사항"
                className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-2 text-sm outline-none focus:border-[#b85c3d]"
              />
            </label>
          </div>
        </article>
      ))}
    </section>
  );
}

function BowelSleepTab({
  bowelSleep,
  onChange,
}: {
  bowelSleep: CareRecordFormState["bowelSleep"];
  onChange: (value: CareRecordFormState["bowelSleep"]) => void;
}) {
  return (
    <section className="space-y-4">
      <article className="rounded-2xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-900">배변 기록</h2>
        </div>
        <div className="grid gap-4 p-5 lg:grid-cols-[0.8fr_1fr_0.6fr]">
          <TextInput
            label="횟수"
            value={bowelSleep.bowelCount}
            inputMode="numeric"
            onChange={(value) =>
              onChange({ ...bowelSleep, bowelCount: value })
            }
          />
          <label className="block">
            <span className="text-xs font-semibold text-slate-400">형태</span>
            <select
              value={bowelSleep.bowelType}
              onChange={(event) =>
                onChange({ ...bowelSleep, bowelType: event.target.value })
              }
              className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-2 text-sm outline-none focus:border-[#b85c3d]"
            >
              <option value="">선택</option>
              <option value="정상">정상</option>
              <option value="묽음">묽음</option>
              <option value="딱딱함">딱딱함</option>
              <option value="관찰 필요">관찰 필요</option>
            </select>
          </label>
          <label className="mt-7 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={bowelSleep.bowelIssue}
              onChange={(event) =>
                onChange({ ...bowelSleep, bowelIssue: event.target.checked })
              }
              className="h-4 w-4 accent-[#b85c3d]"
            />
            이상 있음
          </label>
        </div>
      </article>

      <article className="rounded-2xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-900">수면 기록 (전일)</h2>
        </div>
        <div className="grid gap-4 p-5 lg:grid-cols-[0.8fr_1fr_0.8fr]">
          <TextInput
            label="수면 시간"
            value={bowelSleep.sleepHours}
            placeholder="약 6시간"
            onChange={(value) =>
              onChange({ ...bowelSleep, sleepHours: value })
            }
          />
          <TextInput
            label="야간 각성"
            value={bowelSleep.nightWake}
            onChange={(value) =>
              onChange({ ...bowelSleep, nightWake: value })
            }
          />
          <QualityField
            label="수면의 질"
            value={bowelSleep.sleepQuality}
            onChange={(value) =>
              onChange({ ...bowelSleep, sleepQuality: value })
            }
          />
        </div>
      </article>
    </section>
  );
}

function HandoverTab({
  handover,
  onChange,
}: {
  handover: CareRecordFormState["handover"];
  onChange: (value: CareRecordFormState["handover"]) => void;
}) {
  return (
    <section className="space-y-6">
      <label className="block">
        <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
          <AppIcon
            name="records"
            size={15}
            strokeWidth={2}
          />
          <span>관찰 및 특이사항</span>
        </span>
        <textarea
          value={handover.observationMemo}
          onChange={(event) =>
            onChange({ ...handover, observationMemo: event.target.value })
          }
          rows={5}
          placeholder="예: 오후 2시경 불안 증세 보이심. 옛날 노래 틀어드리니 안정됨."
          className="mt-3 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm leading-6 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
        />
      </label>

      <article className="rounded-2xl bg-slate-700 px-5 py-5 text-white">
        <h2 className="font-bold">다음 케어기버를 위한 인수인계 메모</h2>
        <p className="mt-3 text-sm leading-6 text-slate-100">
          다음 방문 케어기버가 꼭 알아야 할 사항을 기록해 주세요. 이 메모는 AI 인수인계 가이드에 반영됩니다.
        </p>
      </article>

      <textarea
        value={handover.nextCareMemo}
        onChange={(event) =>
          onChange({ ...handover, nextCareMemo: event.target.value })
        }
        rows={5}
        aria-label="다음 케어기버 인수인계 메모"
        placeholder="예: 내일 오전 주치의 방문 예정. 야간 배회 추세 지속 중이므로 야간 돌봄 시 주의 필요."
        className="w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm leading-6 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
      />

      <article className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-5 text-sm leading-6 text-amber-800">
        <h2 className="font-bold">비의료 재가 돌봄 기록</h2>
        <p className="mt-2">
          진단/처방/약물 투여 판단 등 의료 행위에 해당하는 내용은 기록하지 마세요. 관찰된 사실만 기록합니다.
        </p>
      </article>
    </section>
  );
}

function QualityField({
  label,
  value,
  onChange,
  icon,
}: {
  label: string;
  value: Quality;
  onChange: (value: Quality) => void;
  icon?: AppIconName;
}) {
  return (
    <div>
      <p className="mb-3 flex items-center gap-1.5 text-sm font-bold text-slate-900">
        {icon && (
          <AppIcon
            name={icon}
            size={15}
            strokeWidth={2}
          />
        )}
        <span>{label}</span>
      </p>
      <div className="inline-flex overflow-hidden rounded-xl border border-[#ddcdbd] bg-white">
        {qualityOptions.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            aria-pressed={value === option}
            className={`border-r border-[#ddcdbd] px-5 py-2 text-sm font-semibold last:border-r-0 ${
              value === option
                ? "bg-[#b85c3d] text-white"
                : "text-slate-600 hover:bg-[#fff1e8]"
            }`}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

function TextInput({
  label,
  value,
  onChange,
  placeholder = "",
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputMode?: "text" | "numeric" | "decimal";
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-slate-400">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputMode={inputMode}
        placeholder={placeholder}
        className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-2 text-sm outline-none focus:border-[#b85c3d]"
      />
    </label>
  );
}

async function getDailyCareRecord(
  assignmentId: string,
  careDate: string
) {
  const params = new URLSearchParams({
    assignment_id: assignmentId,
    care_date: careDate,
  });

  return apiClient<CareRecordResponse>(
    `/api/caregivers/care-records/daily?${params.toString()}`
  );
}

async function upsertDailyCareRecord(
  payload: CareRecordUpsertPayload
) {
  return apiClient<CareRecordResponse>(
    "/api/caregivers/care-records/daily",
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
}

function getRecordDateRange(
  row: AssignedPatientWithSchedule | null
) {
  if (!row) {
    return null;
  }

  const minimum = row.patient.assignment_start_date;
  const maximum = earlierDate(
    row.patient.assignment_end_date,
    getServiceDateKey()
  );

  if (maximum < minimum) {
    return null;
  }

  return {
    min: minimum,
    max: maximum,
  };
}

function resolveCareDate(
  row: AssignedPatientWithSchedule,
  requestedDate: string
) {
  const range = getRecordDateRange(row);

  if (!range) {
    return "";
  }

  const normalized = normalizeDateKey(requestedDate);

  if (
    normalized &&
    range.min <= normalized &&
    normalized <= range.max
  ) {
    return normalized;
  }

  return range.max;
}

function normalizeChecklist(
  value: unknown
): CareRecordChecklist {
  const result = createEmptyChecklist();

  if (!isPlainObject(value)) {
    return result;
  }

  for (const [key, item] of Object.entries(value)) {
    if (!isPlainObject(item)) {
      continue;
    }

    result[key] = {
      checked:
        typeof item.checked === "boolean"
          ? item.checked
          : false,
      note:
        typeof item.note === "string"
          ? item.note
          : "",
    };
  }

  return result;
}

function normalizeObservation(
  value: unknown
): CareRecordObservation {
  if (!isPlainObject(value)) {
    return createEmptyObservation();
  }

  return {
    energy: normalizeQuality(value.energy),
    appetite: normalizeQuality(value.appetite),
    mood: normalizeQuality(value.mood),
    communication: normalizeQuality(value.communication),
    bodyTemperature: toStringValue(value.bodyTemperature),
  };
}

function normalizeMeals(
  value: unknown
): CareRecordMeals {
  const result = createEmptyMeals();

  if (!isPlainObject(value)) {
    return result;
  }

  for (const [key, item] of Object.entries(value)) {
    if (!isPlainObject(item)) {
      continue;
    }

    result[key] = {
      intake: normalizeMealPercent(item.intake),
      water: toStringValue(item.water),
      memo: toStringValue(item.memo),
    };
  }

  return result;
}

function normalizeBowelSleep(
  value: unknown
): CareRecordBowelSleep {
  if (!isPlainObject(value)) {
    return createEmptyBowelSleep();
  }

  return {
    bowelCount: toStringValue(value.bowelCount),
    bowelType: toStringValue(value.bowelType),
    bowelIssue:
      typeof value.bowelIssue === "boolean"
        ? value.bowelIssue
        : false,
    sleepHours: toStringValue(value.sleepHours),
    nightWake: toStringValue(value.nightWake),
    sleepQuality: normalizeQuality(value.sleepQuality),
  };
}

function normalizeHandover(
  value: unknown
): CareRecordHandover {
  if (!isPlainObject(value)) {
    return createEmptyHandover();
  }

  return {
    observationMemo: toStringValue(value.observationMemo),
    nextCareMemo: toStringValue(value.nextCareMemo),
  };
}

function normalizeQuality(value: unknown): Quality {
  return qualityOptions.includes(value as Quality)
    ? (value as Quality)
    : "보통";
}

function normalizeMealPercent(
  value: unknown
): MealPercent {
  return mealPercentOptions.includes(value as MealPercent)
    ? (value as MealPercent)
    : "0%";
}

function normalizeDateKey(
  value: string | null | undefined
) {
  if (
    !value ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return null;
  }

  const parsed = new Date(`${value}T00:00:00`);

  if (
    Number.isNaN(parsed.getTime()) ||
    getLocalDateKey(parsed) !== value
  ) {
    return null;
  }

  return value;
}

function getLocalDateKey(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getServiceDateKey(value: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    return getLocalDateKey(value);
  }

  return `${year}-${month}-${day}`;
}

function earlierDate(first: string, second: string) {
  return first <= second ? first : second;
}

function formatDateRange(
  startDate: string,
  endDate: string
) {
  return `${formatDateText(startDate)}~${formatDateText(endDate)}`;
}

function formatDateText(
  value: string | null | undefined
) {
  if (!value) {
    return "-";
  }

  const normalized = normalizeDateKey(value.slice(0, 10));

  return normalized
    ? normalized.replaceAll("-", ".")
    : "-";
}

function isPlainObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function toStringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function isMissingDailyRecordError(error: unknown) {
  return (
    error instanceof Error &&
    error.message.includes("Daily care record not found.")
  );
}

function getErrorMessage(
  error: unknown,
  fallback: string
) {
  if (!(error instanceof Error)) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(error.message) as unknown;

    if (
      isPlainObject(parsed) &&
      typeof parsed.detail === "string"
    ) {
      return parsed.detail;
    }
  } catch {
    // JSON 응답이 아닌 오류는 일반 오류 메시지로 처리합니다.
  }

  return error.message.trim() || fallback;
}
