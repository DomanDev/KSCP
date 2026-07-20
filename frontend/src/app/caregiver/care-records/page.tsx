"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState, Suspense } from "react";

import { caregiverPatients } from "../_data/caregiverDashboard";

type RecordTab = "checklist" | "observation" | "meal" | "bowel-sleep" | "handover";
type Quality = "좋음" | "보통" | "나쁨";
type MealPercent = "0%" | "25%" | "50%" | "75%" | "100%";

type CareCategory = {
  id: string;
  title: string;
  code: string;
  icon: string;
  tone: string;
  description: string;
};

type ScheduleOption = {
  id: string;
  patientId: string;
  date: string;
  time: string;
  label: string;
  activePlanVersion: string | null;
};

type CareRecordDraft = {
  patientId: string;
  scheduleId: string;
  savedAt: string;
  checklist: Record<string, { checked: boolean; note: string }>;
  observation: {
    energy: Quality;
    appetite: Quality;
    mood: Quality;
    communication: Quality;
    bodyTemperature: string;
  };
  meals: Record<string, { intake: MealPercent; water: string; memo: string }>;
  bowelSleep: {
    bowelCount: string;
    bowelType: string;
    bowelIssue: boolean;
    sleepHours: string;
    nightWake: string;
    sleepQuality: Quality;
  };
  handover: {
    observationMemo: string;
    nextCareMemo: string;
  };
};

const tabs: { id: RecordTab; label: string; icon: string }[] = [
  { id: "checklist", label: "돌봄 체크리스트", icon: "⊙" },
  { id: "observation", label: "전반적 관찰", icon: "⊙" },
  { id: "meal", label: "식사/영양 기록", icon: "◉" },
  { id: "bowel-sleep", label: "배변/수면 기록", icon: "◔" },
  { id: "handover", label: "관찰 및 인수인계", icon: "▤" },
];

const careCategories: CareCategory[] = [
  {
    id: "physical-care",
    title: "신체 돌봄",
    code: "PC",
    icon: "🛁",
    tone: "border-pink-200 bg-pink-50 text-pink-600",
    description: "세면 · 목욕 · 구강위생 · 착탈의 · 배변 보조 · 체위 변경 · 피부 보습",
  },
  {
    id: "mobility-support",
    title: "이동 지원",
    code: "MS",
    icon: "🚶",
    tone: "border-orange-200 bg-orange-50 text-orange-600",
    description: "침대↔휠체어 이동 · 보행 보조 · 외출 동행 · 낙상 예방",
  },
  {
    id: "meal-nutrition",
    title: "식사 · 영양",
    code: "NC",
    icon: "🍚",
    tone: "border-amber-200 bg-amber-50 text-amber-600",
    description: "식단 준비 · 식사 보조 · 수분 섭취 관리 · 연하곤란식 대응 · 식사량 기록",
  },
  {
    id: "daily-living",
    title: "생활 가사",
    code: "DL",
    icon: "🧺",
    tone: "border-yellow-200 bg-yellow-50 text-yellow-700",
    description: "청소 · 세탁 · 장보기 · 우편 관리 · 병원 동행",
  },
  {
    id: "exercise-assist",
    title: "운동 보조",
    code: "EA",
    icon: "🏃",
    tone: "border-lime-200 bg-lime-50 text-lime-700",
    description: "스트레칭 · 관절 운동 · 산책 · 호흡 운동 보조",
  },
  {
    id: "emotional-care",
    title: "정서 돌봄",
    code: "EC",
    icon: "💬",
    tone: "border-emerald-200 bg-emerald-50 text-emerald-700",
    description: "말벗 · 취미 활동 · 사회 활동 지원 · 종교 활동 동행",
  },
  {
    id: "cognitive-activity",
    title: "인지 활동",
    code: "CA",
    icon: "🧠",
    tone: "border-cyan-200 bg-cyan-50 text-cyan-700",
    description: "퍼즐 · 독서 · 회상 대화 · 달력 확인 · 일기 쓰기 보조",
  },
  {
    id: "safety-management",
    title: "안전 관리",
    code: "SM",
    icon: "🛡️",
    tone: "border-blue-200 bg-blue-50 text-blue-700",
    description: "안전 점검 · 환기 · 온습도 관리 · 침구 교환 · 비상 연락 체계",
  },
  {
    id: "medication-reminder",
    title: "복약 알림",
    code: "MR",
    icon: "⏰",
    tone: "border-indigo-200 bg-indigo-50 text-indigo-700",
    description: "복약 시간 알림 · 약 챙겨드리기 · 복약 확인 · 의료 행위 아닌 보조만",
  },
  {
    id: "sleep-care",
    title: "수면 돌봄",
    code: "SC",
    icon: "🌙",
    tone: "border-purple-200 bg-purple-50 text-purple-700",
    description: "취침 준비 · 야간 체위 변경 · 수면 패턴 관찰 · 수면 환경 조성",
  },
];

const mealSections = ["아침 식사", "점심 식사", "저녁 식사"] as const;
const qualityOptions: Quality[] = ["좋음", "보통", "나쁨"];
const mealPercentOptions: MealPercent[] = ["0%", "25%", "50%", "75%", "100%"];
const storageKey = "careadvisor:caregiver:care-records:v1";

const scheduleOptions: ScheduleOption[] = [
  {
    id: "schedule-park-hyeonjin-am",
    patientId: "park-hyeonjin",
    date: "2026-07-12",
    time: "09:00 - 12:00",
    label: "박현진 · 2026.07.12 09:00-12:00 · 신체 돌봄/이동 지원",
    activePlanVersion: "AI-CARE-20260712-PH-01",
  },
  {
    id: "schedule-song-pm",
    patientId: "song",
    date: "2026-07-12",
    time: "13:00 - 16:00",
    label: "송영수 · 2026.07.12 13:00-16:00 · 식사/정서/안전 확인",
    activePlanVersion: "AI-CARE-20260712-SY-01",
  },
  {
    id: "schedule-park-inho-evening",
    patientId: "park-inho",
    date: "2026-07-12",
    time: "16:30 - 18:30",
    label: "박인호 · 2026.07.12 16:30-18:30 · 인지 활동/복약 알림",
    activePlanVersion: "AI-CARE-20260712-PI-01",
  },
  {
    id: "schedule-jang-next",
    patientId: "jang",
    date: "2026-07-13",
    time: "10:00 - 13:00",
    label: "장성민 · 2026.07.13 10:00-13:00 · 안전 확인/운동 보조",
    activePlanVersion: "AI-CARE-20260713-JS-01",
  },
];

function createEmptyChecklist() {
  return careCategories.reduce<Record<string, { checked: boolean; note: string }>>((result, category) => {
    result[category.id] = { checked: false, note: "" };
    return result;
  }, {});
}

function createEmptyMeals() {
  return mealSections.reduce<Record<string, { intake: MealPercent; water: string; memo: string }>>((result, section) => {
    result[section] = { intake: "0%", water: "", memo: "" };
    return result;
  }, {});
}

function CaregiverCareRecordsFallback() {
  return (
    <>
      <header className="mb-5">
        <h1 className="text-2xl font-bold text-slate-900">
          비의료 돌봄 기록 작성
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          돌봄 기록 화면을 불러오는 중입니다.
        </p>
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
    <Suspense
      fallback={
        <CaregiverCareRecordsFallback />
      }
    >
      <CaregiverCareRecordsContent />
    </Suspense>
  );
}

function CaregiverCareRecordsContent() {
  const searchParams =
    useSearchParams();

  const patientIdFromQuery =
    searchParams.get("patientId") ??
    caregiverPatients[0]?.id ??
    "";

  const defaultSchedule =
    scheduleOptions.find(
      (schedule) =>
        schedule.patientId ===
        patientIdFromQuery
    ) ?? scheduleOptions[0];

  const [activeTab, setActiveTab] = useState<RecordTab>("checklist");
  const [selectedScheduleId, setSelectedScheduleId] = useState(defaultSchedule?.id ?? "");
  const [checklist, setChecklist] = useState(createEmptyChecklist);
  const [observation, setObservation] = useState<CareRecordDraft["observation"]>({
    energy: "보통",
    appetite: "보통",
    mood: "보통",
    communication: "보통",
    bodyTemperature: "",
  });
  const [meals, setMeals] = useState(createEmptyMeals);
  const [bowelSleep, setBowelSleep] = useState<CareRecordDraft["bowelSleep"]>({
    bowelCount: "",
    bowelType: "",
    bowelIssue: false,
    sleepHours: "",
    nightWake: "",
    sleepQuality: "보통",
  });
  const [handover, setHandover] = useState<CareRecordDraft["handover"]>({
    observationMemo: "",
    nextCareMemo: "",
  });
  const [message, setMessage] = useState("");

  const selectedSchedule = useMemo(
    () => scheduleOptions.find((schedule) => schedule.id === selectedScheduleId) ?? null,
    [selectedScheduleId]
  );

  const selectedPatient = useMemo(
    () => caregiverPatients.find((patient) => patient.id === selectedSchedule?.patientId) ?? null,
    [selectedSchedule]
  );

  const completionCount = Object.values(checklist).filter((item) => item.checked).length;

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

  function saveRecord() {
    if (!selectedSchedule || !selectedPatient) {
      setMessage("방문 스케줄을 먼저 선택해 주세요.");
      return;
    }

    const draft: CareRecordDraft = {
      patientId: selectedPatient.id,
      scheduleId: selectedSchedule.id,
      savedAt: new Date().toISOString(),
      checklist,
      observation,
      meals,
      bowelSleep,
      handover,
    };

    const previousRecords = readStoredRecords();
    window.localStorage.setItem(storageKey, JSON.stringify([draft, ...previousRecords]));
    setMessage("돌봄 기록이 임시 저장되었습니다. 추후 API 연동 시 이 구조를 그대로 전송하면 됩니다.");
  }

  return (
    <>
      <header className="mb-5">
        <h1 className="text-2xl font-bold text-slate-900">비의료 돌봄 기록 작성</h1>
        <p className="mt-2 text-sm text-slate-500">
          방문 스케줄을 선택한 뒤 비의료 범위의 돌봄 수행 내용과 관찰 사항을 기록합니다.
        </p>
      </header>

      <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <nav className="mb-5 flex gap-5 overflow-x-auto border-b border-[#ddcdbd] text-sm font-semibold text-slate-600">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 border-b-2 px-1 pb-3 transition ${
                activeTab === tab.id
                  ? "border-[#1f3b2d] text-[#1f3b2d]"
                  : "border-transparent hover:text-[#b85c3d]"
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </nav>

        <div className="mb-6">
          <label className="block">
            <span className="text-sm font-semibold text-slate-700">
              <span className="text-red-500">*</span> 방문 스케줄
            </span>
            <select
              value={selectedScheduleId}
              onChange={(event) => setSelectedScheduleId(event.target.value)}
              className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
            >
              <option value="">방문을 선택하세요</option>
              {scheduleOptions.map((schedule) => (
                <option key={schedule.id} value={schedule.id}>
                  {schedule.label}
                </option>
              ))}
            </select>
          </label>

          {selectedSchedule && selectedPatient && (
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-blue-600">
                대상: {selectedPatient.name}
              </span>
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-emerald-700">
                활성 AI 계획: {selectedSchedule.activePlanVersion ?? "미연동"}
              </span>
              <Link
                href={`/caregiver/patients/${selectedPatient.id}`}
                className="rounded-md border border-[#ead7c8] px-2 py-1 text-slate-500 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
              >
                환자 상세 보기
              </Link>
            </div>
          )}
        </div>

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
        {activeTab === "handover" && <HandoverTab handover={handover} onChange={setHandover} />}

        <div className="mt-6">
          {message && (
            <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
              {message}
            </p>
          )}
          <button
            type="button"
            onClick={saveRecord}
            className="w-full rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#a64f34]"
          >
            돌봄 기록 저장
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
  checklist: CareRecordDraft["checklist"];
  completionCount: number;
  onToggle: (categoryId: string) => void;
  onNoteChange: (categoryId: string, note: string) => void;
}) {
  return (
    <section>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-bold text-slate-900">10개 카테고리별 수행 기록</h2>
        <span className="w-fit rounded-md border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-600">
          {completionCount}/10 완료
        </span>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {careCategories.map((category) => (
          <article key={category.id} className="rounded-2xl border border-[#ead7c8] bg-white p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={checklist[category.id]?.checked ?? false}
                onChange={() => onToggle(category.id)}
                className="mt-1 h-4 w-4 accent-[#b85c3d]"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-slate-900">
                    <span className="mr-1">{category.icon}</span>
                    {category.title}
                  </h3>
                  <span className={`rounded-md border px-2 py-0.5 text-xs font-bold ${category.tone}`}>
                    {category.code}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-400">{category.description}</p>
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
  observation: CareRecordDraft["observation"];
  onChange: (value: CareRecordDraft["observation"]) => void;
}) {
  return (
    <section className="grid gap-6 xl:grid-cols-4">
      <QualityField
        label="활력"
        icon="⚡"
        value={observation.energy}
        onChange={(value) => onChange({ ...observation, energy: value })}
      />
      <QualityField
        label="식욕"
        icon="🍽️"
        value={observation.appetite}
        onChange={(value) => onChange({ ...observation, appetite: value })}
      />
      <QualityField
        label="기분"
        icon="😊"
        value={observation.mood}
        onChange={(value) => onChange({ ...observation, mood: value })}
      />
      <QualityField
        label="의사소통"
        icon="💬"
        value={observation.communication}
        onChange={(value) => onChange({ ...observation, communication: value })}
      />
      <label className="block xl:col-span-1">
        <span className="text-sm font-bold text-slate-900">🌡️ 체온 (비접촉 체온계)</span>
        <div className="mt-3 flex max-w-xs overflow-hidden rounded-xl border border-[#ddcdbd] bg-white">
          <input
            value={observation.bodyTemperature}
            onChange={(event) => onChange({ ...observation, bodyTemperature: event.target.value })}
            placeholder="36.5"
            className="min-w-0 flex-1 px-4 py-2 text-sm outline-none"
          />
          <span className="border-l border-[#ddcdbd] px-4 py-2 text-sm font-semibold text-slate-600">℃</span>
        </div>
      </label>
    </section>
  );
}

function MealTab({
  meals,
  onChange,
}: {
  meals: CareRecordDraft["meals"];
  onChange: (value: CareRecordDraft["meals"]) => void;
}) {
  function updateMeal(section: string, nextValue: Partial<{ intake: MealPercent; water: string; memo: string }>) {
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
        <article key={section} className="rounded-2xl border border-[#ead7c8] bg-white shadow-sm">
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
                onChange={(event) => updateMeal(section, { water: event.target.value })}
                placeholder="200"
                className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-2 text-sm outline-none focus:border-[#b85c3d]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-400">메모</span>
              <input
                value={meals[section]?.memo ?? ""}
                onChange={(event) => updateMeal(section, { memo: event.target.value })}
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
  bowelSleep: CareRecordDraft["bowelSleep"];
  onChange: (value: CareRecordDraft["bowelSleep"]) => void;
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
            onChange={(value) => onChange({ ...bowelSleep, bowelCount: value })}
          />
          <label className="block">
            <span className="text-xs font-semibold text-slate-400">형태</span>
            <select
              value={bowelSleep.bowelType}
              onChange={(event) => onChange({ ...bowelSleep, bowelType: event.target.value })}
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
              onChange={(event) => onChange({ ...bowelSleep, bowelIssue: event.target.checked })}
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
            onChange={(value) => onChange({ ...bowelSleep, sleepHours: value })}
          />
          <TextInput
            label="야간 각성"
            value={bowelSleep.nightWake}
            onChange={(value) => onChange({ ...bowelSleep, nightWake: value })}
          />
          <QualityField
            label="수면의 질"
            value={bowelSleep.sleepQuality}
            onChange={(value) => onChange({ ...bowelSleep, sleepQuality: value })}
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
  handover: CareRecordDraft["handover"];
  onChange: (value: CareRecordDraft["handover"]) => void;
}) {
  return (
    <section className="space-y-6">
      <label className="block">
        <span className="text-sm font-bold text-slate-900">📝 관찰 및 특이사항</span>
        <textarea
          value={handover.observationMemo}
          onChange={(event) => onChange({ ...handover, observationMemo: event.target.value })}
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
        onChange={(event) => onChange({ ...handover, nextCareMemo: event.target.value })}
        rows={5}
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
  icon = "",
}: {
  label: string;
  value: Quality;
  onChange: (value: Quality) => void;
  icon?: string;
}) {
  return (
    <div>
      <p className="mb-3 text-sm font-bold text-slate-900">
        {icon && <span className="mr-1">{icon}</span>}
        {label}
      </p>
      <div className="inline-flex overflow-hidden rounded-xl border border-[#ddcdbd] bg-white">
        {qualityOptions.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            className={`border-r border-[#ddcdbd] px-5 py-2 text-sm font-semibold last:border-r-0 ${
              value === option ? "bg-[#b85c3d] text-white" : "text-slate-600 hover:bg-[#fff1e8]"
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
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-slate-400">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-2 text-sm outline-none focus:border-[#b85c3d]"
      />
    </label>
  );
}

function readStoredRecords(): CareRecordDraft[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const value = window.localStorage.getItem(storageKey);
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
