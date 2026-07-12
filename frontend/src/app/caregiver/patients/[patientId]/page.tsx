"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { caregiverPatients } from "../../_data/caregiverDashboard";

export default function CaregiverPatientDetailPage() {
  const params = useParams<{ patientId: string }>();
  const patient = caregiverPatients.find((item) => item.id === params.patientId);

  if (!patient) {
    return (
      <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-10 text-center shadow-sm">
        <h1 className="text-xl font-bold text-slate-800">환자 정보를 찾을 수 없습니다.</h1>
        <p className="mt-2 text-sm text-slate-500">배정된 환자 목록에서 다시 선택해 주세요.</p>
        <Link
          href="/caregiver/patients"
          className="mt-6 inline-flex rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
        >
          환자관리로 이동
        </Link>
      </section>
    );
  }

  const progress = Math.round((patient.completedScheduleCount / patient.totalScheduleCount) * 100);

  return (
    <>
      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <Link
              href="/caregiver/patients"
              className="text-sm font-semibold text-slate-500 transition hover:text-[#b85c3d]"
            >
              ‹ 환자관리
            </Link>
            <div className="mt-4 flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 text-2xl font-bold text-blue-500">
                {patient.name[0]}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-blue-900">{patient.name}</h1>
                <p className="mt-2 text-sm text-slate-500">
                  {patient.age} · {patient.gender} · {patient.condition}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/caregiver/schedule"
              className="inline-flex justify-center rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              내 스케줄 보기
            </Link>
            <Link
              href={`/caregiver/care-records?patientId=${patient.id}`}
              className="inline-flex justify-center rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              기록 작성
            </Link>
          </div>
        </div>
      </header>

      <section className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <h2 className="font-bold text-slate-900">환자 기본 정보</h2>
          <div className="mt-5 space-y-3 text-sm text-slate-600">
            <InfoRow label="주소" value={patient.address} />
            <InfoRow label="상태" value={patient.condition} />
            <InfoRow label="최근 방문" value={patient.lastVisit} />
            <InfoRow label="다음 방문" value={patient.nextVisitTime} />
          </div>
        </article>

        <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold text-slate-900">오늘 돌봄 스케줄</h2>
            <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600">
              {patient.completedScheduleCount}/{patient.totalScheduleCount} 항목
            </span>
          </div>
          <div className="mt-5 h-2 rounded-full bg-slate-100">
            <div className="h-2 rounded-full bg-blue-500" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-5 rounded-2xl bg-[#fffaf6] p-4 text-sm leading-6 text-slate-600">
            {patient.memo}
          </div>
        </article>
      </section>

      <section className="mt-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
        <h2 className="font-bold text-slate-900">돌봄 기록 작성 안내</h2>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          방문 완료 후 식사, 복약, 이동 보조, 특이사항을 돌봄 기록에 남기면 보호자와 관리자 화면에서 확인할 수 있습니다.
          현재는 mock 데이터 기준이며, 추후 FastAPI와 연결되면 환자 ID 기준으로 기록이 저장됩니다.
        </p>
      </section>
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-3">
      <span className="shrink-0 font-semibold text-slate-500">{label}</span>
      <span className="text-right font-semibold text-slate-800">{value}</span>
    </div>
  );
}
