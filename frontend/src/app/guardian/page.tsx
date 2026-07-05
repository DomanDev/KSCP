"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { apiClient } from "@/lib/apiClient";

const patientActions = [
  {
    label: "AI 케어 스케줄",
    icon: "▣",
    getHref: (patientId: string) => `/guardian/ai-schedule?patientId=${patientId}`,
  },
  {
    label: "메모",
    icon: "☵",
    getHref: (patientId: string) => `/guardian/patients/${patientId}?tab=memo`,
  },
  {
    label: "청구",
    icon: "▤",
    getHref: (patientId: string) => `/guardian/billing?patientId=${patientId}`,
  },
  {
    label: "케어 기록",
    icon: "▥",
    getHref: (patientId: string) =>
      `/guardian/patients/${patientId}?tab=care-records`,
  },
];

type PatientApiResponse = {
  id: string;
  guardian_id: string;
  name: string;
  birth_date: string | null;
  gender: string | null;
  relation: string | null;
  phone: string | null;
  diagnosis: string | null;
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

type DashboardPatient = {
  id: string;
  name: string;
  age: string;
  gender: string;
  condition: string;
  status: string;
  progress: string;
  caregiver: string | null;
  hourlyWage?: string;
};

function mapPatientToDashboardItem(patient: PatientApiResponse): DashboardPatient {
  return {
    id: patient.id,
    name: patient.name,
    age: getAgeText(patient.birth_date),
    gender: patient.gender ?? "-",
    condition: patient.diagnosis || "진단 정보 없음",
    status: getCareStatusText(patient.care_status),
    progress: "25%",
    caregiver: null,
  };
}

function getAgeText(birthDate: string | null) {
  if (!birthDate) {
    return "-";
  }

  const birthYear = Number(birthDate.slice(0, 4));

  if (Number.isNaN(birthYear)) {
    return "-";
  }

  const currentYear = new Date().getFullYear();
  return `${currentYear - birthYear}세`;
}

function getCareStatusText(status: string) {
  if (status === "REGISTERED") {
    return "간병인 미배정";
  }

  return status;
}

function formatTodayLabel() {
  const now = new Date();
  const weekdays = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const weekday = weekdays[now.getDay()];

  return `${year}-${month}-${day} ${weekday}`;
}

function getFallbackNameFromEmail(email: string) {
  return email.split("@")[0] || "보호자";
}

export default function GuardianPage() {
  const [patients, setPatients] = useState<DashboardPatient[]>([]);
  const [guardianName, setGuardianName] = useState("보호자");
  const [todayLabel, setTodayLabel] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setTodayLabel(formatTodayLabel());

    async function fetchDashboardData() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const [me, patientResult] = await Promise.all([
          apiClient<UserMeResponse>("/api/auth/me"),
          apiClient<PatientApiResponse[]>("/api/patients/"),
        ]);

        setGuardianName(me.name || getFallbackNameFromEmail(me.email));
        setPatients(patientResult.map(mapPatientToDashboardItem));
      } catch (error) {
        console.error(error);
        setErrorMessage(
          "대시보드 정보를 불러오지 못했습니다. 로그인 상태와 백엔드 서버를 확인해 주세요."
        );
      } finally {
        setIsLoading(false);
      }
    }

    void fetchDashboardData();
  }, []);

  const activeCount = patients.filter((patient) => patient.caregiver).length;
  const dashboardPatients = patients.slice(0, 4);

  const summaryCards = useMemo(
    () => [
      {
        title: "등록 환자",
        value: isLoading ? "-" : String(patients.length),
        description: "명",
        href: "/guardian/patients",
        bg: "bg-blue-500",
      },
      {
        title: "진행중 케어",
        value: isLoading ? "-" : String(activeCount),
        description: "현재 돌봄 중",
        href: "/guardian/patients",
        bg: "bg-emerald-500",
      },
      {
        title: "수락 대기",
        value: "0",
        description: "없음",
        href: "/guardian/caregivers",
        bg: "bg-yellow-500",
      },
      {
        title: "오늘 일정",
        value: "0",
        description: "예정 없음",
        href: "/guardian/ai-schedule",
        bg: "bg-purple-500",
      },
    ],
    [activeCount, isLoading, patients.length]
  );

  return (
    <>
      <header className="mb-6 rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-blue-900">
              안녕하세요, {guardianName} 보호자님 👋
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              {todayLabel || "오늘 날짜를 불러오는 중입니다"} · 소중한 가족의 돌봄을 함께합니다
            </p>
          </div>

          <div className="flex gap-3">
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
        {summaryCards.map((card) => (
          <Link
            key={card.title}
            href={card.href}
            className={`rounded-3xl ${card.bg} p-6 text-white shadow-sm transition hover:-translate-y-1 hover:shadow-md`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-semibold opacity-90">{card.title}</p>
                <h2 className="mt-4 text-4xl font-bold">{card.value}</h2>
                <p className="mt-2 text-sm opacity-90">{card.description}</p>
              </div>

              <span className="text-2xl opacity-80">
                {card.title === "등록 환자"
                  ? "♙"
                  : card.title === "진행중 케어"
                    ? "♡"
                    : card.title === "수락 대기"
                      ? "◷"
                      : "▣"}
              </span>
            </div>
          </Link>
        ))}
      </section>

      {isLoading && (
        <section className="mt-6 rounded-3xl border border-[#ead7c8] bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
          환자 정보를 불러오는 중입니다.
        </section>
      )}

      {errorMessage && (
        <section className="mt-6 rounded-3xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-600">
          {errorMessage}
        </section>
      )}

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.45fr_0.8fr]">
        <div>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold">내 환자 현황</h2>

            <Link
              href="/guardian/patients"
              className="text-sm font-semibold text-slate-500 hover:text-[#b85c3d]"
            >
              전체 관리 ›
            </Link>
          </div>

          {!isLoading && dashboardPatients.length === 0 ? (
            <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-10 text-center shadow-sm">
              <p className="text-lg font-bold text-slate-700">
                등록된 환자가 없습니다.
              </p>
              <p className="mt-2 text-sm text-slate-500">
                환자 등록 버튼을 눌러 첫 환자를 등록해 주세요.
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
              {dashboardPatients.map((patient) => (
                <article
                  key={patient.id}
                  className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-4">
                      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-xl font-bold text-blue-500">
                        {patient.name[0]}
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xl font-bold">{patient.name}</h3>

                          <span className="rounded-md border border-yellow-300 bg-yellow-50 px-2 py-1 text-xs font-semibold text-yellow-700">
                            {patient.status}
                          </span>
                        </div>

                        <p className="mt-2 text-sm text-slate-500">
                          {patient.age} · {patient.gender} · {patient.condition}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 rounded-2xl bg-[#fffaf6] p-4">
                    <div className="mb-3 flex items-center justify-between text-sm">
                      <span className="text-slate-500">케어 진행 상태</span>
                      <span className="font-semibold text-blue-600">
                        {patient.progress}
                      </span>
                    </div>

                    <div className="h-2 rounded-full bg-slate-100">
                      <div
                        className="h-2 rounded-full bg-blue-500"
                        style={{ width: patient.progress }}
                      />
                    </div>

                    <div className="mt-5 flex items-center justify-between text-sm text-slate-500">
                      <span>등록</span>
                      <span>요청</span>
                      <span>수락</span>
                      <span>진행</span>
                      <span>기록</span>
                    </div>
                  </div>

                  {patient.caregiver ? (
                    <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-bold text-emerald-800">
                            {patient.caregiver}
                            <span className="ml-2 rounded-md bg-white px-2 py-1 text-xs text-emerald-600">
                              수락됨
                            </span>
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            {patient.hourlyWage}
                          </p>
                        </div>

                        <span className="text-emerald-600">⌕</span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-5 rounded-2xl border border-dashed border-[#ead7c8] bg-[#fffaf6] p-4 text-center">
                      <p className="text-sm text-slate-500">
                        아직 간병인이 배정되지 않았습니다
                      </p>

                      <Link
                        href={`/guardian/caregivers?patientId=${patient.id}`}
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
                      {patientActions.map((action) => (
                        <Link
                          key={action.label}
                          href={action.getHref(patient.id)}
                          className="group relative inline-flex h-8 w-8 items-center justify-center rounded-lg transition hover:bg-[#fff1e8] hover:text-[#b85c3d]"
                          aria-label={action.label}
                        >
                          <span>{action.icon}</span>

                          <span className="pointer-events-none absolute bottom-10 left-1/2 z-20 hidden -translate-x-1/2 whitespace-nowrap rounded-xl border border-[#ead7c8] bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-lg group-hover:block">
                            {action.label}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <aside className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#ead7c8] px-6 py-4">
            <div className="flex items-center gap-2">
              <span className="text-purple-500">◷</span>
              <h2 className="font-bold">오늘 활동</h2>
              <span className="rounded-md border border-[#ead7c8] px-2 py-1 text-xs">
                0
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
            <div className="rounded-3xl border border-dashed border-[#ead7c8] bg-[#fffaf6] p-10 text-center">
              <p className="text-4xl text-slate-300">▱</p>
              <p className="mt-4 text-sm text-slate-500">
                아직 오늘 활동이 없습니다
              </p>
            </div>
          </div>
        </aside>
      </section>
    </>
  );
}