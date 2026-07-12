"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { caregiverPatients } from "../_data/caregiverDashboard";

const recordTemplates = [
  "복약 확인 완료, 식사 보조 진행, 특이사항 없음",
  "산책 동행 완료, 보행 시 약간의 피로감 관찰",
  "정서 지원 및 말벗 진행, 다음 방문 시 수면 상태 확인 필요",
];

export default function CaregiverCareRecordsPage() {
  const searchParams = useSearchParams();
  const patientIdFromQuery = searchParams.get("patientId") ?? caregiverPatients[0]?.id ?? "";
  const [selectedPatientId, setSelectedPatientId] = useState(patientIdFromQuery);
  const [recordDate, setRecordDate] = useState("2026-07-12");
  const [visitTime, setVisitTime] = useState("09:00 - 12:00");
  const [content, setContent] = useState(recordTemplates[0]);
  const [isShared, setIsShared] = useState(true);
  const [savedMessage, setSavedMessage] = useState("");

  const selectedPatient = useMemo(
    () => caregiverPatients.find((patient) => patient.id === selectedPatientId),
    [selectedPatientId]
  );

  function handleSave() {
    setSavedMessage("돌봄 기록이 임시 저장되었습니다. 현재는 mock/localStorage 전 단계 화면입니다.");
  }

  return (
    <>
      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl text-[#b85c3d]">▤</span>
              <h1 className="text-2xl font-bold text-blue-900">돌봄 기록</h1>
            </div>
            <p className="mt-2 text-sm text-slate-500">
              방문 후 케어 내용을 작성합니다. 기록은 추후 보호자와 관리자 화면에 연동됩니다.
            </p>
          </div>
          <Link
            href="/caregiver/schedule"
            className="inline-flex w-full justify-center rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] sm:w-auto"
          >
            내 스케줄 보기
          </Link>
        </div>
      </header>

      <section className="grid gap-5 xl:grid-cols-[0.78fr_1.22fr]">
        <aside className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <h2 className="font-bold text-slate-900">기록 대상</h2>
          <div className="mt-4 space-y-3">
            {caregiverPatients.map((patient) => (
              <button
                key={patient.id}
                type="button"
                onClick={() => setSelectedPatientId(patient.id)}
                className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                  selectedPatientId === patient.id
                    ? "border-[#b85c3d] bg-[#fff1e8]"
                    : "border-[#ead7c8] bg-white hover:border-[#b85c3d]"
                }`}
              >
                <p className="font-bold text-slate-800">{patient.name}</p>
                <p className="mt-1 text-xs text-slate-500">{patient.nextVisitTime}</p>
              </button>
            ))}
          </div>
        </aside>

        <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 border-b border-[#ead7c8] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-bold text-slate-900">오늘 기록 작성</h2>
              <p className="mt-1 text-sm text-slate-500">
                {selectedPatient ? `${selectedPatient.name} · ${selectedPatient.condition}` : "환자를 선택해 주세요."}
              </p>
            </div>
            {selectedPatient && (
              <Link
                href={`/caregiver/patients/${selectedPatient.id}`}
                className="text-sm font-semibold text-slate-500 transition hover:text-[#b85c3d]"
              >
                환자 상세 ›
              </Link>
            )}
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="text-sm font-semibold text-slate-600">방문일</span>
              <input
                type="date"
                value={recordDate}
                onChange={(event) => setRecordDate(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-slate-600">방문 시간</span>
              <input
                value={visitTime}
                onChange={(event) => setVisitTime(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
              />
            </label>
          </div>

          <label className="mt-5 block">
            <span className="text-sm font-semibold text-slate-600">돌봄 내용</span>
            <textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              rows={8}
              className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm leading-6 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
              placeholder="식사, 복약, 이동, 정서 지원, 특이사항을 입력해 주세요."
            />
          </label>

          <div className="mt-4 rounded-2xl bg-[#fffaf6] p-4">
            <p className="mb-3 text-sm font-semibold text-slate-600">빠른 문구</p>
            <div className="flex flex-wrap gap-2">
              {recordTemplates.map((template) => (
                <button
                  key={template}
                  type="button"
                  onClick={() => setContent(template)}
                  className="rounded-lg border border-[#ead7c8] bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                >
                  {template}
                </button>
              ))}
            </div>
          </div>

          <label className="mt-5 flex items-center gap-2 text-sm font-semibold text-slate-600">
            <input
              type="checkbox"
              checked={isShared}
              onChange={(event) => setIsShared(event.target.checked)}
              className="h-4 w-4 accent-[#b85c3d]"
            />
            보호자와 공유
          </label>

          {savedMessage && (
            <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
              {savedMessage}
            </p>
          )}

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setContent("")}
              className="rounded-xl border border-[#ead7c8] px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              초기화
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              임시 저장
            </button>
          </div>
        </section>
      </section>
    </>
  );
}
