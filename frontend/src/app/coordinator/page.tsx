"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { getMe } from "@/lib/auth";

import {
  assignedPatients,
  dashboardStats,
  recentCareRecords,
  todayCareSchedules,
  todayChecklistItems,
  type DashboardStatTone,
} from "./_data/dashboardMockData";

const statCardClassMap: Record<DashboardStatTone, string> = {
  blue: "bg-blue-500",
  purple: "bg-purple-500",
  emerald: "bg-emerald-500",
  yellow: "bg-yellow-500",
};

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

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const weekday = weekdays[now.getDay()];

  return `${year}-${month}-${day} ${weekday}`;
}

function getFallbackNameFromEmail(email: string) {
  return email.split("@")[0] || "간병인";
}

export default function CoordinatorPage() {
  const [caregiverName, setCaregiverName] = useState("간병인");
  const [todayLabel, setTodayLabel] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setTodayLabel(formatTodayLabel());

    async function fetchMe() {
      try {
        setErrorMessage("");

        const me = await getMe();

        setCaregiverName(
          me.name?.trim() ||
            getFallbackNameFromEmail(me.email)
        );
      } catch (error) {
        console.error(error);

        setErrorMessage(
          "사용자 정보를 불러오지 못했습니다. 로그인 상태와 백엔드 서버를 확인해 주세요."
        );
      }
    }

    void fetchMe();
  }, []);

  return (
    <>
      <header className="mb-8 rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#b85c3d]">
              CareAdvisor 간병인
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              안녕하세요, {caregiverName} 간병인님💙
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              {todayLabel ||
                "오늘 날짜를 불러오는 중입니다"}{" "}
              오늘도 따뜻한 돌봄 부탁드립니다
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/coordinator/requests"
              className="rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              받은 요청
            </Link>
            <Link
              href="/coordinator/schedules"
              className="rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              내 스케줄 보기
            </Link>

            <Link
              href="/coordinator/care-records/new"
              className="rounded-xl bg-[#b85c3d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              돌봄 기록 작성
            </Link>
          </div>
        </div>
      </header>

      {errorMessage && (
        <section className="mb-6 rounded-3xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-600">
          {errorMessage}
        </section>
      )}

      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {dashboardStats.map((stat) => (
          <article
            key={stat.id}
            className={`rounded-3xl p-6 text-white shadow-sm ${
              statCardClassMap[stat.tone]
            }`}
          >
            <p className="text-sm font-semibold opacity-90">
              {stat.title}
            </p>

            <h2 className="mt-4 text-4xl font-bold">
              {stat.value}
            </h2>

            <p className="mt-2 text-sm opacity-90">
              {stat.description}
            </p>
          </article>
        ))}
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
        <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-bold">
              오늘의 돌봄 일정
            </h2>

            <Link
              href="/coordinator/schedules"
              className="text-sm font-semibold text-slate-500 hover:text-[#b85c3d]"
            >
              전체 보기 ›
            </Link>
          </div>

          <div className="space-y-4">
            {todayCareSchedules.map((schedule) => (
              <article
                key={schedule.id}
                className="rounded-3xl border border-[#ead7c8] bg-[#fffaf6] p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#b85c3d]">
                      {schedule.time}
                    </p>

                    <h3 className="mt-2 text-lg font-bold">
                      {schedule.title}
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                      {schedule.detail}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:text-[#b85c3d]"
                  >
                    확인
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">
            오늘의 체크리스트
          </h2>

          <div className="mt-5 space-y-3">
            {todayChecklistItems.map((item) => (
              <label
                key={item.id}
                className="flex items-center gap-3 rounded-2xl border border-[#ead7c8] bg-white p-4 text-sm font-medium text-slate-700"
              >
                <input
                  type="checkbox"
                  defaultChecked={item.checked}
                  className="h-4 w-4 accent-[#b85c3d]"
                />

                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <Link
            href="/coordinator/checklists"
            className="mt-5 flex w-full items-center justify-center rounded-xl bg-[#b85c3d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
          >
            체크리스트 상세 보기
          </Link>
        </div>
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">
            내 담당 환자
          </h2>

          <div className="mt-5 space-y-4">
            {assignedPatients.map((patient) => (
              <div
                key={patient.id}
                className="flex items-center justify-between rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4"
              >
                <div>
                  <p className="font-bold">
                    {patient.name}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {patient.detail}
                  </p>
                </div>

                <Link
                  href="/coordinator/patients"
                  className="text-sm font-semibold text-[#b85c3d]"
                >
                  보기 ›
                </Link>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">
            최근 돌봄 기록
          </h2>

          <div className="mt-5 space-y-4">
            {recentCareRecords.map((careRecord) => (
              <div
                key={careRecord.id}
                className="rounded-2xl border border-[#ead7c8] bg-white p-4"
              >
                <p className="text-sm font-semibold text-[#b85c3d]">
                  {careRecord.date}
                </p>

                <p className="mt-2 text-sm text-slate-600">
                  {careRecord.record}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}