import Link from "next/link";

import { caregiverPatients } from "../_data/caregiverDashboard";

export default function CaregiverPatientsPage() {
  return (
    <>
      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl text-blue-600">♙</span>
              <h1 className="text-2xl font-bold text-blue-900">환자관리</h1>
            </div>
            <p className="mt-2 text-sm text-slate-500">
              현재 배정된 환자 {caregiverPatients.length}명의 기본 정보와 오늘 돌봄 상태를 확인합니다.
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

      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {caregiverPatients.map((patient) => {
          const progress = Math.round(
            (patient.completedScheduleCount / patient.totalScheduleCount) * 100
          );

          return (
            <article
              key={patient.id}
              className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm"
            >
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-50 text-lg font-bold text-blue-500">
                  {patient.name[0]}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{patient.name}</h2>
                  <p className="mt-2 text-sm text-slate-500">
                    {patient.age} · {patient.gender} · {patient.condition}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">{patient.address}</p>
                </div>
              </div>

              <div className="mt-5 rounded-2xl bg-[#fffaf6] p-4">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="text-slate-500">오늘 스케줄</span>
                  <span className="font-bold text-blue-500">
                    {patient.completedScheduleCount}/{patient.totalScheduleCount} 항목
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100">
                  <div className="h-2 rounded-full bg-blue-500" style={{ width: `${progress}%` }} />
                </div>
                <p className="mt-3 text-xs text-slate-500">{patient.nextVisitTime}</p>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3">
                <Link
                  href={`/caregiver/patients/${patient.id}`}
                  className="text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
                >
                  상세 ›
                </Link>
                <Link
                  href={`/caregiver/care-records?patientId=${patient.id}`}
                  className="rounded-xl border border-[#ead7c8] px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                >
                  기록 작성
                </Link>
              </div>
            </article>
          );
        })}
      </section>
    </>
  );
}
