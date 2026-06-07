"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type Patient = {
  id: string;
  name: string;
  age: string;
  gender: string;
  condition: string;
  caregiverName: string | null;
};

type ScheduleStatus = "관리자 승인 대기" | "승인됨" | "반려됨";

type ScheduleTask = {
  time: string;
  category: string;
  title: string;
  detail: string;
  reason: string;
  scope: string;
  priority: "필수" | "권장" | "선택";
};

type VipPlan = {
  title: string;
  subtitle: string;
  clinicalPurpose: string[];
  keyCareRisks: string[];
  patientConditionSummary: {
    mainConditions: {
      condition: string;
      careNote: string;
    }[];
    otherIssues: {
      issue: string;
      careNote: string;
    }[];
  };
  basicCareGuide: {
    title: string;
    description: string;
  }[];
  careRationale: {
    category: string;
    reason: string;
  }[];
};

type AiScheduleVersion = {
  id: string;
  version: string;
  patientId: string;
  createdAt: string;
  status: ScheduleStatus;
  approvedBy: string | null;
  approvedAt: string | null;
  warning: string;
  vipPlan: VipPlan;
  weeklySchedule: {
    day: string;
    tasks: ScheduleTask[];
  }[];
};

const patients: Patient[] = [
  {
    id: "jin",
    name: "진OO",
    age: "69세",
    gender: "여자",
    condition: "중증 치매",
    caregiverName: null,
  },
  {
    id: "park",
    name: "박OO",
    age: "68세",
    gender: "남자",
    condition: "정상",
    caregiverName: "권OO",
  },
  {
    id: "kim",
    name: "김OO",
    age: "85세",
    gender: "남자",
    condition: "경도 치매",
    caregiverName: "서OO",
  },
  {
    id: "hwang",
    name: "황OO",
    age: "83세",
    gender: "남자",
    condition: "중증 치매",
    caregiverName: "권OO",
  },
];

const initialSchedules: AiScheduleVersion[] = [
  {
    id: "kim-v1",
    version: "v1",
    patientId: "kim",
    createdAt: "2026-06-03 07:45",
    status: "승인됨",
    approvedBy: "관리자",
    approvedAt: "2026-06-03 08:10",
    warning:
      "전형적인 주간 비의료 돌봄 루틴입니다. 환자 상태에 따라 보호자와 간병인이 세부 강도를 조정해야 합니다.",
    vipPlan: createVipPlan("김OO", "경도 치매", "스스로 걸을 수 있으나 낙상 예방을 위해 밀착 보조가 필요합니다."),
    weeklySchedule: createWeeklyTemplate("김OO"),
  },
];

export default function GuardianAiSchedulePage() {
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [schedules, setSchedules] =
    useState<AiScheduleVersion[]>(initialSchedules);
  const [selectedVersionId, setSelectedVersionId] = useState("");
  const [selectedView, setSelectedView] = useState<"vip" | "weekly">("weekly");

  const selectedPatient = patients.find(
    (patient) => patient.id === selectedPatientId
  );

  const patientSchedules = useMemo(() => {
    if (!selectedPatientId) return [];

    return schedules
      .filter((schedule) => schedule.patientId === selectedPatientId)
      .sort((a, b) => getVersionNumber(b.version) - getVersionNumber(a.version));
  }, [schedules, selectedPatientId]);

  const selectedSchedule =
    patientSchedules.find((schedule) => schedule.id === selectedVersionId) ??
    patientSchedules[0];

  const canGenerate = Boolean(selectedPatientId);
  const canReadSchedule = selectedSchedule?.status === "승인됨";

  const handleSelectPatient = (patientId: string) => {
    setSelectedPatientId(patientId);

    const nextSchedule = schedules
      .filter((schedule) => schedule.patientId === patientId)
      .sort((a, b) => getVersionNumber(b.version) - getVersionNumber(a.version))[0];

    setSelectedVersionId(nextSchedule?.id ?? "");
    setSelectedView("weekly");
  };

  const handleGenerateSchedule = () => {
    if (!selectedPatient) return;

    const currentVersions = schedules.filter(
      (schedule) => schedule.patientId === selectedPatient.id
    );

    const nextVersionNumber = currentVersions.length + 1;
    const now = new Date();

    const newSchedule: AiScheduleVersion = {
      id: `${selectedPatient.id}-v${nextVersionNumber}-${now.getTime()}`,
      version: `v${nextVersionNumber}`,
      patientId: selectedPatient.id,
      createdAt: formatDateTime(now),
      status: "관리자 승인 대기",
      approvedBy: null,
      approvedAt: null,
      warning:
        "AI가 생성한 비의료 돌봄 초안입니다. 관리자 승인 전에는 보호자와 간병인이 상세 내용을 열람할 수 없습니다.",
      vipPlan: createVipPlan(
        selectedPatient.name,
        selectedPatient.condition,
        "등록된 환자 정보, 케어 기록, 공유 메모를 기반으로 생성된 mock 계획입니다."
      ),
      weeklySchedule: createWeeklyTemplate(selectedPatient.name),
    };

    setSchedules((prev) => [newSchedule, ...prev]);
    setSelectedVersionId(newSchedule.id);
    setSelectedView("vip");
  };

  return (
    <>
      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl text-emerald-600">▣</span>
              <h1 className="text-2xl font-bold text-blue-900">
                AI 케어 스케줄
              </h1>
            </div>

            <p className="mt-2 text-sm text-slate-500">
              환자 선택 후 AI 스케줄을 생성합니다. 생성된 스케줄은 관리자 승인
              후 VIP 돌봄 계획서와 주간 상세 스케줄을 열람할 수 있습니다.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              value={selectedPatientId}
              onChange={(event) => handleSelectPatient(event.target.value)}
              className="min-w-64 rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
            >
              <option value="">환자 선택</option>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleGenerateSchedule}
              disabled={!canGenerate}
              className={`rounded-xl px-5 py-3 text-sm font-semibold transition ${
                canGenerate
                  ? "bg-[#b85c3d] text-white hover:bg-[#a64f34]"
                  : "cursor-not-allowed bg-slate-200 text-slate-400"
              }`}
            >
              AI 스케줄 생성
            </button>
          </div>
        </div>
      </header>

      {!selectedPatient ? (
        <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-12 text-center shadow-sm">
          <p className="text-lg font-bold text-slate-700">
            환자를 선택해 주세요.
          </p>
          <p className="mt-2 text-sm text-slate-500">
            환자를 선택하면 AI 스케줄 생성 버튼이 활성화됩니다.
          </p>
        </section>
      ) : (
        <section className="grid gap-5 xl:grid-cols-[0.35fr_1.65fr]">
          <aside className="space-y-5">
            <div className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
              <p className="text-sm font-semibold text-slate-500">선택 환자</p>

              <div className="mt-4 rounded-2xl bg-[#fffaf6] p-4">
                <h2 className="text-xl font-bold text-slate-900">
                  {selectedPatient.name}
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  {selectedPatient.age} · {selectedPatient.gender} ·{" "}
                  {selectedPatient.condition}
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  담당 간병인:{" "}
                  {selectedPatient.caregiverName ? (
                    <span className="font-semibold text-emerald-600">
                      {selectedPatient.caregiverName}
                    </span>
                  ) : (
                    <span className="font-semibold text-slate-400">미배정</span>
                  )}
                </p>
              </div>

              <Link
                href={`/guardian/patients/${selectedPatient.id}`}
                className="mt-4 inline-flex w-full justify-center rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
              >
                환자 상세 보기
              </Link>
            </div>

            <div className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
              <div className="border-b border-[#ead7c8] px-5 py-4">
                <h2 className="font-bold">
                  생성 히스토리 ({patientSchedules.length})
                </h2>
              </div>

              <div className="p-4">
                {patientSchedules.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#ead7c8] p-6 text-center">
                    <p className="text-sm font-semibold text-slate-600">
                      생성된 스케줄이 없습니다.
                    </p>
                    <p className="mt-2 text-xs text-slate-400">
                      AI 스케줄 생성 버튼을 눌러 첫 버전을 생성하세요.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {patientSchedules.map((schedule) => (
                      <button
                        key={schedule.id}
                        type="button"
                        onClick={() => {
                          setSelectedVersionId(schedule.id);
                          setSelectedView("weekly");
                        }}
                        className={`w-full rounded-2xl border p-4 text-left transition ${
                          selectedSchedule?.id === schedule.id
                            ? "border-blue-200 bg-blue-50"
                            : "border-[#ead7c8] bg-white hover:bg-[#fffaf6]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <p className="font-bold">{schedule.version}</p>
                          <StatusBadge status={schedule.status} />
                        </div>

                        <p className="mt-2 text-sm text-slate-500">
                          생성 {schedule.createdAt}
                        </p>

                        {schedule.approvedAt && (
                          <p className="mt-1 text-xs text-emerald-600">
                            승인 {schedule.approvedAt}
                          </p>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </aside>

          <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
            {!selectedSchedule ? (
              <div className="p-12 text-center">
                <p className="text-lg font-bold text-slate-700">
                  열람할 AI 스케줄이 없습니다.
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  AI 스케줄을 생성하면 이 영역에 생성 히스토리가 표시됩니다.
                </p>
              </div>
            ) : (
              <>
                <div className="border-b border-[#ead7c8] px-5 py-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold">
                          {selectedSchedule.version} AI 케어 스케줄
                        </h2>
                        <StatusBadge status={selectedSchedule.status} />
                      </div>

                      <p className="mt-2 text-sm text-slate-500">
                        생성일 {selectedSchedule.createdAt}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {selectedSchedule.status === "관리자 승인 대기" && (
                        <button
                          type="button"
                          className="rounded-xl border border-yellow-200 bg-yellow-50 px-4 py-2 text-sm font-semibold text-yellow-700"
                        >
                          관리자 승인 대기
                        </button>
                      )}

                      {selectedSchedule.status === "승인됨" && (
                        <button
                          type="button"
                          className="rounded-xl border border-green-200 bg-green-50 px-4 py-2 text-sm font-semibold text-green-600"
                        >
                          열람 가능
                        </button>
                      )}

                      <button
                        type="button"
                        className="rounded-xl border border-[#ead7c8] bg-white px-4 py-2 text-sm font-semibold text-slate-700"
                      >
                        관리자 페이지에서 승인 가능
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-5">
                  <div className="mb-5 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
                    <p className="text-sm font-bold text-slate-700">
                      AI 경고 사항
                    </p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {selectedSchedule.warning}
                    </p>
                  </div>

                  {!canReadSchedule ? (
                    <ApprovalLockedView schedule={selectedSchedule} />
                  ) : (
                    <>
                      <div className="mb-5 flex flex-wrap gap-4 border-b border-[#ead7c8]">
                        <button
                          type="button"
                          onClick={() => setSelectedView("vip")}
                          className={`border-b-2 px-2 py-3 text-sm font-semibold transition ${
                            selectedView === "vip"
                              ? "border-[#1f3b2d] text-[#1f3b2d]"
                              : "border-transparent text-slate-600 hover:text-[#b85c3d]"
                          }`}
                        >
                          VIP 돌봄 계획서
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedView("weekly")}
                          className={`border-b-2 px-2 py-3 text-sm font-semibold transition ${
                            selectedView === "weekly"
                              ? "border-[#1f3b2d] text-[#1f3b2d]"
                              : "border-transparent text-slate-600 hover:text-[#b85c3d]"
                          }`}
                        >
                          주간 상세 스케줄
                        </button>
                      </div>

                      {selectedView === "vip" && (
                        <VipCarePlan schedule={selectedSchedule} />
                      )}

                      {selectedView === "weekly" && (
                        <WeeklySchedule schedule={selectedSchedule} />
                      )}
                    </>
                  )}
                </div>
              </>
            )}
          </section>
        </section>
      )}
    </>
  );
}

function ApprovalLockedView({
  schedule,
}: {
  schedule: AiScheduleVersion;
}) {
  return (
    <section className="rounded-3xl border border-dashed border-yellow-300 bg-yellow-50 p-10 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white text-3xl shadow-sm">
        🔒
      </div>

      <h3 className="mt-5 text-xl font-bold text-slate-800">
        관리자 승인 대기 중입니다.
      </h3>

      <p className="mt-3 text-sm leading-6 text-slate-600">
        {schedule.version} 스케줄은 AI가 생성한 초안 상태입니다. 관리자 승인 후
        VIP 돌봄 계획서와 주간 상세 스케줄을 열람할 수 있습니다.
      </p>

      <div className="mx-auto mt-6 max-w-xl rounded-2xl border border-yellow-200 bg-white p-5 text-left">
        <p className="text-sm font-bold text-slate-700">현재 상태</p>

        <div className="mt-3 space-y-2 text-sm text-slate-600">
          <p>· 생성 버전: {schedule.version}</p>
          <p>· 생성 시간: {schedule.createdAt}</p>
          <p>· 승인 상태: {schedule.status}</p>
          <p>· 보호자/간병인 열람: 차단</p>
          <p>· 관리자 페이지 열람 및 승인: 가능하도록 연결 예정</p>
        </div>
      </div>
    </section>
  );
}

function VipCarePlan({ schedule }: { schedule: AiScheduleVersion }) {
  const vipPlan = schedule.vipPlan;

  return (
    <div className="space-y-5">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-slate-800">{vipPlan.title}</h2>
        <p className="mt-1 text-sm text-slate-400">{vipPlan.subtitle}</p>
      </div>

      <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h3 className="font-bold">임상적 근거 및 목적</h3>
        </div>

        <div className="m-4 rounded-2xl border-l-4 border-emerald-400 bg-emerald-50 p-4">
          <ol className="list-inside list-decimal space-y-2 text-sm leading-6 text-slate-700">
            {vipPlan.clinicalPurpose.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </div>
      </section>

      <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h3 className="font-bold">Key Care Risks (주의 사항)</h3>
        </div>

        <ul className="list-inside list-disc space-y-2 p-5 text-sm leading-6 text-slate-700">
          {vipPlan.keyCareRisks.map((risk) => (
            <li key={risk}>{risk}</li>
          ))}
        </ul>
      </section>

      <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white">
        <div className="flex items-center justify-between bg-slate-700 px-5 py-3 text-white">
          <h3 className="font-bold">PATIENT CONDITION SUMMARY</h3>
          <span className="text-sm font-semibold">환자 상태 요약</span>
        </div>

        <div className="p-5">
          <h4 className="mb-3 font-bold">Main Condition (주요 상태)</h4>

          <div className="overflow-hidden rounded-2xl border border-[#ead7c8]">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="w-1/3 px-4 py-3 font-semibold">상태</th>
                  <th className="px-4 py-3 font-semibold">
                    케어 시 필수 숙지 사항
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#f0e2d6]">
                {vipPlan.patientConditionSummary.mainConditions.map((item) => (
                  <tr key={item.condition}>
                    <td className="px-4 py-3 text-slate-700">
                      {item.condition}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {item.careNote}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h4 className="mb-3 mt-5 font-bold">
            Other Issues (기타 관리 항목)
          </h4>

          <div className="overflow-hidden rounded-2xl border border-[#ead7c8]">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="w-1/3 px-4 py-3 font-semibold">항목</th>
                  <th className="px-4 py-3 font-semibold">
                    케어 시 필수 숙지 사항
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#f0e2d6]">
                {vipPlan.patientConditionSummary.otherIssues.map((item) => (
                  <tr key={item.issue}>
                    <td className="px-4 py-3 text-slate-700">{item.issue}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {item.careNote}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h3 className="font-bold">기본 케어 지침</h3>
        </div>

        <div className="grid gap-4 p-5 md:grid-cols-2">
          {vipPlan.basicCareGuide.map((guide) => (
            <article
              key={guide.title}
              className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4"
            >
              <h4 className="font-bold text-slate-800">{guide.title}</h4>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {guide.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h3 className="font-bold">스케줄 선정 이유</h3>
        </div>

        <div className="divide-y divide-[#f0e2d6]">
          {vipPlan.careRationale.map((item) => (
            <article key={item.category} className="p-5">
              <h4 className="font-bold text-[#b85c3d]">{item.category}</h4>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {item.reason}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function WeeklySchedule({ schedule }: { schedule: AiScheduleVersion }) {
  return (
    <div className="grid gap-4 xl:grid-cols-3">
      {schedule.weeklySchedule.map((daySchedule) => (
        <section
          key={daySchedule.day}
          className="overflow-hidden rounded-2xl border border-[#ead7c8] bg-white"
        >
          <div className="border-b border-[#ead7c8] bg-[#fffaf6] px-4 py-3">
            <h3 className="font-bold">{daySchedule.day}</h3>
          </div>

          <div className="divide-y divide-[#f0e2d6]">
            {daySchedule.tasks.map((task) => (
              <article
                key={`${daySchedule.day}-${task.time}-${task.title}`}
                className="p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-900">{task.time}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-600">
                        {task.category}
                      </span>
                      <span className="font-semibold text-slate-800">
                        {task.title}
                      </span>
                    </div>
                  </div>

                  <PriorityBadge priority={task.priority} />
                </div>

                <p className="mt-3 text-sm leading-6 text-slate-500">
                  {task.detail}
                </p>

                <p className="mt-2 text-xs text-slate-400">
                  선정 이유: {task.reason}
                </p>

                <p className="mt-1 text-xs text-slate-400">범위: {task.scope}</p>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function StatusBadge({ status }: { status: ScheduleStatus }) {
  const styleMap: Record<ScheduleStatus, string> = {
    "관리자 승인 대기": "border-yellow-300 bg-yellow-50 text-yellow-700",
    승인됨: "border-green-300 bg-green-50 text-green-600",
    반려됨: "border-red-300 bg-red-50 text-red-600",
  };

  return (
    <span
      className={`rounded-md border px-2 py-1 text-xs font-semibold ${styleMap[status]}`}
    >
      {status}
    </span>
  );
}

function PriorityBadge({ priority }: { priority: ScheduleTask["priority"] }) {
  const styleMap: Record<ScheduleTask["priority"], string> = {
    필수: "border-red-300 bg-red-50 text-red-600",
    권장: "border-orange-300 bg-orange-50 text-orange-600",
    선택: "border-slate-300 bg-slate-50 text-slate-600",
  };

  return (
    <span
      className={`shrink-0 rounded-md border px-2 py-1 text-xs font-semibold ${styleMap[priority]}`}
    >
      {priority}
    </span>
  );
}

function createVipPlan(
  patientName: string,
  condition: string,
  mobilityNote: string
): VipPlan {
  return {
    title: "Premium Home Caregiver Guide & Plan",
    subtitle: `${patientName}님 전담 간병인을 위한 VIP 돌봄 계획서`,
    clinicalPurpose: [
      "규칙적인 일상, 식사, 산책, 취침 루틴을 유지하여 일기 리듬을 안정화하고 야간 수면의 질을 향상시킵니다.",
      "보행 보조기구 사용 시 밀착 보조를 통해 낙상 위험을 낮추고, 하체 근육 유지를 돕습니다.",
      "복약 시간 알림과 관찰 기록을 반복 수행하여 보호자가 상태 변화를 빠르게 확인할 수 있도록 합니다.",
    ],
    keyCareRisks: [
      "[낙상 절대 주의] 기립성 저혈압 및 균형 상실 위험. 이동 시 반드시 손 닿는 거리에서 밀착 보조.",
      "[활력징후 관찰] 아침, 저녁 혈압과 식사량, 수분 섭취, 배변 여부를 체크하고 특이사항 보고.",
      "[피부·위생] 장시간 같은 자세 방지, 기저귀 착용 시 주기적인 확인 및 피부 상태 관리.",
    ],
    patientConditionSummary: {
      mainConditions: [
        {
          condition,
          careNote:
            "환자 상태에 맞춰 설명은 짧고 천천히 제공하며, 거부감이 있으면 활동 강도를 낮춥니다.",
        },
        {
          condition: "이동 및 낙상 위험",
          careNote: mobilityNote,
        },
      ],
      otherIssues: [
        {
          issue: "기저귀 또는 배변 관리",
          careNote:
            "피부 상태 유지를 위해 배변 여부를 수시로 확인하고 위생적으로 관리합니다.",
        },
        {
          issue: "인지 능력 변동",
          careNote:
            "모든 케어 진행 과정을 설명하고 동의를 구한 뒤 천천히 진행합니다.",
        },
      ],
    },
    basicCareGuide: [
      {
        title: "식사 및 수분 섭취",
        description:
          "식사량, 수분 섭취량, 삼킴 불편 여부를 확인하고 거부가 반복되면 보호자에게 공유합니다.",
      },
      {
        title: "복약 알림",
        description:
          "복약 시간 알림과 복용 여부 기록만 수행합니다. 처방 판단이나 약 변경은 하지 않습니다.",
      },
      {
        title: "운동 및 이동 보조",
        description:
          "실내 걷기나 관절 스트레칭은 컨디션에 따라 진행하고, 이동 전 주변 장애물을 확인합니다.",
      },
      {
        title: "위생 및 피부 관리",
        description:
          "세면, 구강 관리, 기저귀 확인, 피부 상태 관찰을 일상 루틴에 포함합니다.",
      },
    ],
    careRationale: [
      {
        category: "아침 루틴 선정 이유",
        reason:
          "기상 직후 컨디션과 수면 상태를 확인해야 당일 활동 강도를 조절할 수 있습니다.",
      },
      {
        category: "식사 보조 선정 이유",
        reason:
          "식사량 변화는 컨디션 저하의 초기 신호가 될 수 있어 매일 반복 관찰이 필요합니다.",
      },
      {
        category: "운동 보조 선정 이유",
        reason:
          "가벼운 활동은 근력 유지와 일상 리듬 유지에 도움이 되지만 낙상 위험을 고려해 밀착 보조가 필요합니다.",
      },
      {
        category: "공유 메모 선정 이유",
        reason:
          "보호자와 간병인이 같은 정보를 기준으로 판단할 수 있도록 매 방문 후 기록을 남겨야 합니다.",
      },
    ],
  };
}

function createWeeklyTemplate(patientName: string) {
  const baseTasks: ScheduleTask[] = [
    {
      time: "07:00–08:00",
      category: "신체 돌봄",
      title: "기상 보조 및 구강 관리",
      detail: `${patientName}님의 기상 상태를 확인하고 세면, 구강 관리, 옷 갈아입기를 보조합니다.`,
      reason: "기상 직후 상태 확인은 당일 컨디션과 낙상 위험 판단의 기준이 됩니다.",
      scope: "비의료 범위의 일상 돌봄 루틴",
      priority: "필수",
    },
    {
      time: "08:00–08:30",
      category: "식사 · 영양",
      title: "아침 식사 보조",
      detail: "식사량, 수분 섭취량, 식사 거부 여부를 확인하고 기록합니다.",
      reason: "식사량 변화는 컨디션 저하나 소화 문제를 조기에 파악하는 단서가 됩니다.",
      scope: "일상 식사 보조 및 관찰",
      priority: "권장",
    },
    {
      time: "09:00–09:15",
      category: "복약 알림",
      title: "복약 시간 알림",
      detail:
        "보호자가 지정한 복약 시간 알림과 복용 여부 기록만 수행합니다.",
      reason: "복약 누락 방지와 보호자 확인을 위해 시간대별 기록이 필요합니다.",
      scope: "비의료 복약 알림",
      priority: "권장",
    },
    {
      time: "10:00–10:30",
      category: "운동 보조",
      title: "관절 스트레칭",
      detail:
        "무리하지 않는 범위에서 가벼운 스트레칭이나 실내 걷기를 보조합니다.",
      reason: "가벼운 움직임은 근력 유지와 일상 리듬 유지에 도움이 됩니다.",
      scope: "일상 활동 보조",
      priority: "필수",
    },
    {
      time: "12:00–12:30",
      category: "식사 · 영양",
      title: "점심 식사 보조",
      detail: "식사량과 삼킴 불편 여부를 관찰하고 특이사항을 기록합니다.",
      reason: "점심 식사량은 오전 활동 이후 체력 상태를 확인하는 지표가 됩니다.",
      scope: "일상 식사 보조 및 관찰",
      priority: "선택",
    },
    {
      time: "14:00–14:30",
      category: "인지 활동",
      title: "대화 및 회상 활동",
      detail:
        "가벼운 대화, 사진 보기, 오늘 날짜 확인 등 인지 자극 활동을 진행합니다.",
      reason:
        "짧고 반복적인 인지 자극은 정서 안정과 일상성 유지에 도움이 됩니다.",
      scope: "정서 지원 및 인지 자극",
      priority: "권장",
    },
  ];

  return [
    { day: "월요일", tasks: baseTasks },
    {
      day: "화요일",
      tasks: baseTasks.map((task, index) => ({
        ...task,
        priority: index % 2 === 0 ? "권장" : task.priority,
      })),
    },
    {
      day: "수요일",
      tasks: baseTasks.map((task, index) => ({
        ...task,
        priority: index % 3 === 0 ? "선택" : task.priority,
      })),
    },
    { day: "목요일", tasks: baseTasks },
    {
      day: "금요일",
      tasks: baseTasks.map((task, index) => ({
        ...task,
        priority: index % 2 === 0 ? "필수" : task.priority,
      })),
    },
    { day: "토요일", tasks: baseTasks.slice(0, 4) },
    { day: "일요일", tasks: baseTasks.slice(0, 3) },
  ];
}

function formatDateTime(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  const hour = `${date.getHours()}`.padStart(2, "0");
  const minute = `${date.getMinutes()}`.padStart(2, "0");

  return `${year}-${month}-${day} ${hour}:${minute}`;
}

function getVersionNumber(version: string) {
  return Number(version.replace("v", "")) || 0;
}