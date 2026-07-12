import Link from "next/link";

import {
  caregiverMetrics,
  caregiverPatients,
  caregiverProfile,
  todayActivities,
  weeklyWorkHours,
  type CaregiverPatient,
} from "./_data/caregiverDashboard";

const todayLabel = "2026년 7월 12일 일요일";

export default function CaregiverDashboardPage() {
  const weeklyHours = weeklyWorkHours.reduce((sum, item) => sum + item.hours, 0);
  const weeklyRate = Math.round((weeklyHours / caregiverProfile.weeklyHourLimit) * 100);

  return (
    <>
      <header className="mb-6 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-blue-900 sm:text-3xl">
              안녕하세요, {caregiverProfile.name} {caregiverProfile.role}님
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              {todayLabel} · 오늘도 따뜻한 돌봄 부탁드립니다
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

      <section className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {caregiverMetrics.map((metric) => (
          <article
            key={metric.title}
            className={`rounded-3xl bg-gradient-to-r ${metric.tone} p-5 text-white shadow-sm`}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold opacity-90">{metric.title}</p>
                <h2 className="mt-4 text-3xl font-bold">{metric.value}</h2>
                <p className="mt-2 text-xs font-semibold opacity-90">{metric.description}</p>
              </div>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/30 text-lg font-bold">
                {metric.icon}
              </span>
            </div>
          </article>
        ))}
      </section>

      <section className="mb-6 overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#ead7c8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <span className="text-slate-500">◷</span>
            <h2 className="font-bold text-slate-900">금주 근무시간</h2>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>주간 한도</span>
            <div className="h-2 w-32 rounded-full bg-slate-100">
              <div className="h-2 rounded-full bg-[#b85c3d]" style={{ width: `${weeklyRate}%` }} />
            </div>
            <span className="font-semibold text-slate-700">{weeklyRate}%</span>
          </div>
        </div>

        <div className="grid min-h-[210px] items-end gap-4 px-5 pb-6 pt-10 sm:grid-cols-7">
          {weeklyWorkHours.map((item) => {
            const barHeight = Math.max(8, Math.round((item.hours / item.targetHours) * 120));

            return (
              <div key={`${item.day}-${item.date}`} className="flex flex-col items-center gap-3">
                <div className="flex h-32 w-full max-w-32 items-end justify-center border-b border-slate-200">
                  <div
                    className="w-10 rounded-t-xl bg-[#b85c3d]/80 transition-all"
                    style={{ height: `${barHeight}px` }}
                    title={`${item.hours}시간`}
                  />
                </div>
                <div className="text-center text-xs text-slate-500">
                  <p className="font-semibold text-slate-600">{item.day}</p>
                  <p className="mt-1">{item.date}</p>
                  <p className="mt-1 font-bold text-[#b85c3d]">{item.hours}h</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.45fr_0.72fr]">
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[#8b5cf6]">♙</span>
              <h2 className="text-xl font-bold text-slate-900">내 담당 환자</h2>
            </div>
            <Link
              href="/caregiver/patients"
              className="text-sm font-semibold text-slate-500 transition hover:text-[#b85c3d]"
            >
              전체 보기 ›
            </Link>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {caregiverPatients.map((patient) => (
              <PatientCard key={patient.id} patient={patient} />
            ))}
          </div>
        </div>

        <aside className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
            <div className="flex items-center gap-2">
              <span className="text-[#8b5cf6]">◷</span>
              <h2 className="font-bold text-slate-900">오늘 활동</h2>
              <span className="rounded-md border border-[#ead7c8] px-2 py-0.5 text-xs font-bold text-slate-500">
                {todayActivities.length}
              </span>
            </div>
            <Link
              href="/caregiver/checklist"
              className="text-sm font-semibold text-slate-500 transition hover:text-[#b85c3d]"
            >
              체크리스트
            </Link>
          </div>

          <div className="p-5">
            {todayActivities.length > 0 ? (
              <div className="space-y-3">
                {todayActivities.map((activity) => (
                  <article
                    key={activity.id}
                    className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#b85c3d]">{activity.time}</p>
                        <h3 className="mt-1 font-bold text-slate-800">{activity.title}</h3>
                        <p className="mt-1 text-sm text-slate-500">{activity.patientName}</p>
                      </div>
                      <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600">
                        {activity.status}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#ead7c8] py-12 text-center">
                <p className="text-sm text-slate-400">아직 오늘 활동이 없습니다.</p>
              </div>
            )}

            <div className="mt-6 border-t border-[#f0e2d6] pt-4">
              <p className="mb-2 text-xs font-semibold text-slate-400">빠른 이동</p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/caregiver/schedule"
                  className="rounded-lg border border-[#ead7c8] px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                >
                  ▦ 스케줄
                </Link>
                <Link
                  href="/caregiver/checklist"
                  className="rounded-lg border border-[#ead7c8] px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                >
                  ☑ 체크리스트
                </Link>
                <Link
                  href="/caregiver/care-records"
                  className="rounded-lg border border-[#ead7c8] px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                >
                  ▤ 케어 기록
                </Link>
              </div>
            </div>
          </div>
        </aside>
      </section>
    </>
  );
}

function PatientCard({ patient }: { patient: CaregiverPatient }) {
  const progress = patient.totalScheduleCount > 0
    ? Math.round((patient.completedScheduleCount / patient.totalScheduleCount) * 100)
    : 0;

  return (
    <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-50 text-lg font-bold text-blue-500">
          {patient.name[0]}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-slate-900">{patient.name}</h3>
          <p className="mt-1 text-xs text-slate-400">{patient.lastVisit}</p>
          <p className="mt-2 truncate text-sm text-slate-500">
            {patient.age} · {patient.gender} · {patient.condition}
          </p>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
        <div className="mb-3 flex items-center justify-between text-sm">
          <span className="font-semibold text-blue-900">{patient.scheduleTitle}</span>
          <span className="font-bold text-blue-500">
            {patient.completedScheduleCount}/{patient.totalScheduleCount} 항목
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-100">
          <div className="h-2 rounded-full bg-blue-500" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-3 text-xs text-slate-500">다음 방문: {patient.nextVisitTime}</p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <Link
          href={`/caregiver/patients/${patient.id}`}
          className="text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
        >
          상세 ›
        </Link>
        <Link
          href={`/caregiver/care-records?patientId=${patient.id}`}
          className="rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
        >
          ✎ 기록 작성
        </Link>
      </div>
    </article>
  );
}
