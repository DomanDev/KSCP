"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { caregiverPatients } from "../_data/caregiverDashboard";

type ChecklistItem = {
  id: string;
  label: string;
  description: string;
  source: "AI 케어 스케줄" | "기본 안전" | "보호자 요청";
  required: boolean;
};

type ChecklistTemplate = {
  patientId: string;
  scheduleStatus: "active" | "empty";
  generatedAt: string;
  planVersion: string;
  items: ChecklistItem[];
};

const checklistTemplates: ChecklistTemplate[] = [
  {
    patientId: "park-hyeonjin",
    scheduleStatus: "active",
    generatedAt: "2026-04-12 05:40",
    planVersion: "AI-CARE-v1",
    items: [
      {
        id: "park-1",
        label: "방문 전 휠체어 이동 동선 확인",
        description: "현관, 문턱, 엘리베이터 앞 장애물을 확인합니다.",
        source: "AI 케어 스케줄",
        required: true,
      },
      {
        id: "park-2",
        label: "복약 알림 및 보호자 메모 확인",
        description: "복약은 알림/확인만 수행하고 투약 판단은 하지 않습니다.",
        source: "AI 케어 스케줄",
        required: true,
      },
      {
        id: "park-3",
        label: "식사량과 수분 섭취량 메모",
        description: "식사 거부, 수분 섭취 부족 등 관찰 사항을 공유 메모로 남깁니다.",
        source: "보호자 요청",
        required: false,
      },
    ],
  },
  {
    patientId: "song",
    scheduleStatus: "active",
    generatedAt: "2026-04-12 08:20",
    planVersion: "AI-CARE-v2",
    items: [
      {
        id: "song-1",
        label: "방문 전 최근 케어 기록 3건 확인",
        description: "반복 질문, 배회 가능성, 보호자 요청사항을 먼저 확인합니다.",
        source: "AI 케어 스케줄",
        required: true,
      },
      {
        id: "song-2",
        label: "낙상 위험 요소 점검",
        description: "현관, 욕실, 거실 이동 경로를 확인합니다.",
        source: "기본 안전",
        required: true,
      },
      {
        id: "song-3",
        label: "정서 지원 및 짧은 산책 진행 여부 기록",
        description: "산책이 어렵다면 사유를 돌봄 기록에 남깁니다.",
        source: "AI 케어 스케줄",
        required: false,
      },
    ],
  },
  {
    patientId: "park-inho",
    scheduleStatus: "active",
    generatedAt: "2026-04-12 11:00",
    planVersion: "AI-CARE-v1",
    items: [
      {
        id: "inho-1",
        label: "인지 활동 10분 진행",
        description: "숫자, 요일, 간단한 대화 중심으로 짧게 진행합니다.",
        source: "AI 케어 스케줄",
        required: true,
      },
      {
        id: "inho-2",
        label: "복약 체크리스트 확인",
        description: "알림 및 복약 여부 체크만 수행합니다.",
        source: "AI 케어 스케줄",
        required: true,
      },
    ],
  },
  {
    patientId: "jang",
    scheduleStatus: "empty",
    generatedAt: "-",
    planVersion: "미생성",
    items: [],
  },
  {
    patientId: "kim",
    scheduleStatus: "empty",
    generatedAt: "-",
    planVersion: "미생성",
    items: [],
  },
  {
    patientId: "hwang",
    scheduleStatus: "empty",
    generatedAt: "-",
    planVersion: "미생성",
    items: [],
  },
];

export default function CaregiverChecklistPage() {
  const [selectedPatientId, setSelectedPatientId] = useState(caregiverPatients[0]?.id ?? "");
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  const selectedPatient = caregiverPatients.find((patient) => patient.id === selectedPatientId);
  const template = useMemo(
    () => checklistTemplates.find((item) => item.patientId === selectedPatientId) ?? checklistTemplates[0],
    [selectedPatientId]
  );

  const completedCount = template.items.filter((item) => checkedIds.includes(item.id)).length;
  const completionRate = template.items.length > 0 ? Math.round((completedCount / template.items.length) * 100) : 0;

  function toggleCheck(itemId: string) {
    setCheckedIds((current) =>
      current.includes(itemId) ? current.filter((id) => id !== itemId) : [...current, itemId]
    );
  }

  function handlePatientChange(patientId: string) {
    setSelectedPatientId(patientId);
    setCheckedIds([]);
  }

  return (
    <>
      <header className="mb-5">
        <h1 className="text-2xl font-bold text-slate-900">오늘의 돌봄 체크리스트</h1>
        <p className="mt-2 text-sm text-slate-500">
          담당 환자를 선택하면 활성 AI 케어 스케줄에서 가져온 체크 항목을 확인합니다.
        </p>
      </header>

      <section className="mb-5 grid gap-4 lg:grid-cols-[320px_1fr]">
        <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <label className="block">
            <span className="text-sm font-bold text-slate-700">담당 환자 선택</span>
            <select
              value={selectedPatientId}
              onChange={(event) => handlePatientChange(event.target.value)}
              className="mt-3 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
            >
              {caregiverPatients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.name} ({patient.guardian.phone})
                </option>
              ))}
            </select>
          </label>

          {selectedPatient && (
            <div className="mt-5 rounded-2xl bg-[#fffaf6] p-4">
              <p className="font-bold text-slate-900">{selectedPatient.name}</p>
              <p className="mt-2 text-sm text-slate-500">
                {selectedPatient.age} · {selectedPatient.gender} · {selectedPatient.condition}
              </p>
              <p className="mt-2 text-xs text-slate-400">다음 방문: {selectedPatient.nextVisitTime}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/caregiver/patients/${selectedPatient.id}`}
                  className="rounded-lg border border-[#ead7c8] bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                >
                  환자 상세
                </Link>
                <Link
                  href={`/caregiver/care-records?patientId=${selectedPatient.id}`}
                  className="rounded-lg bg-[#b85c3d] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#a64f34]"
                >
                  기록 작성
                </Link>
              </div>
            </div>
          )}
        </article>

        <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-bold text-slate-900">활성 케어 스케줄</h2>
              <p className="mt-1 text-sm text-slate-500">
                {template.scheduleStatus === "active"
                  ? `${template.planVersion} · 생성 ${template.generatedAt}`
                  : "아직 활성 케어 스케줄이 없습니다."}
              </p>
            </div>
            <div className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-3 text-right">
              <p className="text-xs font-semibold text-slate-400">완료율</p>
              <p className="mt-1 text-2xl font-bold text-[#b85c3d]">{completionRate}%</p>
            </div>
          </div>

          <div className="mt-4 h-2 rounded-full bg-slate-100">
            <div className="h-2 rounded-full bg-[#b85c3d]" style={{ width: `${completionRate}%` }} />
          </div>
        </article>
      </section>

      <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-900">체크 항목</h2>
          <span className="rounded-md border border-[#ead7c8] px-2 py-0.5 text-xs font-bold text-slate-500">
            {completedCount}/{template.items.length}
          </span>
        </div>

        <div className="p-5">
          {template.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#ead7c8] bg-white py-14 text-center">
              <p className="font-semibold text-slate-500">활성 케어 스케줄이 없습니다.</p>
              <p className="mt-2 text-sm text-slate-400">
                추후 AI 케어 스케줄 API가 연결되면 환자 ID 기준으로 체크 항목을 불러옵니다.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {template.items.map((item) => {
                const isChecked = checkedIds.includes(item.id);

                return (
                  <label
                    key={item.id}
                    className={`flex cursor-pointer items-start gap-4 rounded-2xl border px-4 py-4 transition ${
                      isChecked
                        ? "border-[#b85c3d] bg-[#fff1e8]"
                        : "border-[#ead7c8] bg-white hover:border-[#b85c3d]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleCheck(item.id)}
                      className="mt-1 h-4 w-4 accent-[#b85c3d]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={`font-bold ${isChecked ? "text-[#b85c3d] line-through" : "text-slate-900"}`}>
                          {item.label}
                        </p>
                        {item.required && (
                          <span className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-600">
                            필수
                          </span>
                        )}
                        <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-600">
                          {item.source}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-6 text-slate-500">{item.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
