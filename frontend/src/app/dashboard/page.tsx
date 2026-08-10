"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  AppIcon,
  type AppIconName,
} from "@/components/icons/AppIcon";
import {
  getAdminDashboardSummary,
  type AdminDashboardSummary,
} from "./_lib/adminDashboardApi";

type SummaryCard = {
  title: string;
  value: string;
  description: string;
  bg: string;
  href: string;
  icon: AppIconName;
};

type OperationMetric = {
  title: string;
  value: string;
  description: string;
  bg: string;
  href: string;
  icon: AppIconName;
};

export default function DashboardPage() {
  const [
    summary,
    setSummary,
  ] = useState<
    AdminDashboardSummary | null
  >(null);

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

    async function loadDashboard() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const result =
          await (
            getAdminDashboardSummary()
          );

        if (!isMounted) {
          return;
        }

        setSummary(result);
      } catch (error) {
        console.error(
          "[ADMIN_DASHBOARD_"
          + "LOAD_FAILED]",
          error
        );

        if (!isMounted) {
          return;
        }

        setSummary(null);

        setErrorMessage(
          "관리자 운영 현황을 "
          + "불러오지 못했습니다."
        );
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      isMounted = false;
    };
  }, []);

  const summaryCards =
    useMemo<SummaryCard[]>(
      () => [
        {
          title: "전체 사용자",
          value:
            summary
              ? String(
                  summary.total_users
                )
              : "-",
          description:
            summary
              ? (
                  `보호자 ${summary.guardian_users}`
                  + ` · 간병인 ${summary.caregiver_users}`
                  + ` · 관리자 ${summary.admin_users}`
                )
              : "사용자 집계",
          bg: "bg-blue-500",
          href:
            "/dashboard/users",
          icon: "users",
        },
        {
          title: "등록 환자",
          value:
            summary
              ? String(
                  summary.total_patients
                )
              : "-",
          description:
            summary
              ? (
                  `돌봄 중 `
                  + `${summary.active_patients}명`
                )
              : "환자 집계",
          bg: "bg-purple-500",
          href:
            "/dashboard/patients",
          icon: "patients",
        },
        {
          title: "활성 배정",
          value:
            summary
              ? String(
                  summary
                    .active_assignments
                )
              : "-",
          description:
            summary
              ? (
                  `전체 `
                  + `${summary.total_assignments}건`
                )
              : "배정 집계",
          bg: "bg-emerald-500",
          href: "/dashboard/assignments?status=ACTIVE",
          icon: "assignments",
        },
        {
          title: "AI 케어 스케줄",
          value:
            summary
              ? String(
                  summary
                    .approved_ai_schedules
                )
              : "-",
          description:
            "최종 승인 완료 기준",
          bg: "bg-amber-500",
          href:
            "/dashboard/ai-approvals?tab=approved",
          icon: "aiSchedule",
        },
      ],
      [summary]
    );

  const operationMetrics =
    useMemo<OperationMetric[]>(
      () => [
        {
          title:
            "AI 승인 대기",
          value:
            summary
              ? String(
                  summary
                    .pending_ai_requests
                )
              : "-",
          description:  "관리자 확인이 필요한 전체 AI 스케줄",
          bg: "bg-violet-50",
          href:
            "/dashboard/ai-approvals?tab=pending",
          icon: "aiApprovals",
        },
        {
          title:
            "미확인 위험 로그",
          value:
            summary
              ? String(
                  summary
                    .open_high_operational_log_count
                )
              : "-",
          description:
            summary
              ? (
                  `전체 감사 로그 `
                  + `${summary.audit_log_count}건`
                  + ` · HIGH 확인 필요`
                )
              : "미확인 HIGH 운영 로그",
          bg: "bg-red-50",
          href:
            "/dashboard/audit/operations?severity=HIGH&status=OPEN",
          icon: "audit",
        },
        {
          title:
            "배정 요청 대기",
          value:
            summary
              ? String(
                  summary
                    .pending_assignment_requests
                )
              : "-",
          description:
            "간병인 응답을 기다리는 배정",
          bg: "bg-orange-50",
          href:"/dashboard/assignments?status=REQUESTED",
          icon: "assignments",
        },
        {
          title:
            "돌봄 완료 확인 대기",
          value:
            summary
              ? String(
                  summary
                    .pending_care_completion_confirmations
                )
              : "-",
          description:
            "보호자 최종 확인을 기다리는 돌봄",
          bg: "bg-emerald-50",
          href: "/dashboard/assignments?status=COMPLETION_PENDING",
          icon: "records",
        },
      ],
      [summary]
    );

  return (
    <>
      <header className="mb-8 rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#b85c3d]">
              CareAdvisor 관리자
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              안녕하세요, 관리자님
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              전체 돌봄 운영 현황을
              한눈에 확인할 수 있습니다.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={
                "/dashboard/ai-approvals"
              }
              className="inline-flex items-center gap-2 rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              <AppIcon
                name="aiApprovals"
                size={17}
                strokeWidth={2}
              />
              AI 승인
            </Link>

            <Link
              href={
                "/dashboard/assignments"
              }
              className="inline-flex items-center gap-2 rounded-xl bg-[#b85c3d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              <AppIcon
                name="assignments"
                size={17}
                strokeWidth={2}
              />
              배정 관리
            </Link>
          </div>
        </div>
      </header>

      {isLoading && (
        <section className="mb-5 rounded-2xl border border-blue-200 bg-blue-50 px-5 py-4 text-sm font-semibold text-blue-700">
          실제 운영 데이터를
          불러오는 중입니다.
        </section>
      )}

      {errorMessage && (
        <section className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
          {errorMessage}
        </section>
      )}

      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map(
          (card) => (
            <Link
              key={card.title}
              href={card.href}
              className={`rounded-3xl ${card.bg} p-6 text-white shadow-sm transition hover:-translate-y-1 hover:shadow-md`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold opacity-90">
                    {card.title}
                  </p>

                  <h2 className="mt-4 text-4xl font-bold">
                    {card.value}
                  </h2>

                  <p className="mt-2 text-sm opacity-90">
                    {card.description}
                  </p>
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

      <section className="mt-6">
        <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
          <div>
            <h2 className="text-xl font-bold">
              운영 지표
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              주요 서비스 운영 상태를 실시간 데이터로 표시합니다.
            </p>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {operationMetrics.map(
              (metric) => {
                const content = (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#b85c3d] shadow-sm">
                        <AppIcon
                          name={metric.icon}
                          size={18}
                          strokeWidth={2}
                        />
                      </span>
                    </div>

                    <p className="mt-4 text-sm font-semibold text-slate-500">
                      {metric.title}
                    </p>

                    <p className="mt-3 text-2xl font-bold text-[#b85c3d]">
                      {metric.value}
                    </p>

                    <p className="mt-2 text-xs leading-5 text-slate-400">
                      {metric.description}
                    </p>
                  </>
                );

                if (metric.href) {
                  return (
                    <Link
                      key={metric.title}
                      href={metric.href}
                      className={`block rounded-2xl ${metric.bg} p-5 transition hover:-translate-y-0.5 hover:shadow-sm`}
                    >
                      {content}
                    </Link>
                  );
                }

                return (
                  <div
                    key={metric.title}
                    className={`rounded-2xl ${metric.bg} p-5`}
                  >
                    {content}
                  </div>
                );
              }
            )}
          </div>
        </div>
      </section>
    </>
  );
}
