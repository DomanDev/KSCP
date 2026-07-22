"use client";

import {
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";

import {
  getAgeText,
  getGenderText,
  getProfileText,
  getTodayScheduleTasks,
  loadAssignedPatientsWithSchedules,
  type AssignedPatientWithSchedule,
} from "../_lib/caregiverApi";

const statusLabel: Record<string, string> = {
  ACCEPTED: "수락됨",
  ACTIVE: "진행중",
};

const statusClassName: Record<string, string> = {
  수락됨: "border-green-200 bg-green-50 text-green-700",
  진행중: "border-blue-200 bg-blue-50 text-blue-700",
  대기: "border-amber-200 bg-amber-50 text-amber-700",
};

export default function CaregiverPatientsPage() {
  const router = useRouter();
  const [
    rows,
    setRows,
  ] = useState<
    AssignedPatientWithSchedule[]
  >([]);

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadPatients() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const result =
          await loadAssignedPatientsWithSchedules();

        if (isMounted) {
          setRows(result);
        }
      } catch (error) {
        console.error(error);

        if (isMounted) {
          setErrorMessage(
            "담당 환자를 불러오지 못했습니다."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadPatients();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <>
      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl text-[#b85c3d]">♙</span>
              <h1 className="text-2xl font-bold text-slate-900">환자 관리</h1>
            </div>
            <p className="mt-2 text-sm text-slate-500">
              현재 담당 중인 환자 {rows.length}명 · 간병인은 등록/수정 권한 없이 조회와 공유 메모 작성만 가능합니다.
            </p>
          </div>
        </div>
      </header>

      {errorMessage && (
        <section className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
          {errorMessage}
        </section>
      )}

      {isLoading ? (
        <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white px-5 py-16 text-center text-sm text-slate-400 shadow-sm">
          담당 환자 정보를 불러오는 중입니다.
        </section>
      ) : rows.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white px-5 py-16 text-center text-sm text-slate-400 shadow-sm">
          현재 배정된 환자가 없습니다.
        </section>
      ) : (
        <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {rows.map((row) => (
            <PatientCard
              key={row.patient.patient_id}
              row={row}
              onOpen={() => router.push(`/caregiver/patients/${row.patient.patient_id}`)}
              onWriteRecord={() => router.push(`/caregiver/care-records?patientId=${row.patient.patient_id}`)}
            />
          ))}
        </section>
      )}
    </>
  );
}

function PatientCard({
  row,
  onOpen,
  onWriteRecord,
}: {
  row: AssignedPatientWithSchedule;
  onOpen: () => void;
  onWriteRecord: () => void;
}) {
  const patient = row.patient;
  const todayTasks = getTodayScheduleTasks(row.schedule);
  const totalScheduleCount = todayTasks.length;
  const completedScheduleCount = 0;
  const progress = totalScheduleCount > 0
    ? Math.round((completedScheduleCount / totalScheduleCount) * 100)
    : 0;
  const statusText = statusLabel[patient.assignment_status] ?? patient.assignment_status;
  const borderTone = patient.assignment_status === "ACCEPTED" ? "border-t-green-400" : "border-t-blue-500";
  const buildingInfo = getProfileText(
    patient.profile,
    "buildingInfo",
    getProfileText(patient.profile, "building_info", "-")
  );
  const diagnosisText = patient.diagnosis?.trim() || "진단 정보 없음";
  const cognitiveText = patient.cognitive_status?.trim() || null;
  const mobilityText = patient.mobility_status?.trim() || null;
  const tagItems = [diagnosisText, cognitiveText, mobilityText].filter(Boolean) as string[];
  const nextVisitText = row.schedule
    ? todayTasks.length > 0
      ? `${todayTasks[0].time ?? "시간 미정"} · ${todayTasks[0].title ?? "오늘 케어"}`
      : "오늘 예정된 케어 항목 없음"
    : "승인된 AI 스케줄 없음";

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      className={`cursor-pointer rounded-3xl border border-[#ead7c8] ${borderTone} border-t-4 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md`}
    >
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xl font-bold text-blue-500">
          {patient.patient_name[0]}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-bold text-slate-900">{patient.patient_name}</h2>
            <span
              className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
                statusClassName[statusText] ?? "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              {statusText}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {getAgeText(patient.birth_date)} · {getGenderText(patient.gender)} · {diagnosisText}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {tagItems.map((tag) => (
          <span
            key={tag}
            className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600"
          >
            {tag}
          </span>
        ))}
      </div>

      <div className="mt-5 space-y-3 text-sm text-slate-600">
        <InfoLine icon="▣" label="거주" value={buildingInfo} />
        <InfoLine icon="⌖" label="주소" value={patient.address?.trim() || "주소 정보 없음"} />
        <InfoLine icon="⌁" label="보호자" value={`${patient.guardian_name ?? "-"} ${patient.guardian_phone ?? ""}`.trim()} strong />
      </div>

      <div className="mt-5 border-t border-[#f0e2d6] pt-4">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="text-slate-500">오늘 돌봄 스케줄</span>
          <span className="font-bold text-blue-500">
            {completedScheduleCount}/{totalScheduleCount} 항목
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-100">
          <div className="h-2 rounded-full bg-blue-500" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-3 text-xs text-slate-400">{nextVisitText}</p>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-slate-500 transition group-hover:text-[#b85c3d]">
          상세보기 ›
        </span>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onWriteRecord();
          }}
          className="rounded-xl border border-[#ead7c8] px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
        >
          기록 작성
        </button>
      </div>
    </article>
  );
}

function InfoLine({
  icon,
  label,
  value,
  strong = false,
}: {
  icon: string;
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-start gap-2">
      <span className="w-4 shrink-0 text-center text-[#8b5cf6]">{icon}</span>
      <span className="shrink-0 text-slate-400">{label}:</span>
      <span className={`min-w-0 truncate ${strong ? "font-bold text-slate-800" : "text-slate-600"}`}>{value}</span>
    </div>
  );
}
