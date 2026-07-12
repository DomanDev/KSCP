import Link from "next/link";

import { todayActivities } from "../_data/caregiverDashboard";

const checklistItems = [
  "방문 전 환자 특이사항 확인",
  "복약 및 식사 보조 여부 확인",
  "낙상 위험 요소 점검",
  "방문 완료 후 돌봄 기록 작성",
];

export default function CaregiverChecklistPage() {
  return (
    <>
      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl text-[#b85c3d]">☑</span>
              <h1 className="text-2xl font-bold text-blue-900">오늘의 체크리스트</h1>
            </div>
            <p className="mt-2 text-sm text-slate-500">방문 전후 확인해야 하는 기본 항목입니다.</p>
          </div>
          <Link
            href="/caregiver/care-records"
            className="inline-flex w-full justify-center rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] sm:w-auto"
          >
            기록 작성
          </Link>
        </div>
      </header>

      <section className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
        <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <h2 className="font-bold text-slate-900">오늘 활동</h2>
          <div className="mt-4 space-y-3">
            {todayActivities.map((activity) => (
              <div key={activity.id} className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
                <p className="text-xs font-semibold text-[#b85c3d]">{activity.time}</p>
                <p className="mt-1 font-bold text-slate-800">{activity.title}</p>
                <p className="mt-1 text-sm text-slate-500">{activity.patientName}</p>
              </div>
            ))}
          </div>
        </article>

        <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <h2 className="font-bold text-slate-900">체크 항목</h2>
          <div className="mt-4 space-y-3">
            {checklistItems.map((item) => (
              <label
                key={item}
                className="flex items-center gap-3 rounded-2xl border border-[#ead7c8] bg-white px-4 py-3 text-sm font-semibold text-slate-700"
              >
                <input type="checkbox" className="h-4 w-4 accent-[#b85c3d]" />
                {item}
              </label>
            ))}
          </div>
        </article>
      </section>
    </>
  );
}
