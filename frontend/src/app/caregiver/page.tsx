"use client";

import Link from "next/link";
import { ApiError } from "@/lib/apiClient";
import {
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  getScheduleChecklistProgress,
  getTodayChecklistSummary,
  isScheduleChecklistTask,
} from "./_lib/checklist";
import { AppIcon, type AppIconName } from "@/components/icons/AppIcon";

import {
  getAgeText,
  getDailyCareRecord,
  getGenderText,
  getKoreaDateKey,
  getMyCaregiverProfile,
  getReceivedAssignments,
  getScheduleTasksForDate,
  getTodayScheduleTasks,
  loadAssignedPatientsWithSchedules,
  type AssignedPatientWithSchedule,
  type CaregiverAssignment,
  type CaregiverProfileResponse,
  type CareRecordResponse,
} from "./_lib/caregiverApi";

type LoadState = "loading" | "success" | "error";

type DashboardLoadState = {
  profile: LoadState;
  assignments: LoadState;
  patients: LoadState;
  careRecords: LoadState;
};

type DashboardMetric = {
  title: string;
  value: string;
  description: string;
  icon: AppIconName;
  tone: string;
  href: string;
};

type TodayActivity = {
  id: string;
  patientId: string;
  patientName: string;
  time: string;
  title: string;
  badge: string;
};

type TodayCareRecordRow = {
  row: AssignedPatientWithSchedule;
  record: CareRecordResponse | null;
  loadFailed: boolean;
};

type TodayChecklistSummary = {
  completed: number;
  total: number;
  rate: number;
};

const initialLoadState: DashboardLoadState = {
  profile: "loading",
  assignments: "loading",
  patients: "loading",
  careRecords: "loading",
};

const sectionLabel: Record<
  keyof DashboardLoadState,
  string
> = {
  profile: "간병인 프로필",
  assignments: "받은 배정 요청",
  patients: "담당 환자와 스케줄",
  careRecords: "오늘 체크리스트",
};

const assignmentStatusLabel: Record<
  string,
  string
> = {
  REQUESTED: "수락 대기",
  ACCEPTED: "수락 완료",
  ACTIVE: "돌봄 진행 중",
  COMPLETED: "돌봄 완료",
  REJECTED: "거절",
  CANCELLED: "취소",
};

export default function CaregiverDashboardPage() {
  const [profile, setProfile] = useState<CaregiverProfileResponse | null>(null);
  const [assignments, setAssignments] = useState<CaregiverAssignment[]>([]);
  const [patientRows, setPatientRows] = useState<AssignedPatientWithSchedule[]>([]);
  const [todayCareRecordRows,setTodayCareRecordRows,] = useState<TodayCareRecordRow[]>([]);
  const [loadState, setLoadState] = useState<DashboardLoadState>(initialLoadState);
  const [todayLabel, setTodayLabel] = useState("");

  useEffect(() => {
    let isMounted = true;

    setTodayLabel(formatTodayLabel(new Date()));

    async function loadDashboard() {
      const [
        profileResult,
        assignmentsResult,
        patientsResult,
      ] = await Promise.allSettled([
        getMyCaregiverProfile(),
        getReceivedAssignments(),
        loadAssignedPatientsWithSchedules(),
      ]);

      if (!isMounted) {
        return;
      }

      if (
        profileResult.status ===
        "fulfilled"
      ) {
        setProfile(
          profileResult.value
        );
      } else {
        console.error(
          profileResult.reason
        );
      }

      if (
        assignmentsResult.status ===
        "fulfilled"
      ) {
        setAssignments(
          assignmentsResult.value
        );
      } else {
        console.error(
          assignmentsResult.reason
        );
      }

      let careRecordsState:
        LoadState = "error";

      if (
        patientsResult.status ===
        "fulfilled"
      ) {
        const loadedPatientRows =
          patientsResult.value;

        setPatientRows(
          loadedPatientRows
        );

        const loadedCareRecords =
          await loadTodayCareRecordRows(
            loadedPatientRows
          );

        if (!isMounted) {
          return;
        }

        setTodayCareRecordRows(
          loadedCareRecords
        );

        careRecordsState =
          loadedCareRecords.some(
            (item) =>
              item.loadFailed
          )
            ? "error"
            : "success";
      } else {
        console.error(
          patientsResult.reason
        );

        setPatientRows([]);
        setTodayCareRecordRows([]);
      }

      setLoadState({
        profile:
          profileResult.status ===
          "fulfilled"
            ? "success"
            : "error",

        assignments:
          assignmentsResult.status ===
          "fulfilled"
            ? "success"
            : "error",

        patients:
          patientsResult.status ===
          "fulfilled"
            ? "success"
            : "error",

        careRecords:
          careRecordsState,
      });
    }

    void loadDashboard();

    return () => {
      isMounted = false;
    };
  }, []);

  const pendingRequestCount = useMemo(
    () => assignments.filter((assignment) => assignment.status === "REQUESTED").length,
    [assignments]
  );

  const todayActivities = useMemo<TodayActivity[]>(
    () =>
      patientRows
        .flatMap((row) => {
          const tasks = getTodayScheduleTasks(row.schedule);

          return tasks.map((task, index) => ({
            id: [
              row.patient.assignment_id,
              task.time ?? "time",
              task.title ?? "task",
              index,
            ].join("-"),
            patientId: row.patient.patient_id,
            patientName: row.patient.patient_name,
            time: task.time ?? "시간 미정",
            title: task.title ?? "케어 항목",
            badge: task.priority?.trim() || task.category?.trim() || "계획",
          }));
        })
        .sort((first, second) => first.time.localeCompare(second.time, "ko")),
    [patientRows]
  );

  const todayPatientCount =
    useMemo(
      () =>
        new Set(
          todayActivities.map(
            (activity) =>
              activity.patientId
          )
        ).size,
      [todayActivities]
    );

  const weeklyPlannedHours =
    useMemo(
      () =>
        calculateCurrentWeekPlannedHours(
          patientRows
        ),
      [patientRows]
    );

  const todayChecklistSummary =
    useMemo<TodayChecklistSummary>(
      () =>
        buildTodayChecklistSummary(
          todayCareRecordRows
        ),
      [todayCareRecordRows]
    );

  const metrics: DashboardMetric[] = [
    {
      title: "담당 환자",
      value:
        loadState.patients ===
        "success"
          ? String(
              patientRows.length
            )
          : "-",
      description:
        "수락·진행 배정 기준",
      icon: "patients",
      tone:
        "from-purple-500 to-purple-400",
      href:
        "/caregiver/patients",
    },
    {
      title: "오늘 일정",
      value:
        loadState.patients ===
        "success"
          ? String(
              todayActivities.length
            )
          : "-",
      description:
        loadState.patients ===
        "success"
          ? (
              `환자 ${todayPatientCount}명 · ` +
              `일정 ${todayActivities.length}개`
            )
          : "일정 정보를 불러오는 중",
      icon: "schedule",
      tone: "from-blue-500 to-blue-400",
      href: "/caregiver/schedule?view=day",
    },
    {
      title:
        "체크리스트 완료율",
      value:
        loadState.careRecords ===
        "success"
          ? (
              `${todayChecklistSummary.rate}%`
            )
          : "-",
      description:
        loadState.careRecords ===
        "success"
          ? todayChecklistSummary.total >
            0
            ? (
                `오늘 ${todayChecklistSummary.total}개 중 ` +
                `${todayChecklistSummary.completed}개 완료`
              )
            : "진행 중인 돌봄 없음"
          : "일부 기록 조회 실패",
      icon: "checklist",
      tone:
        "from-emerald-500 to-emerald-400",
      href:
        "/caregiver/checklist",
    },
    {
      title: "금주 근무시간",
      value:
        loadState.patients ===
        "success"
          ? (
              `${formatHourValue(
                weeklyPlannedHours
              )}시간`
            )
          : "-",
      description:
        "최종 승인 케어 계획 기준",
      icon: "workHours",
      tone:
        "from-amber-400 to-yellow-400",
      href:
        "/caregiver/schedule",
    },
  ];

  const failedSections = (
    Object.entries(loadState) as Array<[keyof DashboardLoadState, LoadState]>
  )
    .filter(([, state]) => state === "error")
    .map(([key]) => sectionLabel[key]);

  const isLoading = Object.values(loadState).some((state) => state === "loading");
  const caregiverName = profile?.name?.trim() || "간병인";

  return (
    <>
      <header className="mb-6 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-blue-900 sm:text-3xl">
              안녕하세요, {caregiverName} 간병인님
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              {todayLabel || "오늘 날짜를 확인하는 중입니다."} · 오늘도 따뜻한 돌봄 부탁드립니다
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/caregiver/schedule"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              <AppIcon name="schedule" size={17}/>
              내 스케줄
            </Link>

            <Link
              href="/caregiver/checklist"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              <AppIcon name="records" size={17}/>
              오늘 기록 작성
            </Link>
          </div>
        </div>
      </header>

      {isLoading && (
        <section className="mb-5 rounded-2xl border border-blue-200 bg-blue-50 px-5 py-4 text-sm font-semibold text-blue-700">
          대시보드 정보를 불러오는 중입니다.
        </section>
      )}

      {failedSections.length > 0 && (
        <section
          className={`mb-5 rounded-2xl border px-5 py-4 text-sm font-semibold ${
            failedSections.length === 3
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-amber-200 bg-amber-50 text-amber-700"
          }`}
        >
          {failedSections.join(", ")} 정보를 불러오지 못했습니다. 정상적으로 조회된 영역은 계속 표시됩니다.
        </section>
      )}

      <section className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <Link
            key={metric.title}
            href={metric.href}
            className={`block rounded-3xl bg-gradient-to-r ${metric.tone} p-5 text-white shadow-sm transition hover:-translate-y-1 hover:shadow-md`}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold opacity-90">{metric.title}</p>
                <h2 className="mt-4 text-3xl font-bold">{metric.value}</h2>
                <p className="mt-2 text-xs font-semibold opacity-90">{metric.description}</p>
              </div>

              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/25 text-white">
                <AppIcon name={metric.icon} size={21} strokeWidth={2}/>
              </span>
            </div>
          </Link>
        ))}
      </section>

      <section className="mb-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <TodaySchedulePanel
          state={
            loadState.patients
          }
          activities={
            todayActivities
          }
        />

        <TodayChecklistPanel
          state={
            loadState.careRecords
          }
          rows={
            todayCareRecordRows
          }
          summary={
            todayChecklistSummary
          }
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <AssignedPatientsPanel
          state={
            loadState.patients
          }
          rows={
            patientRows
          }
        />

        <AssignmentRequestsPanel
          state={
            loadState.assignments
          }
          assignments={
            assignments
          }
          pendingCount={
            pendingRequestCount
          }
        />
      </section>
    </>
  );
}

function TodaySchedulePanel({
  state,
  activities,
}: {
  state: LoadState;
  activities: TodayActivity[];
}) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            오늘의 돌봄 일정
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            최종 승인된 케어 계획을
            기준으로 표시합니다.
          </p>
        </div>

        <Link
          href="/caregiver/schedule?view=day"
          className="shrink-0 text-sm font-semibold text-slate-500 transition hover:text-[#b85c3d]"
        >
          전체 보기 ›
        </Link>
      </div>

      {state === "loading" ? (
        <DashboardEmptyState
          text="오늘 일정을 불러오는 중입니다."
        />
      ) : state === "error" ? (
        <DashboardEmptyState
          text="오늘 일정을 불러오지 못했습니다."
        />
      ) : activities.length ===
        0 ? (
        <DashboardEmptyState
          text="오늘 예정된 돌봄 일정이 없습니다."
        />
      ) : (
        <div className="space-y-3">
          {activities
            .slice(0, 5)
            .map(
              (activity) => (
                <Link
                  key={
                    activity.id
                  }
                  href={
                    `/caregiver/patients/` +
                    `${activity.patientId}` +
                    "?tab=today-care"
                  }
                  className="block rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4 transition hover:border-[#b85c3d] hover:bg-[#fff5ef]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#b85c3d]">
                        {
                          activity.time
                        }
                      </p>

                      <h3 className="mt-2 truncate font-bold text-slate-900">
                        {
                          activity.title
                        }
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        {
                          activity.patientName
                        }
                      </p>
                    </div>

                    <span className="shrink-0 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600">
                      {
                        activity.badge
                      }
                    </span>
                  </div>
                </Link>
              )
            )}

          {activities.length > 5 && (
            <p className="pt-1 text-center text-xs font-semibold text-slate-400">
              외{" "}
              {
                activities.length -
                5
              }
              개 일정이 있습니다.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function TodayChecklistPanel({
  state,
  rows,
  summary,
}: {
  state: LoadState;
  rows: TodayCareRecordRow[];
  summary: TodayChecklistSummary;
}) {
  const checklistRows = rows.map((item) => ({
    ...item,
    checklistSummary: getTodayChecklistSummary(
      item.row,
      item.record,
    ),
  }));
  const pendingRows = checklistRows.filter(
    (item) => !item.loadFailed && item.checklistSummary.state === "PENDING",
  );
  const completedRows = checklistRows.filter(
    (item) => !item.loadFailed && item.checklistSummary.state === "COMPLETED",
  );
  const noTaskRows = checklistRows.filter(
    (item) => !item.loadFailed && item.checklistSummary.state === "NO_TASKS",
  );
  const failedRows = checklistRows.filter((item) => item.loadFailed);

  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            오늘의 체크리스트
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            저장된 돌봄 기록을
            기준으로 집계합니다.
          </p>
        </div>

        <Link
          href="/caregiver/checklist"
          className="shrink-0 text-sm font-semibold text-slate-500 transition hover:text-[#b85c3d]"
        >
          전체 보기 ›
        </Link>
      </div>

      <div className="mt-4 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-3.5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <p className="text-xs font-semibold text-slate-400">전체 완료율</p>
            <p className="text-2xl font-bold text-[#b85c3d]">
              {state === "success"
                ? `${summary.rate}%`
                : "-"}
            </p>
          </div>

          <p className="text-sm font-semibold text-slate-500">
            {summary.completed} /{" "}
            {summary.total}
          </p>
        </div>

        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white">
          <div
            className="h-full rounded-full bg-[#b85c3d] transition-all"
            style={{
              width:
                `${summary.rate}%`,
            }}
          />
        </div>
      </div>

      {state !== "loading" && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <ChecklistStateMetric
            label="진행 필요"
            count={pendingRows.length}
            tone="pending"
          />
          <ChecklistStateMetric
            label="오늘 완료"
            count={completedRows.length}
            tone="completed"
          />
          <ChecklistStateMetric
            label="일정 없음"
            count={noTaskRows.length}
            tone="empty"
          />
        </div>
      )}

      <div className="mt-4 space-y-3">
        {state === "loading" ? (
          <DashboardEmptyState
            text="체크리스트를 불러오는 중입니다."
          />
        ) : rows.length === 0 ? (
          <DashboardEmptyState
            text="오늘 기록할 진행 중 배정이 없습니다."
          />
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 pt-1">
              <h3 className="text-sm font-bold text-slate-800">진행이 필요한 환자</h3>
              <span className="text-xs font-semibold text-[#b85c3d]">
                {pendingRows.length}명
              </span>
            </div>

            {pendingRows.length === 0 ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-5 text-center text-sm font-semibold text-emerald-700">
                오늘 진행할 체크리스트를 모두 완료했습니다.
              </div>
            ) : (
              pendingRows.map((item) => (
                <DashboardChecklistPatientRow
                  key={item.row.patient.assignment_id}
                  item={item}
                />
              ))
            )}

            <ChecklistPatientGroup
              label="오늘 완료"
              rows={completedRows}
            />
            <ChecklistPatientGroup
              label="오늘 일정 없음"
              rows={noTaskRows}
            />

            {failedRows.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-700">
                {failedRows.length}명의 체크리스트 기록을 불러오지 못했습니다.
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function ChecklistStateMetric({
  label,
  count,
  tone,
}: {
  label: string;
  count: number;
  tone: "pending" | "completed" | "empty";
}) {
  const toneClass = {
    pending: "border-orange-200 bg-orange-50 text-orange-700",
    completed: "border-emerald-200 bg-emerald-50 text-emerald-700",
    empty: "border-slate-200 bg-slate-50 text-slate-600",
  }[tone];

  return (
    <div className={`min-w-0 rounded-xl border px-2 py-3 text-center ${toneClass}`}>
      <p className="truncate text-[11px] font-semibold sm:text-xs">{label}</p>
      <p className="mt-1 text-lg font-bold">{count}</p>
    </div>
  );
}

function DashboardChecklistPatientRow({
  item,
}: {
  item: TodayCareRecordRow & {
    checklistSummary: ReturnType<typeof getTodayChecklistSummary>;
  };
}) {
  const progress = item.checklistSummary;
  const nextTask = getTodayScheduleTasks(item.row.schedule).find(
    isScheduleChecklistTask,
  );
  const href =
    "/caregiver/checklist" +
    `?patientId=${encodeURIComponent(item.row.patient.patient_id)}`;

  return (
    <Link
      href={href}
      className="block rounded-2xl border border-orange-200 bg-orange-50/40 p-4 transition hover:border-[#b85c3d] hover:bg-[#fffaf6]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-bold text-slate-800">{item.row.patient.patient_name}</p>
            <span className="rounded-md border border-orange-200 bg-white px-2 py-0.5 text-[11px] font-bold text-orange-700">
              진행 필요
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {progress.completed} / {progress.total} 완료
          </p>
          {nextTask && (
            <p className="mt-2 truncate text-xs text-slate-600">
              다음 일정 {nextTask.time || "시간 미정"} · {nextTask.title || "케어 항목"}
            </p>
          )}
        </div>

        <span className="shrink-0 rounded-lg bg-[#b85c3d] px-3 py-2 text-xs font-bold text-white">
          {progress.completed === 0 ? "시작하기" : "계속하기"}
        </span>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white">
        <div
          className="h-full rounded-full bg-[#b85c3d]"
          style={{ width: `${progress.rate}%` }}
        />
      </div>
    </Link>
  );
}

function ChecklistPatientGroup({
  label,
  rows,
}: {
  label: string;
  rows: Array<
    TodayCareRecordRow & {
      checklistSummary: ReturnType<typeof getTodayChecklistSummary>;
    }
  >;
}) {
  if (rows.length === 0) {
    return null;
  }

  return (
    <details className="overflow-hidden rounded-2xl border border-[#ead7c8] bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-[#fffaf6]">
        <span>{label}</span>
        <span className="text-xs text-slate-400">{rows.length}명 · 펼쳐보기</span>
      </summary>
      <div className="divide-y divide-[#f0e2d6] border-t border-[#ead7c8]">
        {rows.map((item) => (
          <Link
            key={item.row.patient.assignment_id}
            href={
              "/caregiver/checklist" +
              `?patientId=${encodeURIComponent(item.row.patient.patient_id)}`
            }
            className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition hover:bg-[#fffaf6]"
          >
            <span className="font-semibold text-slate-700">
              {item.row.patient.patient_name}
            </span>
            <span className="text-xs text-slate-400">
              {item.checklistSummary.total > 0
                ? `${item.checklistSummary.completed} / ${item.checklistSummary.total} 완료`
                : "일정 없음"}
            </span>
          </Link>
        ))}
      </div>
    </details>
  );
}

function AssignedPatientsPanel({
  state,
  rows,
}: {
  state: LoadState;
  rows: AssignedPatientWithSchedule[];
}) {
  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            내 담당 환자
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            현재 수락하거나 돌봄
            진행 중인 환자입니다.
          </p>
        </div>

        <Link
          href="/caregiver/patients"
          className="text-sm font-semibold text-slate-500 transition hover:text-[#b85c3d]"
        >
          전체 보기 ›
        </Link>
      </div>

      {state === "loading" ? (
        <DashboardEmptyState
          text="담당 환자를 불러오는 중입니다."
        />
      ) : state === "error" ? (
        <DashboardEmptyState
          text="담당 환자를 불러오지 못했습니다."
        />
      ) : rows.length === 0 ? (
        <DashboardEmptyState
          text="현재 배정된 환자가 없습니다."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {rows
            .slice(0, 4)
            .map((row) => (
              <PatientCard
                key={
                  row.patient
                    .patient_id
                }
                row={row}
              />
            ))}
        </div>
      )}
    </section>
  );
}

function AssignmentRequestsPanel({
  state,
  assignments,
  pendingCount,
}: {
  state: LoadState;
  assignments: CaregiverAssignment[];
  pendingCount: number;
}) {
  const visibleAssignments =
    [...assignments]
      .sort(
        (first, second) => {
          if (
            first.status ===
              "REQUESTED" &&
            second.status !==
              "REQUESTED"
          ) {
            return -1;
          }

          if (
            first.status !==
              "REQUESTED" &&
            second.status ===
              "REQUESTED"
          ) {
            return 1;
          }

          return (
            new Date(
              second.requested_at
            ).getTime() -
            new Date(
              first.requested_at
            ).getTime()
          );
        }
      )
      .slice(0, 4);

  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            받은 배정 요청
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            수락 대기{" "}
            {pendingCount}건
          </p>
        </div>

        <Link
          href="/caregiver/requests"
          className="shrink-0 text-sm font-semibold text-slate-500 transition hover:text-[#b85c3d]"
        >
          전체 보기 ›
        </Link>
      </div>

      <div className="mt-5 space-y-3">
        {state === "loading" ? (
          <DashboardEmptyState
            text="배정 요청을 불러오는 중입니다."
          />
        ) : state === "error" ? (
          <DashboardEmptyState
            text="배정 요청을 불러오지 못했습니다."
          />
        ) : visibleAssignments
            .length === 0 ? (
          <DashboardEmptyState
            text="받은 배정 요청이 없습니다."
          />
        ) : (
          visibleAssignments.map(
            (assignment) => (
              <Link
                key={
                  assignment.id
                }
                href="/caregiver/requests"
                className="block rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4 transition hover:border-[#b85c3d]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-900">
                      {
                        assignment.patient_name ??
                        "환자 이름 미입력"
                      }
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {formatAssignmentPeriod(
                        assignment.start_date,
                        assignment.end_date
                      )}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-md border px-2 py-1 text-xs font-semibold ${
                      assignment.status ===
                      "REQUESTED"
                        ? "border-amber-200 bg-amber-50 text-amber-700"
                        : "border-blue-200 bg-blue-50 text-blue-600"
                    }`}
                  >
                    {
                      assignmentStatusLabel[
                        assignment.status
                      ] ??
                      assignment.status
                    }
                  </span>
                </div>

                {assignment.memo && (
                  <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-500">
                    {
                      assignment.memo
                    }
                  </p>
                )}
              </Link>
            )
          )
        )}
      </div>
    </section>
  );
}

function PatientCard({ row }: { row: AssignedPatientWithSchedule }) {
  const patient = row.patient;
  const todayTasks = getTodayScheduleTasks(row.schedule);
  const nextTask = todayTasks[0];
  const statusText = assignmentStatusLabel[patient.assignment_status] ?? patient.assignment_status;
  const diagnosisText = patient.diagnosis?.trim() || "진단 정보 없음";
  const tagItems = Array.from(
    new Set(
      [
        diagnosisText,
        patient.cognitive_status?.trim(),
        patient.mobility_status?.trim(),
      ].filter(Boolean) as string[]
    )
  );
  const nextPlanText = !row.schedule
    ? "승인된 AI 스케줄 없음"
    : !nextTask
      ? "오늘 예정된 케어 항목 없음"
      : `${nextTask.time ?? "시간 미정"} · ${nextTask.title ?? "케어 항목"}`;

  return (
    <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-50 text-lg font-bold text-blue-500">
          {patient.patient_name[0]}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-slate-900">{patient.patient_name}</h3>
            <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-600">
              {statusText}
            </span>
          </div>

          <p className="mt-2 truncate text-sm text-slate-500">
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

      <div className="mt-5 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-semibold text-blue-900">오늘 케어 계획</span>
          <span className="font-bold text-blue-500">{todayTasks.length}개 항목</span>
        </div>

        <p className="mt-3 text-xs text-slate-500">{nextPlanText}</p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <Link
          href={`/caregiver/patients/${patient.patient_id}`}
          className="text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
        >
          상세 ›
        </Link>

        <Link
          href={`/caregiver/patients/${patient.patient_id}?tab=today-care`}
          className="rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
        >
          오늘 케어
        </Link>
      </div>
    </article>
  );
}

function DashboardEmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#ead7c8] bg-white px-4 py-12 text-center text-sm text-slate-400">
      {text}
    </div>
  );
}

function QuickLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="rounded-lg border border-[#ead7c8] px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
    >
      {label}
    </Link>
  );
}

async function loadTodayCareRecordRows(
  rows: AssignedPatientWithSchedule[]
): Promise<TodayCareRecordRow[]> {
  const careDate =
    getKoreaDateKey();

  const activeRows =
    rows.filter(
      (row) =>
        row.patient
          .assignment_status ===
        "ACTIVE"
    );

  return Promise.all(
    activeRows.map(
      async (
        row
      ): Promise<TodayCareRecordRow> => {
        try {
          const record =
            await getDailyCareRecord(
              row.patient
                .assignment_id,
              careDate
            );

          return {
            row,
            record,
            loadFailed: false,
          };
        } catch (error) {
          if (
            error instanceof
              ApiError &&
            error.status === 404
          ) {
            return {
              row,
              record: null,
              loadFailed: false,
            };
          }

          console.error(
            "[CAREGIVER_DASHBOARD_CARE_RECORD_FAILED]",
            {
              status:
                error instanceof
                ApiError
                  ? error.status
                  : "UNKNOWN",
            }
          );

          return {
            row,
            record: null,
            loadFailed: true,
          };
        }
      }
    )
  );
}

function getCompletedChecklistCount(
  record: CareRecordResponse | null
) {
  if (!record) {
    return 0;
  }

  return Object.values(
    record.checklist
  ).filter(
    (item) =>
      item.checked
  ).length;
}

function buildTodayChecklistSummary(
  rows: TodayCareRecordRow[]
): TodayChecklistSummary {
  let completed = 0;
  let total = 0;

  rows.forEach((item) => {
    if (item.loadFailed) {
      return;
    }

    const progress =
      getScheduleChecklistProgress(
        item.row,
        item.record
      );

    completed +=
      progress.completed;

    total +=
      progress.total;
  });

  return {
    completed,
    total,
    rate:
      total > 0
        ? Math.round(
            (
              completed /
              total
            ) * 100
          )
        : 0,
  };
}

function calculateCurrentWeekPlannedHours(
  rows: AssignedPatientWithSchedule[],
  referenceDate = new Date()
) {
  const weekDates =
    getCurrentWeekDates(
      referenceDate
    );

  return weekDates.reduce(
    (weekTotal, date) =>
      weekTotal +
      rows.reduce(
        (patientTotal, row) =>
          patientTotal +
          getScheduleTasksForDate(
            row.schedule,
            date
          ).reduce(
            (
              taskTotal,
              task
            ) =>
              taskTotal +
              getTaskDurationHours(
                task.time
              ),
            0
          ),
        0
      ),
    0
  );
}

function getCurrentWeekDates(
  referenceDate: Date
) {
  const monday =
    new Date(referenceDate);

  monday.setHours(
    12,
    0,
    0,
    0
  );

  const day =
    monday.getDay();

  const differenceToMonday =
    day === 0
      ? -6
      : 1 - day;

  monday.setDate(
    monday.getDate() +
      differenceToMonday
  );

  return Array.from(
    {
      length: 7,
    },
    (_, index) => {
      const date =
        new Date(monday);

      date.setDate(
        monday.getDate() +
          index
      );

      return date;
    }
  );
}

function getTaskDurationHours(
  value: string | undefined
) {
  const rawValue =
    value?.trim() ?? "";

  if (!rawValue) {
    return 0;
  }

  const matches =
    Array.from(
      rawValue.matchAll(
        /(?:(오전|오후|am|pm)\s*)?(\d{1,2})(?::(\d{2}))?/gi
      )
    );

  if (matches.length === 0) {
    return 0;
  }

  const start =
    parseClockMatch(
      matches[0],
      null
    );

  if (!start) {
    return 0;
  }

  // 단일 시각은 기존 스케줄
  // 충돌 규칙과 동일하게
  // 1시간 일정으로 계산합니다.
  if (matches.length === 1) {
    return 1;
  }

  const end =
    parseClockMatch(
      matches[1],
      start.meridiem
    );

  if (!end) {
    return 1;
  }

  let duration =
    end.value -
    start.value;

  if (duration <= 0) {
    duration += 24;
  }

  return duration;
}

function parseClockMatch(
  match: RegExpMatchArray,
  inheritedMeridiem:
    string | null
) {
  const meridiem =
    (
      match[1] ??
      inheritedMeridiem
    )?.toLowerCase() ??
    null;

  let hour =
    Number(match[2]);

  const minute =
    Number(
      match[3] ?? 0
    );

  if (
    !Number.isFinite(hour) ||
    !Number.isFinite(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  if (
    meridiem === "오후" ||
    meridiem === "pm"
  ) {
    if (hour < 12) {
      hour += 12;
    }
  }

  if (
    meridiem === "오전" ||
    meridiem === "am"
  ) {
    if (hour === 12) {
      hour = 0;
    }
  }

  return {
    value:
      hour +
      minute / 60,
    meridiem,
  };
}

function formatHourValue(
  value: number
) {
  return Number.isInteger(
    value
  )
    ? String(value)
    : value.toFixed(1);
}

function formatAssignmentPeriod(
  startDate: string,
  endDate: string
) {
  return (
    `${startDate.replaceAll(
      "-",
      "."
    )} ~ ` +
    endDate.replaceAll(
      "-",
      "."
    )
  );
}

function formatTodayLabel(date: Date) {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(date);
}
