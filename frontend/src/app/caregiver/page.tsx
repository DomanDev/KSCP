"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  getAgeText,
  getGenderText,
  getMyCaregiverProfile,
  getReceivedAssignments,
  getTodayScheduleTasks,
  loadAssignedPatientsWithSchedules,
  type AssignedPatientWithSchedule,
  type CaregiverAssignment,
  type CaregiverProfileResponse,
} from "./_lib/caregiverApi";

type LoadState =
  | "loading"
  | "success"
  | "error";

type DashboardLoadState = {
  profile: LoadState;
  assignments: LoadState;
  patients: LoadState;
};

type DashboardMetric = {
  title: string;
  value: string;
  description: string;
  icon: string;
  tone: string;
};

type TodayActivity = {
  id: string;
  patientId: string;
  patientName: string;
  time: string;
  title: string;
  badge: string;
};

type WeeklyWorkItem = {
  day: string;
  date: string;
  hours: number | null;
};

const initialLoadState: DashboardLoadState = {
  profile: "loading",
  assignments: "loading",
  patients: "loading",
};

const sectionLabel: Record<
  keyof DashboardLoadState,
  string
> = {
  profile: "간병인 프로필",
  assignments: "받은 배정 요청",
  patients: "담당 환자와 스케줄",
};

const assignmentStatusLabel: Record<
  string,
  string
> = {
  ACCEPTED: "수락됨",
  ACTIVE: "진행중",
};

export default function CaregiverDashboardPage() {
  const [
    profile,
    setProfile,
  ] = useState<
    CaregiverProfileResponse | null
  >(null);

  const [
    assignments,
    setAssignments,
  ] = useState<CaregiverAssignment[]>([]);

  const [
    patientRows,
    setPatientRows,
  ] = useState<
    AssignedPatientWithSchedule[]
  >([]);

  const [
    loadState,
    setLoadState,
  ] = useState<DashboardLoadState>(
    initialLoadState
  );

  const [
    todayLabel,
    setTodayLabel,
  ] = useState("");

  useEffect(() => {
    let isMounted = true;

    setTodayLabel(
      formatTodayLabel(new Date())
    );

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
        setProfile(profileResult.value);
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

      if (
        patientsResult.status ===
        "fulfilled"
      ) {
        setPatientRows(
          patientsResult.value
        );
      } else {
        console.error(
          patientsResult.reason
        );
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
      });
    }

    void loadDashboard();

    return () => {
      isMounted = false;
    };
  }, []);

  const pendingRequestCount =
    useMemo(
      () =>
        assignments.filter(
          (assignment) =>
            assignment.status ===
            "REQUESTED"
        ).length,
      [assignments]
    );

  const todayActivities =
    useMemo<TodayActivity[]>(
      () =>
        patientRows
          .flatMap((row) => {
            const tasks =
              getTodayScheduleTasks(
                row.schedule
              );

            return tasks.map(
              (task, index) => ({
                id: [
                  row.patient
                    .assignment_id,
                  task.time ??
                    "time",
                  task.title ??
                    "task",
                  index,
                ].join("-"),
                patientId:
                  row.patient
                    .patient_id,
                patientName:
                  row.patient
                    .patient_name,
                time:
                  task.time ??
                  "시간 미정",
                title:
                  task.title ??
                  "케어 항목",
                badge:
                  task.priority
                    ?.trim() ||
                  task.category
                    ?.trim() ||
                  "계획",
              })
            );
          })
          .sort((first, second) =>
            first.time.localeCompare(
              second.time,
              "ko"
            )
          ),
      [patientRows]
    );

  const weeklyWorkHours =
    useMemo(
      () =>
        buildCurrentWeekRows(),
      []
    );

  const hourlyRateNumber =
    profile?.base_hourly_rate === null ||
    profile?.base_hourly_rate ===
      undefined
      ? null
      : Number(
          profile.base_hourly_rate
        );

  const hourlyRateDescription =
    hourlyRateNumber !== null &&
    Number.isFinite(
      hourlyRateNumber
    )
      ? `시간당 ₩${hourlyRateNumber.toLocaleString(
          "ko-KR"
        )} 기준`
      : "시급 정보 없음";

  const metrics: DashboardMetric[] = [
    {
      title: "금주 근무시간",
      value: "-",
      description:
        "근무 기록 API 연동 후 제공",
      icon: "◷",
      tone:
        "from-blue-500 to-blue-400",
    },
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
        "활성 배정 기준",
      icon: "♙",
      tone:
        "from-purple-500 to-purple-400",
    },
    {
      title: "금주 완료율",
      value: "-",
      description:
        "체크리스트 저장 연동 후 제공",
      icon: "✓",
      tone:
        "from-emerald-500 to-emerald-400",
    },
    {
      title: "금주 예상 수입",
      value: "-",
      description:
        hourlyRateDescription,
      icon: "ⓢ",
      tone:
        "from-amber-400 to-yellow-400",
    },
  ];

  const failedSections =
    (
      Object.entries(
        loadState
      ) as Array<
        [
          keyof DashboardLoadState,
          LoadState
        ]
      >
    )
      .filter(
        ([, state]) =>
          state === "error"
      )
      .map(
        ([key]) =>
          sectionLabel[key]
      );

  const isLoading =
    Object.values(
      loadState
    ).some(
      (state) =>
        state === "loading"
    );

  const caregiverName =
    profile?.name?.trim() ||
    "간병인";

  return (
    <>
      <header className="mb-6 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-blue-900 sm:text-3xl">
              안녕하세요,{" "}
              {caregiverName}{" "}
              간병인님
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              {todayLabel ||
                "오늘 날짜를 확인하는 중입니다."}{" "}
              · 오늘도 따뜻한
              돌봄 부탁드립니다
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/caregiver/schedule"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              <span>▦</span>
              내 스케줄
            </Link>

            <Link
              href="/caregiver/care-records"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              <span>✎</span>
              오늘 기록 작성
            </Link>
          </div>
        </div>
      </header>

      {isLoading && (
        <section className="mb-5 rounded-2xl border border-blue-200 bg-blue-50 px-5 py-4 text-sm font-semibold text-blue-700">
          대시보드 정보를
          불러오는 중입니다.
        </section>
      )}

      {failedSections.length >
        0 && (
        <section
          className={`mb-5 rounded-2xl border px-5 py-4 text-sm font-semibold ${
            failedSections.length ===
            3
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-amber-200 bg-amber-50 text-amber-700"
          }`}
        >
          {failedSections.join(
            ", "
          )}{" "}
          정보를 불러오지
          못했습니다. 정상적으로
          조회된 영역은 계속
          표시됩니다.
        </section>
      )}

      <section className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {metrics.map(
          (metric) => (
            <article
              key={metric.title}
              className={`rounded-3xl bg-gradient-to-r ${metric.tone} p-5 text-white shadow-sm`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold opacity-90">
                    {metric.title}
                  </p>

                  <h2 className="mt-4 text-3xl font-bold">
                    {metric.value}
                  </h2>

                  <p className="mt-2 text-xs font-semibold opacity-90">
                    {
                      metric.description
                    }
                  </p>
                </div>

                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/30 text-lg font-bold">
                  {metric.icon}
                </span>
              </div>
            </article>
          )
        )}
      </section>

      <section className="mb-6 overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#ead7c8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <span className="text-slate-500">
              ◷
            </span>

            <h2 className="font-bold text-slate-900">
              금주 근무시간
            </h2>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>주간 한도</span>

            <div className="h-2 w-32 rounded-full bg-slate-100">
              <div
                className="h-2 rounded-full bg-[#b85c3d]"
                style={{
                  width: "0%",
                }}
              />
            </div>

            <span className="font-semibold text-slate-700">
              -
            </span>
          </div>
        </div>

        <div className="grid min-h-[210px] items-end gap-4 px-5 pb-6 pt-10 sm:grid-cols-7">
          {weeklyWorkHours.map(
            (item) => {
              const barHeight =
                item.hours === null
                  ? 4
                  : Math.max(
                      8,
                      Math.round(
                        (item.hours /
                          8) *
                          120
                      )
                    );

              return (
                <div
                  key={`${item.day}-${item.date}`}
                  className="flex flex-col items-center gap-3"
                >
                  <div className="flex h-32 w-full max-w-32 items-end justify-center border-b border-slate-200">
                    <div
                      className="w-10 rounded-t-xl bg-[#b85c3d]/80 transition-all"
                      style={{
                        height: `${barHeight}px`,
                      }}
                      title={
                        item.hours ===
                        null
                          ? "근무 기록 API 연동 후 제공"
                          : `${item.hours}시간`
                      }
                    />
                  </div>

                  <div className="text-center text-xs text-slate-500">
                    <p className="font-semibold text-slate-600">
                      {item.day}
                    </p>

                    <p className="mt-1">
                      {item.date}
                    </p>

                    <p className="mt-1 font-bold text-[#b85c3d]">
                      {item.hours ===
                      null
                        ? "-"
                        : `${item.hours}h`}
                    </p>
                  </div>
                </div>
              );
            }
          )}
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.45fr_0.72fr]">
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[#8b5cf6]">
                ♙
              </span>

              <h2 className="text-xl font-bold text-slate-900">
                내 담당 환자
              </h2>
            </div>

            <Link
              href="/caregiver/patients"
              className="text-sm font-semibold text-slate-500 transition hover:text-[#b85c3d]"
            >
              전체 보기 ›
            </Link>
          </div>

          {loadState.patients ===
          "loading" ? (
            <DashboardEmptyState text="담당 환자를 불러오는 중입니다." />
          ) : loadState.patients ===
            "error" ? (
            <DashboardEmptyState text="담당 환자를 불러오지 못했습니다." />
          ) : patientRows.length ===
            0 ? (
            <DashboardEmptyState text="현재 배정된 환자가 없습니다." />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {patientRows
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
        </div>

        <aside className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
            <div className="flex items-center gap-2">
              <span className="text-[#8b5cf6]">
                ◷
              </span>

              <h2 className="font-bold text-slate-900">
                오늘 활동
              </h2>

              <span className="rounded-md border border-[#ead7c8] px-2 py-0.5 text-xs font-bold text-slate-500">
                {loadState.patients ===
                "success"
                  ? todayActivities.length
                  : "-"}
              </span>
            </div>

            <Link
              href="/caregiver/patients"
              className="text-sm font-semibold text-slate-500 transition hover:text-[#b85c3d]"
            >
              환자 목록
            </Link>
          </div>

          <div className="p-5">
            {loadState.patients ===
            "loading" ? (
              <DashboardEmptyState text="오늘 활동을 불러오는 중입니다." />
            ) : loadState.patients ===
              "error" ? (
              <DashboardEmptyState text="오늘 활동을 불러오지 못했습니다." />
            ) : todayActivities.length >
              0 ? (
              <div className="space-y-3">
                {todayActivities.map(
                  (activity) => (
                    <Link
                      key={
                        activity.id
                      }
                      href={`/caregiver/patients/${activity.patientId}?tab=today-care`}
                      className="block rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4 transition hover:border-[#b85c3d]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-[#b85c3d]">
                            {
                              activity.time
                            }
                          </p>

                          <h3 className="mt-1 font-bold text-slate-800">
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

                        <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600">
                          {
                            activity.badge
                          }
                        </span>
                      </div>
                    </Link>
                  )
                )}
              </div>
            ) : (
              <DashboardEmptyState text="오늘 배정 기간 내 케어 계획이 없습니다." />
            )}

            <div className="mt-6 border-t border-[#f0e2d6] pt-4">
              <p className="mb-2 text-xs font-semibold text-slate-400">
                빠른 이동
              </p>

              <div className="flex flex-wrap gap-2">
                <QuickLink
                  href="/caregiver/schedule"
                  label="▦ 스케줄"
                />

                <QuickLink
                  href="/caregiver/checklist"
                  label="☑ 체크리스트"
                />

                <QuickLink
                  href="/caregiver/care-records"
                  label="▤ 케어 기록"
                />
              </div>
            </div>
          </div>
        </aside>
      </section>
    </>
  );
}

function PatientCard({
  row,
}: {
  row: AssignedPatientWithSchedule;
}) {
  const patient = row.patient;

  const todayTasks =
    getTodayScheduleTasks(
      row.schedule
    );

  const nextTask =
    todayTasks[0];

  const statusText =
    assignmentStatusLabel[
      patient.assignment_status
    ] ??
    patient.assignment_status;

  const diagnosisText =
    patient.diagnosis?.trim() ||
    "진단 정보 없음";

  const tagItems = Array.from(
    new Set(
      [
        diagnosisText,
        patient.cognitive_status
          ?.trim(),
        patient.mobility_status
          ?.trim(),
      ].filter(Boolean) as string[]
    )
  );

  const nextPlanText =
    !row.schedule
      ? "승인된 AI 스케줄 없음"
      : !nextTask
        ? "오늘 예정된 케어 항목 없음"
        : `${
            nextTask.time ??
            "시간 미정"
          } · ${
            nextTask.title ??
            "케어 항목"
          }`;

  return (
    <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-50 text-lg font-bold text-blue-500">
          {
            patient.patient_name[
              0
            ]
          }
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-slate-900">
              {
                patient.patient_name
              }
            </h3>

            <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-600">
              {statusText}
            </span>
          </div>

          <p className="mt-2 truncate text-sm text-slate-500">
            {getAgeText(
              patient.birth_date
            )}{" "}
            ·{" "}
            {getGenderText(
              patient.gender
            )}{" "}
            · {diagnosisText}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {tagItems.map(
          (tag) => (
            <span
              key={tag}
              className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600"
            >
              {tag}
            </span>
          )
        )}
      </div>

      <div className="mt-5 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-semibold text-blue-900">
            오늘 케어 계획
          </span>

          <span className="font-bold text-blue-500">
            {todayTasks.length}개
            항목
          </span>
        </div>

        <p className="mt-3 text-xs text-slate-500">
          {nextPlanText}
        </p>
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

function DashboardEmptyState({
  text,
}: {
  text: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#ead7c8] bg-white px-4 py-12 text-center text-sm text-slate-400">
      {text}
    </div>
  );
}

function QuickLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-lg border border-[#ead7c8] px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
    >
      {label}
    </Link>
  );
}

function buildCurrentWeekRows(
    referenceDate = new Date()
  ): WeeklyWorkItem[] {
    const monday =
      new Date(referenceDate);

    monday.setHours(
      12,
      0,
      0,
      0
    );

  const currentDay =
    monday.getDay();

  const differenceToMonday =
    currentDay === 0
      ? -6
      : 1 - currentDay;

  monday.setDate(
    monday.getDate() +
      differenceToMonday
  );

  const dayLabels = [
    "월",
    "화",
    "수",
    "목",
    "금",
    "토",
    "일",
  ];

  return dayLabels.map(
    (day, index) => {
      const date =
        new Date(monday);

      date.setDate(
        monday.getDate() +
          index
      );

      return {
        day,
        date: `${
          date.getMonth() + 1
        }/${date.getDate()}`,
        hours: null,
      };
    }
  );
}

function formatTodayLabel(
  date: Date
) {
  return new Intl.DateTimeFormat(
    "ko-KR",
    {
      timeZone:
        "Asia/Seoul",
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "long",
    }
  ).format(date);
}