"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  loadAssignedPatientsWithSchedules,
  type AssignedPatientWithSchedule,
  type AssignmentSchedule,
  type AssignmentStatus,
  type ScheduleTask,
} from "../_lib/caregiverApi";

const WEEKDAY_ORDER = [
  "월요일",
  "화요일",
  "수요일",
  "목요일",
  "금요일",
  "토요일",
  "일요일",
] as const;

const STATUS_LABELS: Record<
  AssignmentStatus,
  string
> = {
  REQUESTED: "수락 대기",
  ACCEPTED: "수락 완료",
  REJECTED: "거절",
  ACTIVE: "돌봄 진행 중",
  CANCELLED: "취소",
  COMPLETED: "돌봄 완료",
};

type OrderedDaySchedule = {
  day: string;
  tasks: ScheduleTask[];
};

export default function CaregiverCarePlansPage() {
  const [
    rows,
    setRows,
  ] = useState<
    AssignedPatientWithSchedule[]
  >([]);

  const [
    selectedPatientId,
    setSelectedPatientId,
  ] = useState("");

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

    async function loadCarePlans() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const result =
          await loadAssignedPatientsWithSchedules();

        if (!isMounted) {
          return;
        }

        setRows(result);

        setSelectedPatientId(
          (current) =>
            current ||
            result[0]?.patient.patient_id ||
            ""
        );
      } catch (error) {
        console.error(error);

        if (isMounted) {
          setRows([]);

          setErrorMessage(
            "배정 환자의 케어 계획을 불러오지 못했습니다."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadCarePlans();

    return () => {
      isMounted = false;
    };
  }, []);

  const sortedRows = useMemo(
    () =>
      [...rows].sort(
        (first, second) =>
          first.patient.patient_name.localeCompare(
            second.patient.patient_name,
            "ko"
          )
      ),
    [rows]
  );

  const selectedRow = useMemo(
    () =>
      sortedRows.find(
        (row) =>
          row.patient.patient_id ===
          selectedPatientId
      ) ??
      sortedRows[0] ??
      null,
    [
      selectedPatientId,
      sortedRows,
    ]
  );

  const orderedWeeklySchedule =
    useMemo(
      () =>
        selectedRow?.schedule
          ? getOrderedWeeklySchedule(
              selectedRow.schedule
            )
          : [],
      [selectedRow]
    );

  return (
    <>
      <header className="mb-6 rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold text-[#b85c3d]">
          CareAdvisor 간병인
        </p>

        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          케어 계획
        </h1>

        <p className="mt-2 text-sm leading-6 text-slate-500">
          배정된 환자의 최종 승인 케어
          계획을 요일별로 확인합니다.
        </p>
      </header>

      {errorMessage && (
        <section className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
          {errorMessage}
        </section>
      )}

      {isLoading ? (
        <PageStateMessage text="배정 환자와 케어 계획을 불러오는 중입니다." />
      ) : sortedRows.length === 0 ? (
        <PageStateMessage text="현재 케어 계획을 확인할 수 있는 배정 환자가 없습니다." />
      ) : (
        <div className="space-y-6">
          <PatientSelector
            rows={sortedRows}
            selectedPatientId={
              selectedRow?.patient
                .patient_id ?? ""
            }
            onSelect={
              setSelectedPatientId
            }
          />

          {selectedRow && (
            <CarePlanContent
              row={selectedRow}
              orderedWeeklySchedule={
                orderedWeeklySchedule
              }
            />
          )}
        </div>
      )}
    </>
  );
}

function PatientSelector({
  rows,
  selectedPatientId,
  onSelect,
}: {
  rows: AssignedPatientWithSchedule[];
  selectedPatientId: string;
  onSelect: (
    patientId: string
  ) => void;
}) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-bold text-slate-900">
          배정 환자
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          케어 계획을 확인할 환자를
          선택해 주세요.
        </p>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((row) => {
          const isSelected =
            row.patient.patient_id ===
            selectedPatientId;

          return (
            <button
              key={
                row.patient.assignment_id
              }
              type="button"
              onClick={() =>
                onSelect(
                  row.patient.patient_id
                )
              }
              className={`rounded-2xl border px-5 py-4 text-left transition ${
                isSelected
                  ? (
                      "border-[#b85c3d] " +
                      "bg-[#fff1e8] " +
                      "shadow-sm"
                    )
                  : (
                      "border-[#ead7c8] " +
                      "bg-white " +
                      "hover:border-[#b85c3d] " +
                      "hover:bg-[#fffaf6]"
                    )
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-lg font-bold text-slate-900">
                    {
                      row.patient
                        .patient_name
                    }
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    {formatPeriod(
                      row.patient
                        .assignment_start_date,
                      row.patient
                        .assignment_end_date
                    )}
                  </p>
                </div>

                <StatusBadge
                  status={
                    row.patient
                      .assignment_status
                  }
                />
              </div>

              <p className="mt-3 text-xs font-semibold text-slate-500">
                {row.schedule
                  ? "최종 승인 케어 계획 있음"
                  : "조회 가능한 케어 계획 없음"}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function CarePlanContent({
  row,
  orderedWeeklySchedule,
}: {
  row: AssignedPatientWithSchedule;
  orderedWeeklySchedule:
    OrderedDaySchedule[];
}) {
  const patient = row.patient;
  const schedule = row.schedule;

  if (!schedule) {
    return (
      <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white px-6 py-16 text-center shadow-sm">
        <h2 className="text-xl font-bold text-slate-800">
          케어 계획을 확인할 수 없습니다.
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          최종 승인된 케어 계획이
          없거나 조회에 실패했습니다.
        </p>

        <Link
          href={
            `/caregiver/patients/` +
            patient.patient_id
          }
          className="mt-6 inline-flex rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
        >
          환자 상세 정보
        </Link>
      </section>
    );
  }

  const vipPlan =
    schedule.result.vipPlan;

  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
      <header className="flex flex-col gap-4 border-b border-[#ead7c8] pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-[#b85c3d]">
            최종 승인 케어 계획
          </p>

          <h2 className="mt-2 text-3xl font-bold text-slate-900">
            {schedule.patient_name}
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            관리자 검토와 최종 승인이
            완료된 돌봄 계획입니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            status={
              schedule.assignment_status
            }
          />

          <Link
            href={
              `/caregiver/patients/` +
              schedule.patient_id
            }
            className="rounded-xl border border-[#ddcdbd] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
          >
            환자 상세 정보
          </Link>
        </div>
      </header>

      <dl className="mt-5 grid gap-4 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-5 text-sm sm:grid-cols-3">
        <InfoItem
          label="배정 기간"
          value={formatPeriod(
            schedule.start_date,
            schedule.end_date
          )}
        />

        <InfoItem
          label="최종 승인일"
          value={
            schedule.approved_at
              ? formatDateTime(
                  schedule.approved_at
                )
              : "-"
          }
        />

        <InfoItem
          label="배정 상태"
          value={
            STATUS_LABELS[
              schedule
                .assignment_status
            ]
          }
        />
      </dl>

      {vipPlan && (
        <section className="mt-6 rounded-2xl border border-blue-200 bg-blue-50 p-5">
          <p className="text-xs font-semibold text-blue-500">
            핵심 돌봄 계획
          </p>

          <h3 className="mt-2 text-xl font-bold text-blue-900">
            {vipPlan.title ||
              "최종 승인 돌봄 계획"}
          </h3>

          {vipPlan.subtitle && (
            <p className="mt-3 text-sm leading-6 text-blue-700">
              {vipPlan.subtitle}
            </p>
          )}
        </section>
      )}

      <section className="mt-8">
        <h3 className="text-2xl font-bold text-slate-900">
          주간 돌봄 일정
        </h3>

        <p className="mt-2 text-sm text-slate-500">
          요일별 패널을 선택하면 상세
          돌봄 계획을 확인할 수 있습니다.
        </p>

        <div className="mt-5 grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {orderedWeeklySchedule.map(
            (daySchedule) => (
              <DaySchedulePanel
                key={
                  daySchedule.day
                }
                daySchedule={
                  daySchedule
                }
              />
            )
          )}
        </div>
      </section>
    </section>
  );
}

function DaySchedulePanel({
  daySchedule,
}: {
  daySchedule: OrderedDaySchedule;
}) {
  return (
    <details className="group overflow-hidden rounded-2xl border border-[#ead7c8] bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 bg-[#fffaf6] px-5 py-5 text-left transition hover:bg-[#fff1e8] [&::-webkit-details-marker]:hidden">
        <div>
          <h4 className="text-xl font-bold text-slate-900">
            {daySchedule.day}
          </h4>

          <p className="mt-1 text-xs text-slate-400">
            일정{" "}
            {daySchedule.tasks.length}
            개
          </p>
        </div>

        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#ead7c8] bg-white text-sm font-bold text-[#b85c3d] transition-transform group-open:rotate-180"
        >
          ▼
        </span>
      </summary>

      <div className="border-t border-[#ead7c8]">
        {daySchedule.tasks.length ===
        0 ? (
          <p className="p-5 text-sm text-slate-400">
            등록된 일정이 없습니다.
          </p>
        ) : (
          <div className="divide-y divide-[#f0e2d6]">
            {daySchedule.tasks.map(
              (
                task,
                taskIndex
              ) => (
                <TaskItem
                  key={[
                    daySchedule.day,
                    task.time ??
                      "time",
                    task.title ??
                      "task",
                    taskIndex,
                  ].join("-")}
                  task={task}
                />
              )
            )}
          </div>
        )}
      </div>
    </details>
  );
}

function TaskItem({
  task,
}: {
  task: ScheduleTask;
}) {
  return (
    <article className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {task.time && (
            <p className="font-bold text-slate-900">
              {task.time}
            </p>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-2">
            {task.category && (
              <span className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-600">
                {task.category}
              </span>
            )}

            <h5 className="font-semibold text-slate-800">
              {task.title ||
                "돌봄 일정"}
            </h5>
          </div>
        </div>

        {task.priority && (
          <span className="shrink-0 rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-600">
            {task.priority}
          </span>
        )}
      </div>

      {task.detail && (
        <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
          {task.detail}
        </p>
      )}

      {task.reason && (
        <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-5 text-slate-400">
          선정 이유: {task.reason}
        </p>
      )}
    </article>
  );
}

function getOrderedWeeklySchedule(
  schedule: AssignmentSchedule
): OrderedDaySchedule[] {
  const weeklySchedule =
    Array.isArray(
      schedule.result.weeklySchedule
    )
      ? schedule.result.weeklySchedule
      : [];

  return WEEKDAY_ORDER.map(
    (day) => {
      const matchingSchedule =
        weeklySchedule.find(
          (daySchedule) =>
            normalizeWeekday(
              daySchedule.day
            ) === day
        );

      return {
        day,
        tasks: Array.isArray(
          matchingSchedule?.tasks
        )
          ? matchingSchedule.tasks
          : [],
      };
    }
  );
}

function normalizeWeekday(
  value: string | undefined
) {
  const normalized =
    value?.trim() ?? "";

  const weekdayMap: Record<
    string,
    string
  > = {
    월: "월요일",
    월요일: "월요일",
    화: "화요일",
    화요일: "화요일",
    수: "수요일",
    수요일: "수요일",
    목: "목요일",
    목요일: "목요일",
    금: "금요일",
    금요일: "금요일",
    토: "토요일",
    토요일: "토요일",
    일: "일요일",
    일요일: "일요일",
  };

  return (
    weekdayMap[normalized] ??
    normalized
  );
}

function StatusBadge({
  status,
}: {
  status: AssignmentStatus;
}) {
  const isActive =
    status === "ACTIVE";

  return (
    <span
      className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
        isActive
          ? "border-blue-200 bg-blue-50 text-blue-600"
          : "border-emerald-200 bg-emerald-50 text-emerald-700"
      }`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

function InfoItem({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <dt className="font-semibold text-slate-400">
        {label}
      </dt>

      <dd className="mt-2 font-bold text-slate-800">
        {value}
      </dd>
    </div>
  );
}

function PageStateMessage({
  text,
}: {
  text: string;
}) {
  return (
    <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white px-6 py-20 text-center text-sm font-semibold text-slate-400 shadow-sm">
      {text}
    </section>
  );
}

function formatPeriod(
  startDate: string,
  endDate: string
) {
  return (
    `${formatDate(startDate)} ~ ` +
    formatDate(endDate)
  );
}

function formatDate(
  value: string
) {
  const [
    year,
    month,
    day,
  ] = value
    .split("-")
    .map(Number);

  if (
    !year ||
    !month ||
    !day
  ) {
    return value;
  }

  return `${year}. ${month}. ${day}.`;
}

function formatDateTime(
  value: string
) {
  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return value;
  }

  return new Intl.DateTimeFormat(
    "ko-KR",
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }
  ).format(date);
}