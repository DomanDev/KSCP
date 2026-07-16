"use client";

import { useMemo, useState } from "react";

type ChecklistStatus = "PENDING" | "DONE";

type ChecklistItem = {
  id: string;
  time: string;
  category: string;
  categoryCode: string;
  categoryTone: string;
  title: string;
  description: string;
  status: ChecklistStatus;
  completedBy?: string;
  completedAt?: string;
};

type ActiveCareChecklist = {
  id: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  caregiverId: string;
  caregiverName: string;
  caregiverPhone: string;
  planVersion: string;
  generatedAt: string;
  scheduleDate: string;
  scheduleTime: string;
  items: ChecklistItem[];
};

const checklists: ActiveCareChecklist[] = [
  {
    id: "checklist-hwang-20260716",
    patientId: "patient-hwang",
    patientName: "황희수",
    patientPhone: "01068649583",
    caregiverId: "caregiver-han",
    caregiverName: "한옥자",
    caregiverPhone: "010-2000-1001",
    planVersion: "AI-CARE-20260716-HH-01",
    generatedAt: "2026.07.16 06:30",
    scheduleDate: "2026-07-16",
    scheduleTime: "07:00 - 21:30",
    items: [
      {
        id: "hh-1",
        time: "07:00–08:00",
        category: "신체 돌봄",
        categoryCode: "PC",
        categoryTone: "border-pink-200 bg-pink-50 text-pink-600",
        title: "세면 보조",
        description: "세면 보조 · 비의료 범위",
        status: "DONE",
        completedBy: "한옥자",
        completedAt: "08:02",
      },
      {
        id: "hh-2",
        time: "08:00–08:30",
        category: "식사 · 영양",
        categoryCode: "NC",
        categoryTone: "border-amber-200 bg-amber-50 text-amber-600",
        title: "수분 섭취 관찰",
        description: "수분 섭취 관찰 보조 · 비의료 범위",
        status: "DONE",
        completedBy: "한옥자",
        completedAt: "08:31",
      },
      {
        id: "hh-3",
        time: "09:00–09:15",
        category: "복약 알림",
        categoryCode: "MR",
        categoryTone: "border-indigo-200 bg-indigo-50 text-indigo-700",
        title: "아침 약 시간 알림",
        description: "아침 약 시간 알림 보조 · 비의료 범위",
        status: "DONE",
        completedBy: "한옥자",
        completedAt: "09:18",
      },
      {
        id: "hh-4",
        time: "10:00–10:30",
        category: "운동 보조",
        categoryCode: "EA",
        categoryTone: "border-lime-200 bg-lime-50 text-lime-700",
        title: "가벼운 산책",
        description: "가벼운 산책 보조 · 비의료 범위",
        status: "PENDING",
      },
      {
        id: "hh-5",
        time: "12:00–12:30",
        category: "식사 · 영양",
        categoryCode: "NC",
        categoryTone: "border-amber-200 bg-amber-50 text-amber-600",
        title: "점심 식사 보조",
        description: "점심 식사 보조 · 비의료 범위",
        status: "PENDING",
      },
      {
        id: "hh-6",
        time: "14:00–14:30",
        category: "인지 활동",
        categoryCode: "CA",
        categoryTone: "border-cyan-200 bg-cyan-50 text-cyan-700",
        title: "간단한 퍼즐",
        description: "간단한 퍼즐 보조 · 비의료 범위",
        status: "PENDING",
      },
      {
        id: "hh-7",
        time: "16:00–16:30",
        category: "정서 돌봄",
        categoryCode: "EC",
        categoryTone: "border-emerald-200 bg-emerald-50 text-emerald-700",
        title: "음악 감상",
        description: "음악 감상 보조 · 비의료 범위",
        status: "PENDING",
      },
      {
        id: "hh-8",
        time: "18:00–18:30",
        category: "식사 · 영양",
        categoryCode: "NC",
        categoryTone: "border-amber-200 bg-amber-50 text-amber-600",
        title: "저녁 식사 보조",
        description: "저녁 식사 보조 · 비의료 범위",
        status: "PENDING",
      },
      {
        id: "hh-9",
        time: "21:00–21:30",
        category: "수면 돌봄",
        categoryCode: "SC",
        categoryTone: "border-purple-200 bg-purple-50 text-purple-700",
        title: "취침 준비",
        description: "취침 준비 보조 · 비의료 범위",
        status: "PENDING",
      },
    ],
  },
  {
    id: "checklist-song-20260716",
    patientId: "patient-song",
    patientName: "송영수",
    patientPhone: "01022447873",
    caregiverId: "caregiver-kwon",
    caregiverName: "권수진",
    caregiverPhone: "010-7851-1852",
    planVersion: "AI-CARE-20260716-SY-01",
    generatedAt: "2026.07.16 08:20",
    scheduleDate: "2026-07-16",
    scheduleTime: "13:00 - 16:00",
    items: [
      {
        id: "sy-1",
        time: "13:00–13:15",
        category: "안전 관리",
        categoryCode: "SM",
        categoryTone: "border-blue-200 bg-blue-50 text-blue-700",
        title: "방문 직후 안전 확인",
        description: "현관, 바닥, 조명 상태 확인 · 비의료 범위",
        status: "DONE",
        completedBy: "권수진",
        completedAt: "13:12",
      },
      {
        id: "sy-2",
        time: "13:20–13:50",
        category: "정서 돌봄",
        categoryCode: "EC",
        categoryTone: "border-emerald-200 bg-emerald-50 text-emerald-700",
        title: "회상 대화",
        description: "과거 사진을 보며 짧은 대화 진행",
        status: "DONE",
        completedBy: "권수진",
        completedAt: "13:49",
      },
      {
        id: "sy-3",
        time: "14:00–14:30",
        category: "인지 활동",
        categoryCode: "CA",
        categoryTone: "border-cyan-200 bg-cyan-50 text-cyan-700",
        title: "달력 확인 활동",
        description: "오늘 날짜와 방문 일정을 함께 확인",
        status: "DONE",
        completedBy: "권수진",
        completedAt: "14:27",
      },
      {
        id: "sy-4",
        time: "15:00–15:20",
        category: "복약 알림",
        categoryCode: "MR",
        categoryTone: "border-indigo-200 bg-indigo-50 text-indigo-700",
        title: "오후 복약 시간 알림",
        description: "복약 시간 알림과 체크만 수행",
        status: "PENDING",
      },
      {
        id: "sy-5",
        time: "15:30–16:00",
        category: "관찰",
        categoryCode: "OB",
        categoryTone: "border-slate-200 bg-slate-50 text-slate-600",
        title: "인수인계 메모 작성",
        description: "보호자 공유 메모와 다음 방문 참고사항 기록",
        status: "PENDING",
      },
    ],
  },
  {
    id: "checklist-park-20260716",
    patientId: "patient-park",
    patientName: "박인호",
    patientPhone: "01010073730",
    caregiverId: "caregiver-kwon",
    caregiverName: "권수진",
    caregiverPhone: "010-7851-1852",
    planVersion: "AI-CARE-20260716-PI-01",
    generatedAt: "2026.07.16 08:40",
    scheduleDate: "2026-07-16",
    scheduleTime: "09:00 - 12:30",
    items: [
      {
        id: "pi-1",
        time: "09:00–09:20",
        category: "복약 알림",
        categoryCode: "MR",
        categoryTone: "border-indigo-200 bg-indigo-50 text-indigo-700",
        title: "아침 복약 알림",
        description: "복약 알림과 복약 여부 확인만 수행",
        status: "DONE",
        completedBy: "권수진",
        completedAt: "09:18",
      },
      {
        id: "pi-2",
        time: "10:00–10:30",
        category: "운동 보조",
        categoryCode: "EA",
        categoryTone: "border-lime-200 bg-lime-50 text-lime-700",
        title: "실내 보행 보조",
        description: "낙상 위험 구역 확인 후 실내 보행 보조",
        status: "PENDING",
      },
      {
        id: "pi-3",
        time: "11:00–11:20",
        category: "인지 활동",
        categoryCode: "CA",
        categoryTone: "border-cyan-200 bg-cyan-50 text-cyan-700",
        title: "짧은 기억 활동",
        description: "날짜, 요일, 오늘 일정 확인",
        status: "PENDING",
      },
    ],
  },
];

const patientOptions = [
  { id: "none", label: "환자 이름 또는 전화번호로 검색", count: 0 },
  ...checklists.map((checklist) => ({
    id: checklist.patientId,
    label: `${checklist.patientName} - ${checklist.patientPhone}`,
    count: checklist.items.length,
  })),
];

const statusClassName: Record<ChecklistStatus, string> = {
  PENDING: "border-[#ead7c8] bg-white text-slate-500",
  DONE: "border-green-200 bg-green-50 text-green-700",
};

const statusLabel: Record<ChecklistStatus, string> = {
  PENDING: "미완료",
  DONE: "완료",
};

export default function AdminChecklistsPage() {
  const [selectedPatientId, setSelectedPatientId] = useState("none");

  const selectedChecklist = useMemo(
    () => checklists.find((checklist) => checklist.patientId === selectedPatientId) ?? null,
    [selectedPatientId]
  );

  const completedCount = selectedChecklist?.items.filter((item) => item.status === "DONE").length ?? 0;
  const totalCount = selectedChecklist?.items.length ?? 0;
  const pendingCount = Math.max(totalCount - completedCount, 0);
  const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <>
      <section className="mb-5 rounded-2xl border border-blue-300 bg-blue-50 px-5 py-3 text-sm font-semibold text-slate-700">
        <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1f3b2d] text-xs text-white">i</span>
        관리자 뷰 · 환자별 활성 AI 케어 체크리스트와 간병인 수행 여부를 조회합니다.
      </section>

      <header className="mb-5">
        <h1 className="text-2xl font-bold text-slate-900">오늘의 돌봄 체크리스트</h1>
        <p className="mt-2 text-sm text-slate-500">
          환자를 선택하면 해당 환자의 활성 케어 스케줄, 수행 항목, 완료한 간병인을 확인할 수 있습니다.
        </p>
      </header>

      <section className="mb-5 rounded-2xl border border-[#ead7c8] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <label className="block w-full max-w-sm">
            <span className="sr-only">환자 선택</span>
            <select
              value={selectedPatientId}
              onChange={(event) => setSelectedPatientId(event.target.value)}
              className="w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
            >
              {patientOptions.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.id === "none" ? patient.label : `${patient.label} (${patient.count}건)`}
                </option>
              ))}
            </select>
          </label>

          {selectedChecklist && (
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full border border-[#ead7c8] bg-[#fffaf6] px-3 py-1 text-slate-600">
                AI 계획 {selectedChecklist.planVersion}
              </span>
              <span className="rounded-full border border-[#ead7c8] bg-[#fffaf6] px-3 py-1 text-slate-600">
                생성 {selectedChecklist.generatedAt}
              </span>
              <span className="rounded-full border border-[#ead7c8] bg-[#fffaf6] px-3 py-1 text-slate-600">
                담당 {selectedChecklist.caregiverName} {selectedChecklist.caregiverPhone}
              </span>
            </div>
          )}
        </div>
      </section>

      {!selectedChecklist ? (
        <section className="rounded-2xl border border-[#ead7c8] bg-white px-5 py-8 text-sm text-slate-400 shadow-sm">
          활성 케어 스케줄이 없습니다. 환자를 선택하면 오늘의 체크리스트가 표시됩니다.
        </section>
      ) : (
        <>
          <section className="mb-5 grid gap-3 md:grid-cols-4">
            <SummaryCard title="전체 항목" value={`${totalCount}건`} helper={selectedChecklist.patientName} />
            <SummaryCard title="완료" value={`${completedCount}건`} helper="간병인 완료 처리" tone="green" />
            <SummaryCard title="미완료" value={`${pendingCount}건`} helper="수행 전/확인 필요" tone="amber" />
            <SummaryCard title="완료율" value={`${completionRate}%`} helper={`${selectedChecklist.scheduleTime}`} tone="blue" />
          </section>

          <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
            <div className="flex flex-col gap-2 border-b border-[#ead7c8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-bold text-slate-900">
                  {selectedChecklist.patientName} 환자 체크리스트
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedChecklist.scheduleDate} · {selectedChecklist.scheduleTime} · 담당 간병인 {selectedChecklist.caregiverName}
                </p>
              </div>
              <span className="w-fit rounded-full border border-[#ead7c8] bg-[#fffaf6] px-3 py-1 text-xs font-bold text-slate-600">
                {completedCount}/{totalCount} 완료
              </span>
            </div>

            <div className="divide-y divide-[#ead7c8]">
              {selectedChecklist.items.map((item) => (
                <article key={item.id} className="px-5 py-4 transition hover:bg-[#fffaf6]">
                  <div className="grid gap-4 xl:grid-cols-[1fr_260px] xl:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">{item.time}</span>
                        <span className={`rounded-md border px-2 py-1 text-xs font-bold ${item.categoryTone}`}>
                          {item.category} {item.categoryCode}
                        </span>
                        <h3 className="font-bold text-slate-900">{item.title}</h3>
                      </div>
                      <p className="mt-2 text-sm text-slate-400">{item.description}</p>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end xl:flex-col xl:items-end">
                      <span className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold ${statusClassName[item.status]}`}>
                        <span className={`h-3 w-3 rounded-sm border ${item.status === "DONE" ? "border-green-500 bg-green-500" : "border-[#ddcdbd] bg-white"}`} />
                        {statusLabel[item.status]}
                      </span>
                      {item.status === "DONE" ? (
                        <p className="text-right text-xs leading-5 text-slate-500">
                          완료자 <span className="font-bold text-slate-800">{item.completedBy}</span>
                          <br />
                          완료 시간 {item.completedAt}
                        </p>
                      ) : (
                        <p className="text-right text-xs text-amber-600">간병인 완료 처리 대기</p>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}

function SummaryCard({
  title,
  value,
  helper,
  tone = "default",
}: {
  title: string;
  value: string;
  helper: string;
  tone?: "default" | "green" | "amber" | "blue";
}) {
  const toneClassName = {
    default: "border-[#ead7c8] bg-white text-slate-900",
    green: "border-green-200 bg-green-50 text-green-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
    blue: "border-blue-200 bg-blue-50 text-blue-700",
  }[tone];

  return (
    <article className={`rounded-2xl border p-4 shadow-sm ${toneClassName}`}>
      <p className="text-xs font-bold text-slate-500">{title}</p>
      <p className="mt-2 text-2xl font-black">{value}</p>
      <p className="mt-1 text-xs font-semibold opacity-80">{helper}</p>
    </article>
  );
}
