"use client";

import { useEffect, useMemo, useState } from "react";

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

type AdminCareRecord = {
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
  lastAdminNotificationAt?: string;
};

type SelectOption = {
  value: string;
  label: string;
  helper?: string;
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
const storageKey = "careadvisor:admin:care-records:v2";
const notificationStorageKey = "careadvisor:admin:care-record-notifications:v1";

const initialRecords: AdminCareRecord[] = [
  {
    id: "record-song-20260712-kwon",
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
    id: "record-song-20260717-kwon",
    patientId: "patient-song",
    patientName: "송영수",
    patientPhone: "010-2244-7873",
    caregiverId: "caregiver-kwon",
    caregiverName: "권수진",
    caregiverPhone: "010-7851-1852",
    scheduleId: "schedule-song-followup",
    scheduleLabel: "송영수 · 2026.07.17 13:00-16:00 · 보호자 요청 확인/인지 활동",
    activePlanVersion: "AI-CARE-20260717-SY-01",
    submittedAt: "2026.07.17 16:04",
    checklist: createChecklist({
      "emotional-care": { checked: true, note: "음악 감상과 회상 대화 진행." },
      "cognitive-activity": { checked: true, note: "간단한 달력 확인 활동 진행." },
      "safety-management": { checked: true, note: "방문 종료 전 문단속 확인." },
    }),
    observation: {
      energy: "보통",
      appetite: "보통",
      mood: "좋음",
      communication: "보통",
      bodyTemperature: "36.4",
    },
    meals: {
      "아침 식사": { intake: "0%", water: "", memo: "방문 시간 외" },
      "점심 식사": { intake: "50%", water: "200", memo: "식사 속도 느림" },
      "저녁 식사": { intake: "0%", water: "", memo: "방문 시간 외" },
    },
    bowelSleep: {
      bowelCount: "0",
      bowelType: "",
      bowelIssue: false,
      sleepHours: "약 6시간",
      nightWake: "확인 불가",
      sleepQuality: "보통",
    },
    handover: {
      observationMemo: "반복 질문이 있었지만 안정적으로 반응함.",
      nextCareMemo: "다음 방문 시 산책은 짧게 진행 권장.",
    },
    adminMemo: "",
  },
  {
    id: "record-park-20260712-kwon",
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
    id: "record-hwang-20260713-han",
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

export default function AdminCareRecordsPage() {
  const [records, setRecords] = useState<AdminCareRecord[]>(initialRecords);
  const [selectedPatientId, setSelectedPatientId] = useState(initialRecords[0]?.patientId ?? "");
  const [selectedCaregiverId, setSelectedCaregiverId] = useState(initialRecords[0]?.caregiverId ?? "");
  const [selectedRecordId, setSelectedRecordId] = useState(initialRecords[0]?.id ?? "");
  const [activeTab, setActiveTab] = useState<RecordTab>("checklist");
  const [noticeMessage, setNoticeMessage] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    try {
      const stored = window.localStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored) as AdminCareRecord[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setRecords(parsed);
          setSelectedPatientId(parsed[0].patientId);
          setSelectedCaregiverId(parsed[0].caregiverId);
          setSelectedRecordId(parsed[0].id);
        }
      }
    } catch {
      // 손상된 임시 데이터는 무시합니다.
    }
  }, []);

  const patientOptions = useMemo<SelectOption[]>(() => {
    return uniqueOptions(records, "patientId", "patientName", "patientPhone");
  }, [records]);

  const caregiverOptions = useMemo<SelectOption[]>(() => {
    const patientRecords = records.filter((record) => record.patientId === selectedPatientId);
    return uniqueOptions(patientRecords, "caregiverId", "caregiverName", "caregiverPhone");
  }, [records, selectedPatientId]);

  const availableRecords = useMemo(() => {
    return records
      .filter((record) => record.patientId === selectedPatientId && record.caregiverId === selectedCaregiverId)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }, [records, selectedCaregiverId, selectedPatientId]);

  const selectedRecord = useMemo(() => {
    return availableRecords.find((record) => record.id === selectedRecordId) ?? availableRecords[0] ?? null;
  }, [availableRecords, selectedRecordId]);

  useEffect(() => {
    const firstCaregiver = caregiverOptions[0]?.value ?? "";
    if (!caregiverOptions.some((option) => option.value === selectedCaregiverId)) {
      setSelectedCaregiverId(firstCaregiver);
    }
  }, [caregiverOptions, selectedCaregiverId]);

  useEffect(() => {
    if (!availableRecords.some((record) => record.id === selectedRecordId)) {
      setSelectedRecordId(availableRecords[0]?.id ?? "");
    }
  }, [availableRecords, selectedRecordId]);

  function handlePatientChange(patientId: string) {
    const nextCaregiver = records.find((record) => record.patientId === patientId)?.caregiverId ?? "";
    const nextRecord = records.find((record) => record.patientId === patientId && record.caregiverId === nextCaregiver);

    setSelectedPatientId(patientId);
    setSelectedCaregiverId(nextCaregiver);
    setSelectedRecordId(nextRecord?.id ?? "");
    setNoticeMessage("");
  }

  function updateRecord(nextRecord: AdminCareRecord, reason: string) {
    const notificationTime = formatNow();
    const updatedRecord = {
      ...nextRecord,
      lastAdminNotificationAt: notificationTime,
    };

    const nextRecords = records.map((record) => (record.id === updatedRecord.id ? updatedRecord : record));
    setRecords(nextRecords);
    setNoticeMessage(`${updatedRecord.patientName} 기록 수정 알림이 ${updatedRecord.caregiverName} 간병인에게 전송되었습니다.`);

    if (typeof window !== "undefined") {
      window.localStorage.setItem(storageKey, JSON.stringify(nextRecords));
      appendNotification({
        recordId: updatedRecord.id,
        patientName: updatedRecord.patientName,
        caregiverName: updatedRecord.caregiverName,
        reason,
        sentAt: notificationTime,
      });
    }
  }

  return (
    <>
      <section className="mb-5 rounded-2xl border border-blue-300 bg-blue-50 px-5 py-3 text-sm font-semibold text-slate-700">
        <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1f3b2d] text-xs text-white">i</span>
        관리자 뷰 · 간병인이 작성한 비의료 돌봄 기록을 환자와 간병인 기준으로 조회하고 수정 알림을 전송합니다.
      </section>

      <header className="mb-5">
        <h1 className="text-2xl font-bold text-slate-900">돌봄 기록</h1>
        <p className="mt-2 text-sm text-slate-500">
          환자를 선택하면 돌봄 기록이 존재하는 간병인만 표시됩니다. 수정 내용은 별도 저장 버튼 없이 알림으로 전송됩니다.
        </p>
      </header>

      <section className="mb-5 rounded-2xl border border-[#ead7c8] bg-white p-4 shadow-sm">
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr_1.4fr]">
          <FilterSelect
            label="환자"
            value={selectedPatientId}
            onChange={handlePatientChange}
            options={patientOptions}
          />
          <FilterSelect
            label="간병인"
            value={selectedCaregiverId}
            onChange={(value) => {
              const nextRecord = records.find((record) => record.patientId === selectedPatientId && record.caregiverId === value);
              setSelectedCaregiverId(value);
              setSelectedRecordId(nextRecord?.id ?? "");
              setNoticeMessage("");
            }}
            options={caregiverOptions}
            disabled={!selectedPatientId || caregiverOptions.length === 0}
          />
          <FilterSelect
            label="기록"
            value={selectedRecord?.id ?? ""}
            onChange={(value) => {
              setSelectedRecordId(value);
              setNoticeMessage("");
            }}
            options={availableRecords.map((record) => ({
              value: record.id,
              label: record.submittedAt,
              helper: record.scheduleLabel,
            }))}
            disabled={availableRecords.length === 0}
          />
        </div>
      </section>

      {noticeMessage && (
        <section className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-700">
          {noticeMessage}
        </section>
      )}

      {selectedRecord ? (
        <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">{selectedRecord.patientName} 돌봄 기록</h2>
              <p className="mt-2 text-sm text-slate-500">
                간병인 {selectedRecord.caregiverName} ({selectedRecord.caregiverPhone}) · 제출 {selectedRecord.submittedAt}
              </p>
              <p className="mt-1 text-sm text-slate-400">{selectedRecord.scheduleLabel}</p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-blue-600">
                환자 연락처 {selectedRecord.patientPhone}
              </span>
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-emerald-700">
                활성 AI 계획 {selectedRecord.activePlanVersion}
              </span>
              {selectedRecord.lastAdminNotificationAt && (
                <span className="rounded-md border border-[#ead7c8] bg-[#fffaf6] px-2 py-1 text-slate-500">
                  최근 알림 {selectedRecord.lastAdminNotificationAt}
                </span>
              )}
            </div>
          </div>

          <label className="mb-5 block">
            <span className="text-sm font-bold text-slate-700">관리자 메모</span>
            <textarea
              value={selectedRecord.adminMemo}
              onChange={(event) => updateRecord({ ...selectedRecord, adminMemo: event.target.value }, "관리자 메모 수정")}
              rows={3}
              placeholder="보호자 문의 대응, 추가 확인 필요 사항을 입력하세요. 입력 시 알림 전송 상태로 처리됩니다."
              className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm leading-6 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
            />
          </label>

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

          {activeTab === "checklist" && <ChecklistTab record={selectedRecord} onChange={updateRecord} />}
          {activeTab === "observation" && <ObservationTab record={selectedRecord} onChange={updateRecord} />}
          {activeTab === "meal" && <MealTab record={selectedRecord} onChange={updateRecord} />}
          {activeTab === "bowel-sleep" && <BowelSleepTab record={selectedRecord} onChange={updateRecord} />}
          {activeTab === "handover" && <HandoverTab record={selectedRecord} onChange={updateRecord} />}
        </section>
      ) : (
        <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-10 text-center text-sm text-slate-400">
          선택 가능한 돌봄 기록이 없습니다.
        </section>
      )}
    </>
  );
}

function ChecklistTab({
  record,
  onChange,
}: {
  record: AdminCareRecord;
  onChange: (record: AdminCareRecord, reason: string) => void;
}) {
  function updateChecklist(categoryId: string, nextValue: { checked?: boolean; note?: string }) {
    const current = record.checklist[categoryId] ?? { checked: false, note: "" };

    onChange(
      {
        ...record,
        checklist: {
          ...record.checklist,
          [categoryId]: {
            checked: nextValue.checked ?? current.checked,
            note: nextValue.note ?? current.note,
          },
        },
      },
      "돌봄 체크리스트 수정"
    );
  }

  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="font-bold text-slate-900">10개 카테고리별 수행 기록</h3>
        <span className="text-xs text-slate-400">관리자 수정 시 간병인에게 알림이 전송됩니다.</span>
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

function ObservationTab({
  record,
  onChange,
}: {
  record: AdminCareRecord;
  onChange: (record: AdminCareRecord, reason: string) => void;
}) {
  return (
    <section className="grid gap-5 lg:grid-cols-2">
      {(
        [
          ["energy", "활력"],
          ["appetite", "식욕"],
          ["mood", "기분"],
          ["communication", "의사소통"],
        ] as [keyof AdminCareRecord["observation"], string][]
      ).map(([key, label]) => (
        <div key={key}>
          <p className="mb-2 text-sm font-bold text-slate-700">{label}</p>
          <SegmentedButtons
            value={record.observation[key] as Quality}
            options={qualityOptions}
            onChange={(value) =>
              onChange(
                {
                  ...record,
                  observation: { ...record.observation, [key]: value },
                },
                "전반적 관찰 수정"
              )
            }
          />
        </div>
      ))}
      <label className="block">
        <span className="text-sm font-bold text-slate-700">체온 (비접촉 체온계)</span>
        <input
          value={record.observation.bodyTemperature}
          onChange={(event) =>
            onChange(
              {
                ...record,
                observation: { ...record.observation, bodyTemperature: event.target.value },
              },
              "체온 기록 수정"
            )
          }
          placeholder="36.5"
          className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
        />
      </label>
    </section>
  );
}

function MealTab({
  record,
  onChange,
}: {
  record: AdminCareRecord;
  onChange: (record: AdminCareRecord, reason: string) => void;
}) {
  function updateMeal(section: string, key: "intake" | "water" | "memo", value: string) {
    onChange(
      {
        ...record,
        meals: {
          ...record.meals,
          [section]: {
            ...record.meals[section],
            [key]: value,
          },
        },
      },
      "식사/영양 기록 수정"
    );
  }

  return (
    <section className="space-y-4">
      {mealSections.map((section) => {
        const meal = record.meals[section];

        return (
          <article key={section} className="rounded-2xl border border-[#ead7c8]">
            <div className="border-b border-[#ead7c8] px-4 py-3 font-bold text-slate-900">{section}</div>
            <div className="grid gap-4 p-4 lg:grid-cols-[1fr_1fr_1.4fr]">
              <div>
                <p className="mb-2 text-xs font-bold text-slate-400">섭취량</p>
                <SegmentedButtons
                  value={meal.intake}
                  options={mealPercentOptions}
                  onChange={(value) => updateMeal(section, "intake", value)}
                />
              </div>
              <label className="block">
                <span className="text-xs font-bold text-slate-400">수분 (ml)</span>
                <input
                  value={meal.water}
                  onChange={(event) => updateMeal(section, "water", event.target.value)}
                  className="mt-2 w-full rounded-xl border border-[#ddcdbd] px-4 py-3 text-sm outline-none focus:border-[#b85c3d]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-slate-400">메모</span>
                <input
                  value={meal.memo}
                  onChange={(event) => updateMeal(section, "memo", event.target.value)}
                  className="mt-2 w-full rounded-xl border border-[#ddcdbd] px-4 py-3 text-sm outline-none focus:border-[#b85c3d]"
                />
              </label>
            </div>
          </article>
        );
      })}
    </section>
  );
}

function BowelSleepTab({
  record,
  onChange,
}: {
  record: AdminCareRecord;
  onChange: (record: AdminCareRecord, reason: string) => void;
}) {
  function updateBowelSleep(key: keyof AdminCareRecord["bowelSleep"], value: string | boolean) {
    onChange(
      {
        ...record,
        bowelSleep: {
          ...record.bowelSleep,
          [key]: value,
        },
      },
      "배변/수면 기록 수정"
    );
  }

  return (
    <section className="space-y-4">
      <article className="rounded-2xl border border-[#ead7c8]">
        <div className="border-b border-[#ead7c8] px-4 py-3 font-bold text-slate-900">배변 기록</div>
        <div className="grid gap-4 p-4 lg:grid-cols-[1fr_1fr_auto]">
          <InputField label="횟수" value={record.bowelSleep.bowelCount} onChange={(value) => updateBowelSleep("bowelCount", value)} />
          <InputField label="형태" value={record.bowelSleep.bowelType} onChange={(value) => updateBowelSleep("bowelType", value)} />
          <label className="flex items-center gap-2 pt-7 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={record.bowelSleep.bowelIssue}
              onChange={(event) => updateBowelSleep("bowelIssue", event.target.checked)}
              className="h-4 w-4 rounded border-[#ddcdbd]"
            />
            이상 있음
          </label>
        </div>
      </article>

      <article className="rounded-2xl border border-[#ead7c8]">
        <div className="border-b border-[#ead7c8] px-4 py-3 font-bold text-slate-900">수면 기록 (전일)</div>
        <div className="grid gap-4 p-4 lg:grid-cols-3">
          <InputField label="수면 시간" value={record.bowelSleep.sleepHours} onChange={(value) => updateBowelSleep("sleepHours", value)} />
          <InputField label="야간 각성" value={record.bowelSleep.nightWake} onChange={(value) => updateBowelSleep("nightWake", value)} />
          <div>
            <p className="mb-2 text-xs font-bold text-slate-400">수면의 질</p>
            <SegmentedButtons
              value={record.bowelSleep.sleepQuality}
              options={qualityOptions}
              onChange={(value) => updateBowelSleep("sleepQuality", value)}
            />
          </div>
        </div>
      </article>
    </section>
  );
}

function HandoverTab({
  record,
  onChange,
}: {
  record: AdminCareRecord;
  onChange: (record: AdminCareRecord, reason: string) => void;
}) {
  return (
    <section className="space-y-5">
      <TextareaField
        label="관찰 및 특이사항"
        value={record.handover.observationMemo}
        onChange={(value) =>
          onChange(
            {
              ...record,
              handover: { ...record.handover, observationMemo: value },
            },
            "관찰 및 특이사항 수정"
          )
        }
      />
      <TextareaField
        label="다음 케어기버를 위한 인수인계 메모"
        value={record.handover.nextCareMemo}
        onChange={(value) =>
          onChange(
            {
              ...record,
              handover: { ...record.handover, nextCareMemo: value },
            },
            "인수인계 메모 수정"
          )
        }
      />
      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">
        비의료 재가 돌봄 기록입니다. 진단/처방/약물 투여 판단 등 의료 행위에 해당하는 표현은 기록하지 않습니다.
      </div>
    </section>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  disabled?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-xs font-bold text-slate-500">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20 disabled:bg-slate-50 disabled:text-slate-400"
      >
        {options.length === 0 ? (
          <option value="">기록 없음</option>
        ) : (
          options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.helper ? `${option.label} · ${option.helper}` : option.label}
            </option>
          ))
        )}
      </select>
    </label>
  );
}

function SegmentedButtons<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="inline-flex overflow-hidden rounded-xl border border-[#ddcdbd]">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(option)}
          className={`border-r border-[#ddcdbd] px-4 py-2 text-sm font-semibold last:border-r-0 ${
            value === option ? "bg-[#1f3b2d] text-white" : "bg-white text-slate-600 hover:bg-[#fffaf6]"
          }`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function InputField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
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

function TextareaField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="text-sm font-bold text-slate-700">{label}</span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={5}
        className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm leading-6 outline-none focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
      />
    </label>
  );
}

function createChecklist(values: Partial<Record<string, { checked: boolean; note: string }>>) {
  return careCategories.reduce<Record<string, { checked: boolean; note: string }>>((result, category) => {
    result[category.id] = values[category.id] ?? { checked: false, note: "" };
    return result;
  }, {});
}

function uniqueOptions(
  records: AdminCareRecord[],
  valueKey: "patientId" | "caregiverId",
  labelKey: "patientName" | "caregiverName",
  helperKey: "patientPhone" | "caregiverPhone"
): SelectOption[] {
  const map = new Map<string, SelectOption>();

  records.forEach((record) => {
    const value = record[valueKey];
    if (!map.has(value)) {
      map.set(value, {
        value,
        label: record[labelKey],
        helper: record[helperKey],
      });
    }
  });

  return Array.from(map.values());
}

function appendNotification(notification: {
  recordId: string;
  patientName: string;
  caregiverName: string;
  reason: string;
  sentAt: string;
}) {
  try {
    const previous = window.localStorage.getItem(notificationStorageKey);
    const parsed = previous ? JSON.parse(previous) : [];
    const notifications = Array.isArray(parsed) ? parsed : [];
    window.localStorage.setItem(notificationStorageKey, JSON.stringify([notification, ...notifications]));
  } catch {
    window.localStorage.setItem(notificationStorageKey, JSON.stringify([notification]));
  }
}

function formatNow() {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}
