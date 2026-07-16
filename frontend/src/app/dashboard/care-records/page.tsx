"use client";

import { useEffect, useMemo, useState } from "react";

type RecordTab = "checklist" | "observation" | "meal" | "bowel-sleep" | "handover";
type Quality = "좋음" | "보통" | "나쁨";
type MealPercent = "0%" | "25%" | "50%" | "75%" | "100%";
type AdminReviewStatus = "SUBMITTED" | "ADMIN_REVIEWED" | "NEEDS_FOLLOW_UP";

type CareCategory = {
  id: string;
  title: string;
  code: string;
  icon: string;
  tone: string;
  description: string;
};

type CareRecord = {
  id: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  caregiverId: string;
  caregiverName: string;
  caregiverPhone: string;
  scheduleId: string;
  scheduleLabel: string;
  activePlanVersion: string;
  submittedAt: string;
  reviewStatus: AdminReviewStatus;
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
  adminMemo: string;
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
    icon: "▰",
    tone: "border-pink-200 bg-pink-50 text-pink-600",
    description: "세면 · 목욕 · 구강위생 · 착탈의 · 배변 보조 · 체위 변경 · 피부 보습",
  },
  {
    id: "mobility-support",
    title: "이동 지원",
    code: "MS",
    icon: "▴",
    tone: "border-orange-200 bg-orange-50 text-orange-600",
    description: "침대↔휠체어 이동 · 보행 보조 · 외출 동행 · 낙상 예방",
  },
  {
    id: "meal-nutrition",
    title: "식사 · 영양",
    code: "NC",
    icon: "◉",
    tone: "border-amber-200 bg-amber-50 text-amber-600",
    description: "식단 준비 · 식사 보조 · 수분 섭취 관리 · 연하곤란식 대응 · 식사량 기록",
  },
  {
    id: "daily-living",
    title: "생활 가사",
    code: "DL",
    icon: "▤",
    tone: "border-yellow-200 bg-yellow-50 text-yellow-700",
    description: "청소 · 세탁 · 장보기 · 우편 관리 · 병원 동행",
  },
  {
    id: "exercise-assist",
    title: "운동 보조",
    code: "EA",
    icon: "◇",
    tone: "border-lime-200 bg-lime-50 text-lime-700",
    description: "스트레칭 · 관절 운동 · 산책 · 호흡 운동 보조",
  },
  {
    id: "emotional-care",
    title: "정서 돌봄",
    code: "EC",
    icon: "▣",
    tone: "border-emerald-200 bg-emerald-50 text-emerald-700",
    description: "말벗 · 취미 활동 · 사회 활동 지원 · 종교 활동 동행",
  },
  {
    id: "cognitive-activity",
    title: "인지 활동",
    code: "CA",
    icon: "◌",
    tone: "border-cyan-200 bg-cyan-50 text-cyan-700",
    description: "퍼즐 · 독서 · 회상 대화 · 달력 확인 · 일기 쓰기 보조",
  },
  {
    id: "safety-management",
    title: "안전 관리",
    code: "SM",
    icon: "◈",
    tone: "border-blue-200 bg-blue-50 text-blue-700",
    description: "안전 점검 · 환기 · 온습도 관리 · 침구 교환 · 비상 연락 체계",
  },
  {
    id: "medication-reminder",
    title: "복약 알림",
    code: "MR",
    icon: "◎",
    tone: "border-indigo-200 bg-indigo-50 text-indigo-700",
    description: "복약 시간 알림 · 약 챙겨드리기 · 복약 확인 · 의료 행위 아닌 보조만",
  },
  {
    id: "sleep-care",
    title: "수면 돌봄",
    code: "SC",
    icon: "◔",
    tone: "border-purple-200 bg-purple-50 text-purple-700",
    description: "취침 준비 · 야간 체위 변경 · 수면 패턴 관찰 · 수면 환경 조성",
  },
];

const mealSections = ["아침 식사", "점심 식사", "저녁 식사"] as const;
const qualityOptions: Quality[] = ["좋음", "보통", "나쁨"];
const mealPercentOptions: MealPercent[] = ["0%", "25%", "50%", "75%", "100%"];
const storageKey = "careadvisor:admin:care-records:v1";

const initialRecords: CareRecord[] = [
  {
    id: "record-song-20260712",
    patientId: "patient-song",
    patientName: "송영수",
    patientPhone: "010-2244-7873",
    caregiverId: "caregiver-kwon",
    caregiverName: "권수진",
    caregiverPhone: "010-7851-1852",
    scheduleId: "schedule-song-pm",
    scheduleLabel: "송영수 · 2026.07.12 13:00-16:00 · 식사/정서/안전 확인",
    activePlanVersion: "AI-CARE-20260712-SY-01",
    submittedAt: "2026.07.12 16:12",
    reviewStatus: "SUBMITTED",
    checklist: createChecklist({
      "meal-nutrition": { checked: true, note: "점심 식사 75% 섭취, 수분 250ml 확인." },
      "emotional-care": { checked: true, note: "회상 대화 20분 진행. 안정적 반응." },
      "cognitive-activity": { checked: true, note: "날짜와 요일 확인 활동 진행." },
      "safety-management": { checked: true, note: "현관, 바닥, 조명 상태 확인." },
      "medication-reminder": { checked: true, note: "복약 시간 알림 및 보호자 공유 메모 확인." },
    }),
    observation: {
      energy: "보통",
      appetite: "좋음",
      mood: "보통",
      communication: "보통",
      bodyTemperature: "36.5",
    },
    meals: {
      "아침 식사": { intake: "0%", water: "", memo: "오전 방문 전 기록 없음" },
      "점심 식사": { intake: "75%", water: "250", memo: "천천히 식사함" },
      "저녁 식사": { intake: "0%", water: "", memo: "방문 시간 외" },
    },
    bowelSleep: {
      bowelCount: "1",
      bowelType: "보통",
      bowelIssue: false,
      sleepHours: "약 6시간",
      nightWake: "1회",
      sleepQuality: "보통",
    },
    handover: {
      observationMemo: "특이사항 없음. 비의료 범위 내에서 돌봄 제공.",
      nextCareMemo: "다음 방문 시 수분 섭취 독려 필요.",
    },
    adminMemo: "",
  },
  {
    id: "record-park-20260712",
    patientId: "patient-park",
    patientName: "박인호",
    patientPhone: "010-1007-3730",
    caregiverId: "caregiver-kwon",
    caregiverName: "권수진",
    caregiverPhone: "010-7851-1852",
    scheduleId: "schedule-park-inho-evening",
    scheduleLabel: "박인호 · 2026.07.12 16:30-18:30 · 인지 활동/복약 알림",
    activePlanVersion: "AI-CARE-20260712-PI-01",
    submittedAt: "2026.07.12 18:42",
    reviewStatus: "ADMIN_REVIEWED",
    checklist: createChecklist({
      "mobility-support": { checked: true, note: "실내 이동 시 문턱 확인." },
      "exercise-assist": { checked: true, note: "가벼운 관절 운동 보조." },
      "cognitive-activity": { checked: true, note: "달력 확인 활동 진행." },
      "medication-reminder": { checked: true, note: "복약 알림만 수행." },
    }),
    observation: {
      energy: "좋음",
      appetite: "보통",
      mood: "좋음",
      communication: "좋음",
      bodyTemperature: "36.4",
    },
    meals: {
      "아침 식사": { intake: "0%", water: "", memo: "방문 시간 외" },
      "점심 식사": { intake: "0%", water: "", memo: "방문 시간 외" },
      "저녁 식사": { intake: "50%", water: "200", memo: "간단한 간식 섭취" },
    },
    bowelSleep: {
      bowelCount: "0",
      bowelType: "",
      bowelIssue: false,
      sleepHours: "약 7시간",
      nightWake: "확인 불가",
      sleepQuality: "좋음",
    },
    handover: {
      observationMemo: "인지 활동 참여도 양호.",
      nextCareMemo: "복약 시간 알림 후 보호자에게 공유 필요.",
    },
    adminMemo: "관리자 확인 완료.",
  },
  {
    id: "record-hwang-20260713",
    patientId: "patient-hwang",
    patientName: "황희수",
    patientPhone: "010-6864-9583",
    caregiverId: "caregiver-han",
    caregiverName: "한옥자",
    caregiverPhone: "010-2000-1001",
    scheduleId: "schedule-hwang-evening",
    scheduleLabel: "황희수 · 2026.07.13 16:00-20:00 · 생활 가사/수면 전 안전 확인",
    activePlanVersion: "AI-CARE-20260713-HH-01",
    submittedAt: "2026.07.13 20:18",
    reviewStatus: "NEEDS_FOLLOW_UP",
    checklist: createChecklist({
      "daily-living": { checked: true, note: "침구 정리와 주변 정돈 완료." },
      "safety-management": { checked: true, note: "낙상 위험 구역 확인." },
      "sleep-care": { checked: true, note: "취침 전 조명과 동선 정리." },
    }),
    observation: {
      energy: "나쁨",
      appetite: "보통",
      mood: "보통",
      communication: "보통",
      bodyTemperature: "36.7",
    },
    meals: {
      "아침 식사": { intake: "0%", water: "", memo: "방문 시간 외" },
      "점심 식사": { intake: "0%", water: "", memo: "방문 시간 외" },
      "저녁 식사": { intake: "50%", water: "180", memo: "피로감 호소" },
    },
    bowelSleep: {
      bowelCount: "1",
      bowelType: "보통",
      bowelIssue: false,
      sleepHours: "약 5시간",
      nightWake: "2회",
      sleepQuality: "나쁨",
    },
    handover: {
      observationMemo: "방문 후반 피로감을 호소함.",
      nextCareMemo: "다음 방문 시 산책보다는 실내 활동 위주 권장.",
    },
    adminMemo: "다음 기록에서 피로도 변화 재확인 필요.",
  },
];

const reviewStatusLabel: Record<AdminReviewStatus, string> = {
  SUBMITTED: "검토 전",
  ADMIN_REVIEWED: "검토 완료",
  NEEDS_FOLLOW_UP: "추가 확인",
};

const reviewStatusClassName: Record<AdminReviewStatus, string> = {
  SUBMITTED: "border-blue-200 bg-blue-50 text-blue-700",
  ADMIN_REVIEWED: "border-green-200 bg-green-50 text-green-700",
  NEEDS_FOLLOW_UP: "border-amber-200 bg-amber-50 text-amber-700",
};

export default function AdminCareRecordsPage() {
  const [records, setRecords] = useState<CareRecord[]>(initialRecords);
  const [selectedRecordId, setSelectedRecordId] = useState(initialRecords[0]?.id ?? "");
  const [selectedPatientId, setSelectedPatientId] = useState("all");
  const [selectedCaregiverId, setSelectedCaregiverId] = useState("all");
  const [selectedReviewStatus, setSelectedReviewStatus] = useState<AdminReviewStatus | "all">("all");
  const [activeTab, setActiveTab] = useState<RecordTab>("checklist");
  const [draft, setDraft] = useState<CareRecord | null>(initialRecords[0] ?? null);
  const [saveMessage, setSaveMessage] = useState("");

  const patientOptions = useMemo(() => uniqueOptions(records, "patientId", "patientName"), [records]);
  const caregiverOptions = useMemo(() => uniqueOptions(records, "caregiverId", "caregiverName"), [records]);

  const filteredRecords = useMemo(() => {
    return records.filter((record) => {
      const patientMatched = selectedPatientId === "all" || record.patientId === selectedPatientId;
      const caregiverMatched = selectedCaregiverId === "all" || record.caregiverId === selectedCaregiverId;
      const reviewMatched = selectedReviewStatus === "all" || record.reviewStatus === selectedReviewStatus;

      return patientMatched && caregiverMatched && reviewMatched;
    });
  }, [records, selectedCaregiverId, selectedPatientId, selectedReviewStatus]);

  const selectedRecord = useMemo(
    () => records.find((record) => record.id === selectedRecordId) ?? filteredRecords[0] ?? null,
    [filteredRecords, records, selectedRecordId]
  );

  useEffect(() => {
    if (!filteredRecords.some((record) => record.id === selectedRecordId)) {
      setSelectedRecordId(filteredRecords[0]?.id ?? "");
    }
  }, [filteredRecords, selectedRecordId]);

  useEffect(() => {
    setDraft(selectedRecord ? cloneRecord(selectedRecord) : null);
    setSaveMessage("");
  }, [selectedRecord]);

  const totalCount = filteredRecords.length;
  const reviewedCount = filteredRecords.filter((record) => record.reviewStatus === "ADMIN_REVIEWED").length;
  const followUpCount = filteredRecords.filter((record) => record.reviewStatus === "NEEDS_FOLLOW_UP").length;
  const submittedCount = filteredRecords.filter((record) => record.reviewStatus === "SUBMITTED").length;
  const completionCount = draft ? Object.values(draft.checklist).filter((item) => item.checked).length : 0;

  function updateDraft(nextDraft: CareRecord) {
    setDraft(nextDraft);
    setSaveMessage("");
  }

  function saveDraft() {
    if (!draft) {
      return;
    }

    setRecords((current) => current.map((record) => (record.id === draft.id ? cloneRecord(draft) : record)));

    if (typeof window !== "undefined") {
      const nextRecords = records.map((record) => (record.id === draft.id ? cloneRecord(draft) : record));
      window.localStorage.setItem(storageKey, JSON.stringify(nextRecords));
    }

    setSaveMessage("관리자 수정사항이 임시 저장되었습니다. 백엔드 연동 시 PATCH /api/admin/care-records/{id}로 교체하면 됩니다.");
  }

  return (
    <>
      <section className="mb-5 rounded-2xl border border-blue-300 bg-blue-50 px-5 py-3 text-sm font-semibold text-slate-700">
        <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1f3b2d] text-xs text-white">i</span>
        관리자 뷰 · 간병인이 작성한 비의료 돌봄 기록을 조회하고 필요한 경우 수정할 수 있습니다.
      </section>

      <header className="mb-5">
        <h1 className="text-2xl font-bold text-slate-900">돌봄 기록</h1>
        <p className="mt-2 text-sm text-slate-500">
          환자와 간병인별 돌봄 기록을 확인하고, 관리자 검토 상태와 기록 내용을 수정합니다.
        </p>
      </header>

      <section className="mb-4 grid gap-3 md:grid-cols-4">
        <SummaryCard title="조회 기록" value={`${totalCount}건`} helper="필터 기준" />
        <SummaryCard title="검토 전" value={`${submittedCount}건`} helper="관리자 확인 필요" tone="blue" />
        <SummaryCard title="추가 확인" value={`${followUpCount}건`} helper="후속 조치 필요" tone="amber" />
        <SummaryCard title="검토 완료" value={`${reviewedCount}건`} helper="관리자 확인 완료" tone="green" />
      </section>

      <section className="mb-5 rounded-2xl border border-[#ead7c8] bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-3">
          <FilterSelect label="환자" value={selectedPatientId} onChange={setSelectedPatientId} options={patientOptions} />
          <FilterSelect label="간병인" value={selectedCaregiverId} onChange={setSelectedCaregiverId} options={caregiverOptions} />
          <label className="block">
            <span className="text-xs font-bold text-slate-500">검토 상태</span>
            <select
              value={selectedReviewStatus}
              onChange={(event) => setSelectedReviewStatus(event.target.value as AdminReviewStatus | "all")}
              className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
            >
              <option value="all">전체</option>
              <option value="SUBMITTED">검토 전</option>
              <option value="NEEDS_FOLLOW_UP">추가 확인</option>
              <option value="ADMIN_REVIEWED">검토 완료</option>
            </select>
          </label>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[360px_1fr]">
        <aside className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="border-b border-[#ead7c8] px-5 py-4">
            <h2 className="font-bold text-slate-900">기록 목록</h2>
            <p className="mt-1 text-sm text-slate-400">환자 · 간병인 · 제출 시간 기준</p>
          </div>

          <div className="max-h-[720px] overflow-y-auto p-3">
            {filteredRecords.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[#ead7c8] py-10 text-center text-sm text-slate-400">
                조건에 맞는 돌봄 기록이 없습니다.
              </p>
            ) : (
              filteredRecords.map((record) => {
                const checkedCount = Object.values(record.checklist).filter((item) => item.checked).length;

                return (
                  <button
                    key={record.id}
                    type="button"
                    onClick={() => setSelectedRecordId(record.id)}
                    className={`mb-3 w-full rounded-2xl border p-4 text-left transition hover:border-[#b85c3d] ${
                      selectedRecordId === record.id ? "border-[#b85c3d] bg-[#fffaf6]" : "border-[#ead7c8] bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-slate-900">{record.patientName}</p>
                        <p className="mt-1 text-xs text-slate-500">간병인 {record.caregiverName}</p>
                      </div>
                      <span className={`rounded-md border px-2 py-1 text-xs font-bold ${reviewStatusClassName[record.reviewStatus]}`}>
                        {reviewStatusLabel[record.reviewStatus]}
                      </span>
                    </div>
                    <p className="mt-3 text-xs leading-5 text-slate-400">{record.scheduleLabel}</p>
                    <div className="mt-3 flex items-center justify-between text-xs font-semibold text-slate-500">
                      <span>{record.submittedAt}</span>
                      <span>{checkedCount}/{careCategories.length} 수행</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {draft ? (
          <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900">{draft.patientName} 돌봄 기록</h2>
                  <span className={`rounded-md border px-2 py-1 text-xs font-bold ${reviewStatusClassName[draft.reviewStatus]}`}>
                    {reviewStatusLabel[draft.reviewStatus]}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-500">
                  간병인 {draft.caregiverName} ({draft.caregiverPhone}) · 제출 {draft.submittedAt}
                </p>
                <p className="mt-1 text-sm text-slate-400">{draft.scheduleLabel}</p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  value={draft.reviewStatus}
                  onChange={(event) => updateDraft({ ...draft, reviewStatus: event.target.value as AdminReviewStatus })}
                  className="rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none"
                >
                  <option value="SUBMITTED">검토 전</option>
                  <option value="NEEDS_FOLLOW_UP">추가 확인</option>
                  <option value="ADMIN_REVIEWED">검토 완료</option>
                </select>
                <button
                  type="button"
                  onClick={saveDraft}
                  className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
                >
                  수정사항 저장
                </button>
              </div>
            </div>

            <div className="mb-5 grid gap-3 md:grid-cols-3">
              <InfoBox label="환자 연락처" value={draft.patientPhone} />
              <InfoBox label="활성 AI 계획" value={draft.activePlanVersion} />
              <InfoBox label="수행 카테고리" value={`${completionCount}/${careCategories.length}개`} />
            </div>

            <label className="mb-5 block">
              <span className="text-sm font-bold text-slate-700">관리자 메모</span>
              <textarea
                value={draft.adminMemo}
                onChange={(event) => updateDraft({ ...draft, adminMemo: event.target.value })}
                rows={3}
                placeholder="검토 의견, 보호자 문의 대응, 추가 확인 필요 사항을 입력하세요."
                className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm leading-6 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
              />
            </label>

            {saveMessage && (
              <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                {saveMessage}
              </p>
            )}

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

            {activeTab === "checklist" && <ChecklistTab record={draft} onChange={updateDraft} />}
            {activeTab === "observation" && <ObservationTab record={draft} onChange={updateDraft} />}
            {activeTab === "meal" && <MealTab record={draft} onChange={updateDraft} />}
            {activeTab === "bowel-sleep" && <BowelSleepTab record={draft} onChange={updateDraft} />}
            {activeTab === "handover" && <HandoverTab record={draft} onChange={updateDraft} />}
          </section>
        ) : (
          <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-10 text-center text-sm text-slate-400">
            선택 가능한 돌봄 기록이 없습니다.
          </section>
        )}
      </section>
    </>
  );
}

function ChecklistTab({ record, onChange }: { record: CareRecord; onChange: (record: CareRecord) => void }) {
  function updateChecklist(categoryId: string, nextValue: { checked?: boolean; note?: string }) {
    const current = record.checklist[categoryId] ?? { checked: false, note: "" };

    onChange({
      ...record,
      checklist: {
        ...record.checklist,
        [categoryId]: {
          checked: nextValue.checked ?? current.checked,
          note: nextValue.note ?? current.note,
        },
      },
    });
  }

  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="font-bold text-slate-900">10개 카테고리별 수행 기록</h3>
        <span className="text-xs text-slate-400">관리자가 체크 여부와 수행 메모를 수정할 수 있습니다.</span>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        {careCategories.map((category) => {
          const item = record.checklist[category.id] ?? { checked: false, note: "" };

          return (
            <article key={category.id} className="rounded-2xl border border-[#ead7c8] p-4">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(event) => updateChecklist(category.id, { checked: event.target.checked })}
                  className="mt-1 h-4 w-4 rounded border-[#ddcdbd]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg">{category.icon}</span>
                    <h4 className="font-bold text-slate-900">{category.title}</h4>
                    <span className={`rounded-md border px-2 py-1 text-xs font-bold ${category.tone}`}>{category.code}</span>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-slate-400">{category.description}</p>
                </div>
              </label>
              <textarea
                value={item.note}
                onChange={(event) => updateChecklist(category.id, { note: event.target.value })}
                rows={3}
                placeholder="수행 내용 수정"
                className="mt-3 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm leading-6 outline-none focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
              />
            </article>
          );
        })}
      </div>
    </section>
  );
}

function ObservationTab({ record, onChange }: { record: CareRecord; onChange: (record: CareRecord) => void }) {
  return (
    <section className="grid gap-5 lg:grid-cols-2">
      {(
        [
          ["energy", "활력"],
          ["appetite", "식욕"],
          ["mood", "기분"],
          ["communication", "의사소통"],
        ] as [keyof CareRecord["observation"], string][]
      ).map(([key, label]) => (
        <div key={key}>
          <p className="mb-2 text-sm font-bold text-slate-700">{label}</p>
          <SegmentedButtons
            value={record.observation[key] as Quality}
            options={qualityOptions}
            onChange={(value) => onChange({ ...record, observation: { ...record.observation, [key]: value } })}
          />
        </div>
      ))}
      <label className="block max-w-xs">
        <span className="text-sm font-bold text-slate-700">체온 (비접촉 체온계)</span>
        <input
          value={record.observation.bodyTemperature}
          onChange={(event) => onChange({ ...record, observation: { ...record.observation, bodyTemperature: event.target.value } })}
          placeholder="36.5"
          className="mt-2 w-full rounded-xl border border-[#ddcdbd] px-4 py-3 text-sm outline-none focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
        />
      </label>
    </section>
  );
}

function MealTab({ record, onChange }: { record: CareRecord; onChange: (record: CareRecord) => void }) {
  return (
    <section className="space-y-5">
      {mealSections.map((section) => {
        const meal = record.meals[section];

        return (
          <article key={section} className="rounded-2xl border border-[#ead7c8]">
            <h3 className="border-b border-[#ead7c8] px-4 py-3 font-bold text-slate-900">{section}</h3>
            <div className="grid gap-4 p-4 xl:grid-cols-[1fr_1fr_1.4fr]">
              <div>
                <p className="mb-2 text-xs font-bold text-slate-400">섭취량</p>
                <SegmentedButtons
                  value={meal.intake}
                  options={mealPercentOptions}
                  onChange={(value) => onChange({ ...record, meals: { ...record.meals, [section]: { ...meal, intake: value } } })}
                />
              </div>
              <label className="block">
                <span className="text-xs font-bold text-slate-400">수분 (ml)</span>
                <input
                  value={meal.water}
                  onChange={(event) => onChange({ ...record, meals: { ...record.meals, [section]: { ...meal, water: event.target.value } } })}
                  className="mt-2 w-full rounded-xl border border-[#ddcdbd] px-4 py-3 text-sm outline-none focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-slate-400">메모</span>
                <input
                  value={meal.memo}
                  onChange={(event) => onChange({ ...record, meals: { ...record.meals, [section]: { ...meal, memo: event.target.value } } })}
                  className="mt-2 w-full rounded-xl border border-[#ddcdbd] px-4 py-3 text-sm outline-none focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
                />
              </label>
            </div>
          </article>
        );
      })}
    </section>
  );
}

function BowelSleepTab({ record, onChange }: { record: CareRecord; onChange: (record: CareRecord) => void }) {
  return (
    <section className="space-y-5">
      <article className="rounded-2xl border border-[#ead7c8]">
        <h3 className="border-b border-[#ead7c8] px-4 py-3 font-bold text-slate-900">배변 기록</h3>
        <div className="grid gap-4 p-4 md:grid-cols-[1fr_1fr_1fr]">
          <TextInput label="횟수" value={record.bowelSleep.bowelCount} onChange={(value) => onChange({ ...record, bowelSleep: { ...record.bowelSleep, bowelCount: value } })} />
          <TextInput label="형태" value={record.bowelSleep.bowelType} onChange={(value) => onChange({ ...record, bowelSleep: { ...record.bowelSleep, bowelType: value } })} />
          <label className="flex items-center gap-2 pt-7 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={record.bowelSleep.bowelIssue}
              onChange={(event) => onChange({ ...record, bowelSleep: { ...record.bowelSleep, bowelIssue: event.target.checked } })}
              className="h-4 w-4 rounded border-[#ddcdbd]"
            />
            이상 있음
          </label>
        </div>
      </article>

      <article className="rounded-2xl border border-[#ead7c8]">
        <h3 className="border-b border-[#ead7c8] px-4 py-3 font-bold text-slate-900">수면 기록 (전일)</h3>
        <div className="grid gap-4 p-4 md:grid-cols-[1fr_1fr_1fr]">
          <TextInput label="수면 시간" value={record.bowelSleep.sleepHours} onChange={(value) => onChange({ ...record, bowelSleep: { ...record.bowelSleep, sleepHours: value } })} />
          <TextInput label="야간 각성" value={record.bowelSleep.nightWake} onChange={(value) => onChange({ ...record, bowelSleep: { ...record.bowelSleep, nightWake: value } })} />
          <div>
            <p className="mb-2 text-xs font-bold text-slate-400">수면의 질</p>
            <SegmentedButtons
              value={record.bowelSleep.sleepQuality}
              options={qualityOptions}
              onChange={(value) => onChange({ ...record, bowelSleep: { ...record.bowelSleep, sleepQuality: value } })}
            />
          </div>
        </div>
      </article>
    </section>
  );
}

function HandoverTab({ record, onChange }: { record: CareRecord; onChange: (record: CareRecord) => void }) {
  return (
    <section className="space-y-5">
      <TextArea
        label="관찰 및 특이사항"
        value={record.handover.observationMemo}
        placeholder="관찰된 사실만 기록합니다. 의료 판단 표현은 제외합니다."
        onChange={(value) => onChange({ ...record, handover: { ...record.handover, observationMemo: value } })}
      />
      <div className="rounded-2xl bg-[#738178] px-5 py-4 text-white">
        <p className="font-bold">다음 케어기버를 위한 인수인계 메모</p>
        <p className="mt-2 text-sm opacity-90">다음 방문자가 알아야 할 사항입니다. 수정 후 저장하면 관리자 기준 검토본으로 반영됩니다.</p>
      </div>
      <TextArea
        label="인수인계 메모"
        value={record.handover.nextCareMemo}
        placeholder="예: 다음 방문 시 수분 섭취 확인 필요"
        onChange={(value) => onChange({ ...record, handover: { ...record.handover, nextCareMemo: value } })}
      />
      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm leading-6 text-amber-800">
        <strong>비의료 재가 돌봄 기록</strong>
        <p className="mt-1">진단·처방·약물 투여 판단 등 의료 행위에 해당하는 내용은 기록하지 않습니다. 관찰된 사실과 수행 내용만 관리합니다.</p>
      </div>
    </section>
  );
}

function SummaryCard({ title, value, helper, tone = "default" }: { title: string; value: string; helper: string; tone?: "default" | "blue" | "amber" | "green" }) {
  const toneClassName = {
    default: "border-[#ead7c8] bg-white text-slate-900",
    blue: "border-blue-200 bg-blue-50 text-blue-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
    green: "border-green-200 bg-green-50 text-green-700",
  }[tone];

  return (
    <article className={`rounded-2xl border p-4 shadow-sm ${toneClassName}`}>
      <p className="text-xs font-bold text-slate-500">{title}</p>
      <p className="mt-2 text-2xl font-black">{value}</p>
      <p className="mt-1 text-xs font-semibold opacity-80">{helper}</p>
    </article>
  );
}

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { id: string; label: string }[] }) {
  return (
    <label className="block">
      <span className="text-xs font-bold text-slate-500">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
      >
        <option value="all">전체</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-3">
      <p className="text-xs font-bold text-slate-400">{label}</p>
      <p className="mt-1 truncate text-sm font-bold text-slate-800">{value}</p>
    </div>
  );
}

function SegmentedButtons<T extends string>({ value, options, onChange }: { value: T; options: readonly T[]; onChange: (value: T) => void }) {
  return (
    <div className="inline-flex overflow-hidden rounded-xl border border-[#ddcdbd]">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(option)}
          className={`min-w-16 border-r border-[#ddcdbd] px-4 py-2 text-sm font-semibold transition last:border-r-0 ${
            value === option ? "bg-[#1f3b2d] text-white" : "bg-white text-slate-600 hover:bg-[#fffaf6]"
          }`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function TextInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="text-xs font-bold text-slate-400">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-xl border border-[#ddcdbd] px-4 py-3 text-sm outline-none focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
      />
    </label>
  );
}

function TextArea({ label, value, placeholder, onChange }: { label: string; value: string; placeholder: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="text-sm font-bold text-slate-700">{label}</span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={5}
        placeholder={placeholder}
        className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm leading-6 outline-none focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
      />
    </label>
  );
}

function createChecklist(overrides: Partial<Record<string, { checked: boolean; note: string }>> = {}) {
  return careCategories.reduce<Record<string, { checked: boolean; note: string }>>((result, category) => {
    result[category.id] = overrides[category.id] ?? { checked: false, note: "" };
    return result;
  }, {});
}

function uniqueOptions(records: CareRecord[], idKey: "patientId" | "caregiverId", labelKey: "patientName" | "caregiverName") {
  const optionMap = new Map<string, string>();
  records.forEach((record) => {
    optionMap.set(record[idKey], record[labelKey]);
  });

  return Array.from(optionMap.entries()).map(([id, label]) => ({ id, label }));
}

function cloneRecord(record: CareRecord): CareRecord {
  return JSON.parse(JSON.stringify(record)) as CareRecord;
}
