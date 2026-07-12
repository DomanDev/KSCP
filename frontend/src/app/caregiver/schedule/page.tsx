import Link from "next/link";

import { caregiverPatients, weeklyWorkHours } from "../_data/caregiverDashboard";

const scheduleItems = [
  {
    id: "schedule-1",
    date: "2026-07-13",
    time: "09:00 - 12:00",
    patientId: "song",
    task: "복약 확인, 산책 동행, 식사 보조",
  },
  {
    id: "schedule-2",
    date: "2026-07-13",
    time: "13:00 - 16:00",
    patientId: "park",
    task: "식사 준비, 정서 지원, 생활 환경 확인",
  },
  {
    id: "schedule-3",
    date: "2026-07-13",
    time: "16:30 - 18:30",
    patientId: "jang",
    task: "안전 확인, 인지 활동, 돌봄 기록 작성",
  },
];

export default function CaregiverSchedulePage() {
  return (
    <>
      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl text-[#b85c3d]">▦</span>
              <h1 className="text-2xl font-bold text-blue-900">내 스케줄</h1>
            </div>
            <p className="mt-2 text-sm text-slate-500">
              오늘과 금주 방문 일정을 확인합니다. 추후 서버 일정 API와 연결하기 쉬운 mock 구조입니다.
            </p>
          </div>
          <Link
            href="/caregiver/care-records"
            className="inline-flex w-full justify-center rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] sm:w-auto"
          >
            오늘 기록 작성
          </Link>
        </div>
      </header>

      <section className="mb-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {weeklyWorkHours.slice(0, 4).map((item) => (
          <article key={`${item.day}-${item.date}`} className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-slate-500">{item.day} · {item.date}</p>
            <h2 className="mt-3 text-3xl font-bold text-slate-900">{item.hours}h</h2>
            <p className="mt-2 text-xs text-slate-400">예상 근무시간</p>
          </article>
        ))}
      </section>

      <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-900">오늘 방문 일정</h2>
        </div>
        <div className="divide-y divide-[#f0e2d6]">
          {scheduleItems.map((item) => {
            const patient = caregiverPatients.find((target) => target.id === item.patientId);

            return (
              <article key={item.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#b85c3d]">{item.time}</p>
                  <h3 className="mt-2 text-lg font-bold text-slate-900">{patient?.name ?? "환자"}</h3>
                  <p className="mt-1 text-sm text-slate-500">{item.task}</p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Link
                    href={`/caregiver/patients/${item.patientId}`}
                    className="rounded-xl border border-[#ead7c8] px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                  >
                    환자 상세
                  </Link>
                  <Link
                    href={`/caregiver/care-records?patientId=${item.patientId}`}
                    className="rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
                  >
                    기록 작성
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
