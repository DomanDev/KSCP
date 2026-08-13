"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiClient } from "@/lib/apiClient";
import {
  formatAssignmentHourlyRate,
  formatAssignmentPeriod,
  getAssignmentStatusBadgeClass,
  getAssignmentStatusLabel,
  getCurrentPatientAssignment,
  getGuardianCaregiverAssignments,
  getPatientAssignments,
  type GuardianCaregiverAssignment,
} from "./_lib/caregiverAssignmentApi";
import CareProgressSteps
  from "./_components/CareProgressSteps";
import {
  AppIcon,
  type AppIconName,
} from "@/components/icons/AppIcon";

type PatientApiResponse = {
  id: string;
  guardian_id: string;
  name: string;
  birth_date: string | null;
  gender: string | null;
  relation: string | null;
  phone: string | null;
  diagnosis: string | null;
  cognitive_status: string | null;
  mobility_status: string | null;
  address: string | null;
  memo: string | null;
  care_status: string;
  profile: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};


type UserMeResponse = {
  id: string;
  email: string;
  name: string | null;
  role: string;
  is_active: boolean;
  is_verified: boolean;
};

type ScheduleTask = {
  time?: string;
  category?: string;
  title?: string;
  detail?: string;
  reason?: string;
  priority?: string;
};


type DaySchedule = {
  day?: string;
  tasks?: ScheduleTask[];
};


type CareScheduleResult = {
  format?: string;
  weeklySchedule?: DaySchedule[];
};


type UserResultApiResponse = {
  id: string;

  patient_id: string | null;
  patient_name: string | null;

  survey_response_id: string;
  ai_report_id: string;

  result: CareScheduleResult | null;

  approved_at: string | null;
  created_at: string;
  updated_at: string;
};


type BillingCostPreviewRow = {
  id: string;
  assignment_id: string;
  patient_id: string;
  caregiver_id: string;
  patient_name: string;
  caregiver_name: string;
  hourly_rate: string | number | null;
  start_date: string;
  end_date: string;
  status: string;
  memo: string | null;
  care_record_count: number;
  recorded_minutes: number | null;
  night_minutes: number;
  holiday_minutes: number;
  needs_manual_hours: boolean;
  created_at: string;
  updated_at: string;
};


type DashboardPatient = {
  id: string;
  name: string;
  age: string;
  gender: string;
  condition: string;

  careStatus: string;
  status: string;
  statusClassName: string;

  assignment:
    GuardianCaregiverAssignment
    | null;

  pendingRequestCount: number;
};

type TodayActivity = {
  id: string;
  patientId: string;
  patientName: string;

  time: string;
  title: string;
  detail: string;
};

type GuardianSummaryCard = {
  title: string;
  value: string;
  description: string;
  href: string;
  bg: string;
  icon: AppIconName;
};

const patientActions: Array<{
  label: string;
  icon: AppIconName;
  getHref: (
    patientId: string
  ) => string;
}> = [
  {
    label: "AI 케어 스케줄",
    icon: "aiSchedule",
    getHref: (
      patientId: string
    ) =>
      `/guardian/ai-schedule?patientId=${patientId}`,
  },
  {
    label: "메모",
    icon: "messages",
    getHref: (
      patientId: string
    ) =>
      `/guardian/patients/${patientId}?tab=memo`,
  },
  {
    label: "케어 기록",
    icon: "records",
    getHref: (
      patientId: string
    ) =>
      `/guardian/patients/${patientId}?tab=care-records`,
  },
];


const weekdayAliases: Record<
  string,
  string
> = {
  월: "월요일",
  화: "화요일",
  수: "수요일",
  목: "목요일",
  금: "금요일",
  토: "토요일",
  일: "일요일",

  Monday: "월요일",
  Tuesday: "화요일",
  Wednesday: "수요일",
  Thursday: "목요일",
  Friday: "금요일",
  Saturday: "토요일",
  Sunday: "일요일",
};


export default function GuardianPage() {
  const [
    patientRows,
    setPatientRows,
  ] = useState<
    PatientApiResponse[]
  >([]);

  const [
    assignments,
    setAssignments,
  ] = useState<
    GuardianCaregiverAssignment[]
  >([]);

  const [
    resultRows,
    setResultRows,
  ] = useState<
    UserResultApiResponse[]
  >([]);

  const [
    totalBillingAmount,
    setTotalBillingAmount,
  ] = useState<number | null>(null);

  const [
    guardianName,
    setGuardianName,
  ] = useState("보호자");

  const [
    todayLabel,
    setTodayLabel,
  ] = useState("");

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState("");

  const [
    warningMessage,
    setWarningMessage,
  ] = useState("");


  useEffect(() => {
    let isMounted = true;

    setTodayLabel(
      formatTodayLabel()
    );

    async function fetchDashboardData() {
      try {
        setIsLoading(true);
        setErrorMessage("");
        setWarningMessage("");

        const [
          meResult,
          patientResult,
          assignmentResult,
          finalResultRows,
          billingPreviewRows,
        ] = await Promise.allSettled([
          apiClient<UserMeResponse>(
            "/api/auth/me"
          ),

          apiClient<
            PatientApiResponse[]
          >(
            "/api/patients/"
          ),

          getGuardianCaregiverAssignments(),

          apiClient<
            UserResultApiResponse[]
          >(
            "/api/results/me"
          ),

          apiClient<
            BillingCostPreviewRow[]
          >(
            "/api/guardian/billing/cost-previews"
          ),
        ]);

        if (
          meResult.status === "rejected" ||
          patientResult.status === "rejected"
        ) {
          throw new Error(
            "Required guardian dashboard data failed to load."
          );
        }

        if (!isMounted) {
          return;
        }

        const me = meResult.value;
        const patientRows = patientResult.value;
        const assignmentRows =
          assignmentResult.status === "fulfilled"
            ? assignmentResult.value
            : [];
        const approvedResultRows =
          finalResultRows.status === "fulfilled"
            ? finalResultRows.value
            : [];
        const billingRows =
          billingPreviewRows.status === "fulfilled"
            ? billingPreviewRows.value
            : null;

        setGuardianName(
          me.name?.trim() ||
            getFallbackNameFromEmail(
              me.email
            )
        );

        setPatientRows(
          patientRows
        );

        setAssignments(
          assignmentRows
        );

        setResultRows(
          approvedResultRows
        );

        setTotalBillingAmount(
          billingRows === null
            ? null
            : calculateTotalBillingAmount(
                billingRows
              )
        );

        if (
          assignmentResult.status === "rejected" ||
          finalResultRows.status === "rejected" ||
          billingPreviewRows.status === "rejected"
        ) {
          setWarningMessage(
            "일부 배정, 승인 결과 또는 청구 금액 정보를 불러오지 못했습니다. 다른 대시보드 정보는 정상적으로 표시합니다."
          );
        }

      } catch (error) {
        console.error(error);

        if (!isMounted) {
          return;
        }

        setTotalBillingAmount(null);
        setErrorMessage(
          "대시보드 정보를 불러오지 못했습니다. 로그인 상태와 백엔드 서버를 확인해 주세요."
        );

      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void fetchDashboardData();

    return () => {
      isMounted = false;
    };
  }, []);

  const allDashboardPatients =
    useMemo<DashboardPatient[]>(
      () =>
        patientRows.map(
          (patient) =>
            mapPatientToDashboardItem(
              patient,
              assignments
            )
        ),
      [
        patientRows,
        assignments,
      ]
    );

  const dashboardPatients =
    useMemo(
      () =>
        allDashboardPatients.slice(
          0,
          4
        ),
      [allDashboardPatients]
    );


  const inProgressCareCount =
    useMemo(
      () =>
        allDashboardPatients.filter(
          (patient) =>
            patient.careStatus ===
              "ACCEPTED" ||
            patient.careStatus ===
              "ACTIVE"
        ).length,
      [allDashboardPatients]
    );

  const pendingCount =
    useMemo(
      () =>
        allDashboardPatients.filter(
          (patient) =>
            patient.careStatus ===
            "REQUESTED"
        ).length,
      [allDashboardPatients]
    );

  const todayActivities =
    useMemo(
      () =>
        buildTodayActivities(
          resultRows,
          patientRows
        ),
      [
        resultRows,
        patientRows,
      ]
    );


  const summaryCards =
    useMemo<
      GuardianSummaryCard[]
    >(
      () => [
        {
          title: "등록 환자",
          value: isLoading
            ? "-"
            : String(
                patientRows.length
              ),
          description: "명",
          href:
            "/guardian/patients",
          bg: "bg-blue-500",
          icon: "patients",
        },
        {
          title: "진행중 케어",
          value: isLoading
            ? "-"
            : String(
                inProgressCareCount
              ),
          description:
            "수락·진행 중",
          href:
            "/guardian/ai-schedule",
          bg: "bg-emerald-500",
          icon: "aiSchedule",
        },
        {
          title: "수락 대기",
          value: isLoading
            ? "-"
            : String(
                pendingCount
              ),
          description:
            pendingCount > 0
              ? "건 확인 필요"
              : "없음",
          href:
            "/guardian/caregivers",
          bg: "bg-yellow-500",
          icon: "caregivers",
        },
        {
          title: "총 청구액",
          value: isLoading
            ? "-"
            : formatBillingAmount(
                totalBillingAmount
              ),
          description:
            totalBillingAmount === null
              ? "연동 대기"
              : "예상 비용",
          href: "/guardian/billing",
          bg: "bg-violet-500",
          icon: "billing",
        },
      ],
      [
        inProgressCareCount,
        isLoading,
        patientRows.length,
        pendingCount,
        totalBillingAmount,
      ]
    );


  return (
    <>
      <header className="mb-6 rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-blue-900">
              안녕하세요,{" "}
              {guardianName} 보호자님 👋
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              {todayLabel ||
                "오늘 날짜를 불러오는 중입니다"}{" "}
              · 소중한 가족의 돌봄을
              함께합니다
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/guardian/caregivers"
              className="rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              간병인 배정
            </Link>

            <Link
              href="/guardian/patients/new"
              className="rounded-xl bg-[#b85c3d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              + 환자 등록
            </Link>
          </div>
        </div>
      </header>

      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map(
          (card) => (
            <Link
              key={card.title}
              href={card.href}
              className={`rounded-3xl ${card.bg} p-6 text-white shadow-sm transition hover:-translate-y-1 hover:shadow-md`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-semibold opacity-90">
                    {card.title}
                  </p>

                  <h2 className="mt-4 text-4xl font-bold">
                    {card.value}
                  </h2>

                  {card.description && (
                    <p className="mt-2 text-sm opacity-90">
                      {card.description}
                    </p>
                  )}
                </div>

                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/25 text-white">
                  <AppIcon
                    name={card.icon}
                    size={21}
                    strokeWidth={2}
                  />
                </span>
              </div>
            </Link>
          )
        )}
      </section>

      {isLoading && (
        <section className="mt-6 rounded-3xl border border-[#ead7c8] bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
          대시보드 정보를 불러오는
          중입니다.
        </section>
      )}

      {errorMessage && (
        <section className="mt-6 rounded-3xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-600">
          {errorMessage}
        </section>
      )}

      {warningMessage && (
        <section className="mt-6 rounded-3xl border border-amber-200 bg-amber-50 p-5 text-sm font-semibold text-amber-700">
          {warningMessage}
        </section>
      )}

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.45fr_0.8fr]">
        <div>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold">
              내 환자 현황
            </h2>

            <Link
              href="/guardian/patients"
              className="text-sm font-semibold text-slate-500 hover:text-[#b85c3d]"
            >
              전체 관리 ›
            </Link>
          </div>

          {!isLoading &&
          dashboardPatients.length ===
            0 ? (
            <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-10 text-center shadow-sm">
              <p className="text-lg font-bold text-slate-700">
                등록된 환자가 없습니다.
              </p>

              <p className="mt-2 text-sm text-slate-500">
                환자 등록 버튼을 눌러
                첫 환자를 등록해 주세요.
              </p>

              <Link
                href="/guardian/patients/new"
                className="mt-5 inline-flex rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
              >
                + 환자 등록
              </Link>
            </section>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {dashboardPatients.map(
                (patient) => (
                  <article
                    key={patient.id}
                    className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex min-w-0 items-center gap-4">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xl font-bold text-blue-500">
                          {getPatientInitial(
                            patient.name
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-xl font-bold">
                              {patient.name}
                            </h3>

                            <span
                              className={`rounded-md border px-2 py-1 text-xs font-semibold ${patient.statusClassName}`}
                            >
                              {
                                patient.status
                              }
                            </span>
                          </div>

                          <p className="mt-2 text-sm text-slate-500">
                            {patient.age} ·{" "}
                            {patient.gender} ·{" "}
                            {
                              patient.condition
                            }
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6">
                      <CareProgressSteps
                        status={
                          patient.careStatus
                        }
                      />
                    </div>

                    {patient.assignment ? (
                      <div className="mt-5 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[#b85c3d]">
                                <AppIcon
                                  name="caregivers"
                                  size={17}
                                  strokeWidth={2}
                                />
                              </span>

                              <p className="truncate font-bold text-slate-800">
                                {patient.assignment
                                  .caregiver_name ??
                                  "간병인 이름 없음"}
                              </p>

                              <span
                                className={
                                  `rounded-md border px-2 py-1 text-xs font-semibold ` +
                                  getAssignmentStatusBadgeClass(
                                    patient.assignment
                                      .status
                                  )
                                }
                              >
                                {getAssignmentStatusLabel(
                                  patient.assignment
                                    .status
                                )}
                              </span>
                            </div>

                            <p className="mt-2 text-sm text-slate-500">
                              {formatAssignmentHourlyRate(
                                patient.assignment
                                  .hourly_rate
                              )}
                            </p>

                            <p className="mt-1 text-xs text-slate-400">
                              {formatAssignmentPeriod(
                                patient.assignment
                                  .start_date,
                                patient.assignment
                                  .end_date
                              )}
                            </p>

                            {patient.pendingRequestCount >
                              1 && (
                              <p className="mt-2 text-xs font-semibold text-yellow-700">
                                현재 수락 대기 요청이
                                {" "}
                                {
                                  patient.pendingRequestCount
                                }
                                건 있습니다.
                              </p>
                            )}
                          </div>

                          <Link
                            href={
                              `/guardian/caregivers?patientId=` +
                              patient.id
                            }
                            className="inline-flex shrink-0 justify-center rounded-xl border border-[#ddcdbd] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                          >
                            요청 현황
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-5 rounded-2xl border border-dashed border-[#ead7c8] bg-[#fffaf6] p-4 text-center">
                        <p className="text-sm text-slate-500">
                          {patient.status}
                        </p>

                        <Link
                          href={
                            `/guardian/caregivers?patientId=` +
                            patient.id
                          }
                          className="mt-3 inline-flex rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
                        >
                          간병인 배정
                        </Link>
                      </div>
                    )}

                    <div className="mt-5 flex items-center justify-between">
                      <Link
                        href={`/guardian/patients/${patient.id}`}
                        className="text-sm font-semibold text-slate-600 hover:text-[#b85c3d]"
                      >
                        상세보기 ›
                      </Link>

                      <div className="flex gap-2 text-slate-500">
                        {patientActions.map(
                          (action) => (
                            <Link
                              key={
                                action.label
                              }
                              href={action.getHref(
                                patient.id
                              )}
                              className="group relative inline-flex h-8 w-8 items-center justify-center rounded-lg transition hover:bg-[#fff1e8] hover:text-[#b85c3d]"
                              aria-label={
                                action.label
                              }
                            >
                              <AppIcon
                                name={action.icon}
                                size={17}
                                strokeWidth={2}
                              />

                              <span className="pointer-events-none absolute bottom-10 left-1/2 z-20 hidden -translate-x-1/2 whitespace-nowrap rounded-xl border border-[#ead7c8] bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-lg group-hover:block">
                                {
                                  action.label
                                }
                              </span>
                            </Link>
                          )
                        )}
                      </div>
                    </div>
                  </article>
                )
              )}
            </div>
          )}
        </div>

        <aside className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#ead7c8] px-6 py-4">
            <div className="flex items-center gap-2">
              <span className="text-purple-500">
                <AppIcon
                  name="schedule"
                  size={18}
                  strokeWidth={2}
                />
              </span>

              <h2 className="font-bold">
                오늘 활동
              </h2>

              <span className="rounded-md border border-[#ead7c8] px-2 py-1 text-xs">
                {isLoading
                  ? "-"
                  : todayActivities.length}
              </span>
            </div>

            <Link
              href="/guardian/messages"
              className="text-sm font-semibold text-slate-500 hover:text-[#b85c3d]"
            >
              문의
            </Link>
          </div>

          <div className="p-6">
            {isLoading ? (
              <div className="rounded-3xl border border-dashed border-[#ead7c8] bg-[#fffaf6] p-10 text-center">
                <p className="text-sm text-slate-500">
                  오늘 활동을 불러오는
                  중입니다.
                </p>
              </div>
            ) : todayActivities.length ===
              0 ? (
              <div className="rounded-3xl border border-dashed border-[#ead7c8] bg-[#fffaf6] p-10 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white text-slate-300">
                  <AppIcon
                    name="schedule"
                    size={28}
                    strokeWidth={1.8}
                  />
                </div>

                <p className="mt-4 text-sm text-slate-500">
                  아직 오늘 활동이
                  없습니다
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {todayActivities
                  .slice(0, 6)
                  .map(
                    (activity) => (
                      <Link
                        key={
                          activity.id
                        }
                        href={`/guardian/ai-schedule?patientId=${activity.patientId}`}
                        className="block rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4 transition hover:border-[#b85c3d] hover:bg-white"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#b85c3d]">
                              {
                                activity.time
                              }
                            </p>

                            <p className="mt-2 font-bold text-slate-900">
                              {
                                activity.patientName
                              }
                            </p>

                            <p className="mt-1 text-sm font-semibold text-slate-700">
                              {
                                activity.title
                              }
                            </p>

                            {activity.detail && (
                              <p className="mt-1 text-xs leading-5 text-slate-500">
                                {
                                  activity.detail
                                }
                              </p>
                            )}
                          </div>

                          <span className="shrink-0 text-slate-400">
                            ›
                          </span>
                        </div>
                      </Link>
                    )
                  )}

                {todayActivities.length >
                  6 && (
                  <Link
                    href="/guardian/ai-schedule"
                    className="block rounded-xl border border-[#ead7c8] px-4 py-3 text-center text-sm font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                  >
                    나머지 일정 확인
                  </Link>
                )}
              </div>
            )}
          </div>
        </aside>
      </section>
    </>
  );
}


function mapPatientToDashboardItem(
  patient: PatientApiResponse,
  assignmentRows:
    GuardianCaregiverAssignment[]
): DashboardPatient {
  const patientAssignments =
    getPatientAssignments(
      assignmentRows,
      patient.id
    );

  const currentAssignment =
    getCurrentPatientAssignment(
      assignmentRows,
      patient.id
    );

  const latestAssignment =
    patientAssignments[0] ?? null;

  const statusSource =
    currentAssignment ??
    latestAssignment;

  const careStatus =
    statusSource?.status ??
    patient.care_status;

  const pendingRequestCount =
    patientAssignments.filter(
      (assignment) =>
        assignment.status ===
        "REQUESTED"
    ).length;

  return {
    id: patient.id,

    name: patient.name,

    age:
      getAgeText(
        patient.birth_date
      ),

    gender:
      getGenderText(
        patient.gender
      ),

    condition:
      getPatientCondition(
        patient
      ),

    careStatus,

    status:
      pendingRequestCount > 1 &&
      careStatus === "REQUESTED"
        ? (
            "간병인 수락 대기 " +
            `${pendingRequestCount}건`
          )
        : getAssignmentStatusLabel(
            careStatus
          ),

    statusClassName:
      getAssignmentStatusBadgeClass(
        careStatus
      ),

    assignment:
      currentAssignment,

    pendingRequestCount,
  };
}

function getPatientCondition(
  patient: PatientApiResponse
) {
  if (
    patient.diagnosis?.trim()
  ) {
    return patient.diagnosis.trim();
  }

  if (
    patient.cognitive_status
  ) {
    return getCognitiveStatusText(
      patient.cognitive_status
    );
  }

  return "진단 정보 없음";
}


function getCognitiveStatusText(
  status: string
) {
  const labels: Record<
    string,
    string
  > = {
    NORMAL: "정상",
    MILD_COGNITIVE_IMPAIRMENT:
      "경도 인지장애",
    MILD_DEMENTIA: "경도 치매",
    MODERATE_DEMENTIA:
      "중등도 치매",
    SEVERE_DEMENTIA: "중증 치매",
  };

  return labels[status] ?? status;
}


function getGenderText(
  gender: string | null
) {
  switch (gender) {
    case "FEMALE":
      return "여자";

    case "MALE":
      return "남자";

    case "OTHER":
      return "기타";

    default:
      return "-";
  }
}


function getAgeText(
  birthDate: string | null
) {
  if (!birthDate) {
    return "-";
  }

  const birth =
    new Date(
      `${birthDate}T00:00:00`
    );

  if (
    Number.isNaN(
      birth.getTime()
    )
  ) {
    return "-";
  }

  const today = new Date();

  let age =
    today.getFullYear() -
    birth.getFullYear();

  const hasNotHadBirthday =
    today.getMonth() <
      birth.getMonth() ||
    (
      today.getMonth() ===
        birth.getMonth() &&
      today.getDate() <
        birth.getDate()
    );

  if (hasNotHadBirthday) {
    age -= 1;
  }

  return `${Math.max(
    age,
    0
  )}세`;
}


function formatHourlyRate(
  value:
    | string
    | number
    | null
) {
  if (
    value === null ||
    value === ""
  ) {
    return null;
  }

  const numericValue =
    Number(value);

  if (
    !Number.isFinite(
      numericValue
    )
  ) {
    return `시급 ${value}원`;
  }

  return `시급 ${numericValue.toLocaleString(
    "ko-KR"
  )}원`;
}


function buildTodayActivities(
  results: UserResultApiResponse[],
  patients: PatientApiResponse[]
): TodayActivity[] {
  const latestResultByPatient =
    new Map<
      string,
      UserResultApiResponse
    >();

  results.forEach((result) => {
    if (!result.patient_id) {
      return;
    }

    const existing =
      latestResultByPatient.get(
        result.patient_id
      );

    if (
      !existing ||
      getResultTimestamp(result) >
        getResultTimestamp(existing)
    ) {
      latestResultByPatient.set(
        result.patient_id,
        result
      );
    }
  });

  const patientNameById =
    new Map(
      patients.map(
        (patient) => [
          patient.id,
          patient.name,
        ]
      )
    );

  const todayWeekday =
    getTodayWeekday();

  const activities:
    TodayActivity[] = [];

  latestResultByPatient.forEach(
    (result, patientId) => {
      const weeklySchedule =
        result.result
          ?.weeklySchedule;

      if (
        !Array.isArray(
          weeklySchedule
        )
      ) {
        return;
      }

      const todaySchedule =
        weeklySchedule.find(
          (daySchedule) =>
            normalizeWeekday(
              daySchedule.day
            ) === todayWeekday
        );

      if (
        !todaySchedule ||
        !Array.isArray(
          todaySchedule.tasks
        )
      ) {
        return;
      }

      todaySchedule.tasks.forEach(
        (task, index) => {
          const title =
            task.title?.trim() ||
            task.category?.trim() ||
            "돌봄 일정";

          const detail = [
            task.category,
            task.detail,
            task.reason,
          ]
            .map((value) =>
              value?.trim()
            )
            .filter(
              (
                value
              ): value is string =>
                Boolean(value) &&
                value !== title
            )
            .join(" · ");

          activities.push({
            id:
              `${result.id}-` +
              `${patientId}-` +
              `${index}`,

            patientId,

            patientName:
              patientNameById.get(
                patientId
              ) ||
              result.patient_name ||
              "환자",

            time:
              task.time?.trim() ||
              "시간 미정",

            title,
            detail,
          });
        }
      );
    }
  );

  return activities.sort(
    (first, second) =>
      getTimeSortValue(
        first.time
      ) -
      getTimeSortValue(
        second.time
      )
  );
}


function getResultTimestamp(
  result: UserResultApiResponse
) {
  return (
    result.approved_at ||
    result.updated_at ||
    result.created_at
  );
}


function normalizeWeekday(
  value: string | undefined
) {
  if (!value) {
    return "";
  }

  const normalized =
    value.trim();

  return (
    weekdayAliases[
      normalized
    ] ?? normalized
  );
}


function getTimeSortValue(
  value: string
) {
  const match = value.match(
    /^(\d{1,2}):(\d{2})/
  );

  if (!match) {
    return 24 * 60;
  }

  return (
    Number(match[1]) * 60 +
    Number(match[2])
  );
}


function getTodayWeekday() {
  const weekdays = [
    "일요일",
    "월요일",
    "화요일",
    "수요일",
    "목요일",
    "금요일",
    "토요일",
  ];

  return weekdays[
    new Date().getDay()
  ];
}


function formatTodayLabel() {
  const now = new Date();

  const weekdays = [
    "일요일",
    "월요일",
    "화요일",
    "수요일",
    "목요일",
    "금요일",
    "토요일",
  ];

  const year =
    now.getFullYear();

  const month = String(
    now.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    now.getDate()
  ).padStart(2, "0");

  const weekday =
    weekdays[now.getDay()];

  return (
    `${year}-${month}-${day} ` +
    weekday
  );
}


function getFallbackNameFromEmail(
  email: string
) {
  return (
    email.split("@")[0] ||
    "보호자"
  );
}


function getPatientInitial(
  patientName: string
) {
  return (
    patientName.trim()[0] ||
    "환"
  );
}

function calculateTotalBillingAmount(
  rows: BillingCostPreviewRow[]
): number {
  return rows.reduce(
    (totalAmount, row) =>
      totalAmount + calculateBillingRowAmount(row),
    0
  );
}

function calculateBillingRowAmount(
  row: BillingCostPreviewRow
): number {
  const hourlyRate = Number(row.hourly_rate ?? 0);

  if (!Number.isFinite(hourlyRate) || hourlyRate <= 0) {
    return 0;
  }

  const recordedMinutes = row.recorded_minutes ?? 0;
  const nightMinutes = row.night_minutes ?? 0;
  const holidayMinutes = row.holiday_minutes ?? 0;

  const baseAmount = Math.round(
    (recordedMinutes / 60) * hourlyRate
  );
  const nightExtraAmount = Math.round(
    (nightMinutes / 60) * hourlyRate * 0.5
  );
  const holidayExtraAmount = Math.round(
    (holidayMinutes / 60) * hourlyRate * 0.5
  );

  return (
    baseAmount +
    nightExtraAmount +
    holidayExtraAmount
  );
}

function formatBillingAmount(
  amount: number | null
): string {
  if (amount === null) {
    return "-";
  }

  return `${new Intl.NumberFormat("ko-KR").format(amount)}원`;
}
