"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type ReportStatus = "ACTIVE" | "PENDING" | "EXPIRED";
type ScheduleTab = "plan" | "weekly";

type WeeklySchedule = {
  day: string;
  morning: string;
  afternoon: string;
  evening: string;
};

type AiCareReport = {
  id: string;
  version: string;
  createdAt: string;
  approvedAt?: string;
  requestedBy: string;
  status: ReportStatus;
  title: string;
  subtitle: string;
  clinicalPurpose: string[];
  risks: string[];
  conditionSummary: { condition: string; requiredCare: string }[];
  otherIssues: { issue: string; requiredCare: string }[];
  weeklySchedule: WeeklySchedule[];
};

type PatientAiRequest = {
  id: string;
  name: string;
  phone: string;
  guardianName: string;
  guardianRequest: string;
  reports: AiCareReport[];
};

const statusLabel: Record<ReportStatus, string> = {
  ACTIVE: "활성",
  PENDING: "승인 대기",
  EXPIRED: "만료",
};

const statusClassName: Record<ReportStatus, string> = {
  ACTIVE: "border-green-200 bg-green-50 text-green-700",
  PENDING: "border-amber-200 bg-amber-50 text-amber-700",
  EXPIRED: "border-slate-200 bg-slate-50 text-slate-500",
};

const initialPatients: PatientAiRequest[] = [
  {
    id: "patient-jin",
    name: "진엔스더",
    phone: "010-3000-1201",
    guardianName: "김민정",
    guardianRequest: "야간 수면 불안과 낙상 예방을 중심으로 주간 돌봄 계획을 재생성해 주세요.",
    reports: [
      {
        id: "report-jin-v4",
        version: "v4",
        createdAt: "2026-07-10 22:42",
        approvedAt: "07-10 22:42",
        requestedBy: "보호자 김민정",
        status: "ACTIVE",
        title: "Premium Home Caregiver Guide & Plan",
        subtitle: "가족 및 전담 간병인을 위한 VIP 돌봄 계획서",
        clinicalPurpose: [
          "규칙적인 일상, 식사, 산책, 취침을 유지하여 일주기 리듬을 안정화합니다.",
          "보행 보조기 사용 시 밀착 보조와 실내 낙상 위험 구역 정리를 병행합니다.",
          "복약 시간 알림과 관찰 사항을 보호자에게 즉시 공유합니다.",
        ],
        risks: [
          "낙상 절대 주의: 기립성 저혈압 및 균형 상실 위험이 있어 이동 시 반드시 동행합니다.",
          "혈압 관련 관찰: 저녁 혈압·맥박 측정 및 기록, 이상 수치 시 보호자에게 즉시 보고합니다.",
          "피부·위생: 장시간 같은 자세 방지, 기저귀 착용 시 주기적 확인 및 배리어 크림 도포가 필요합니다.",
        ],
        conditionSummary: [
          { condition: "자립 보행(보조기구 사용)", requiredCare: "스스로 걸을 수 있으나 낙상 예방을 위해 밀착 보조가 필요합니다." },
          { condition: "혈압 관리 필요", requiredCare: "매일 기상 후 및 약 복용 1~2시간 후 가정용 혈압계로 측정 기록합니다." },
        ],
        otherIssues: [
          { issue: "기저귀 상시 착용", requiredCare: "피부 상태 유지를 위해 배변 여부를 수시로 확인하고 위생적으로 관리합니다." },
          { issue: "인지 능력 명료", requiredCare: "모든 케어 전 행동을 설명하고 동의를 구해 존중해 주세요." },
        ],
        weeklySchedule: createWeeklySchedule("혈압 확인", "산책 및 인지 활동", "취침 준비와 낙상 위험 점검"),
      },
      {
        id: "report-jin-v3",
        version: "v3",
        createdAt: "2026-07-10 22:18",
        requestedBy: "보호자 김민정",
        status: "PENDING",
        title: "Premium Home Caregiver Guide & Plan",
        subtitle: "보호자 요청 반영 전 승인 대기 계획서",
        clinicalPurpose: [
          "야간 불안 완화를 위해 일정한 취침 루틴을 적용합니다.",
          "수면 전 화장실 이동과 침실 동선을 점검합니다.",
          "보호자 요청 사항을 간병인에게 명확히 전달합니다.",
        ],
        risks: [
          "야간 이동 시 낙상 위험이 큽니다.",
          "수분 섭취 부족 여부를 함께 관찰해야 합니다.",
        ],
        conditionSummary: [
          { condition: "야간 불안", requiredCare: "취침 전 조명과 주변 소음을 줄이고 반복 설명을 제공합니다." },
          { condition: "수면 중 각성", requiredCare: "깨는 횟수와 시간을 기록해 보호자에게 공유합니다." },
        ],
        otherIssues: [
          { issue: "보호자 추가 요청", requiredCare: "침실 주변 동선 정리와 야간 호출벨 위치 확인이 필요합니다." },
        ],
        weeklySchedule: createWeeklySchedule("컨디션 확인", "가벼운 실내 활동", "수면 환경 조성"),
      },
      {
        id: "report-jin-v2",
        version: "v2",
        createdAt: "2026-07-07 21:50",
        approvedAt: "07-09 15:53",
        requestedBy: "관리자 생성",
        status: "EXPIRED",
        title: "Premium Home Caregiver Guide & Plan",
        subtitle: "이전 승인 계획서",
        clinicalPurpose: ["기본 식사 보조와 복약 알림을 중심으로 구성했습니다."],
        risks: ["외출 시 보조기구 사용 여부를 확인합니다."],
        conditionSummary: [
          { condition: "일상 보조 필요", requiredCare: "식사, 복약, 이동 보조를 일정 시간대별로 수행합니다." },
        ],
        otherIssues: [
          { issue: "기록 관리", requiredCare: "수행 내용은 돌봄 기록에 남깁니다." },
        ],
        weeklySchedule: createWeeklySchedule("복약 알림", "식사 보조", "안전 확인"),
      },
      {
        id: "report-jin-v1",
        version: "v1",
        createdAt: "2026-06-07 09:44",
        approvedAt: "07-10 22:19",
        requestedBy: "초기 등록",
        status: "EXPIRED",
        title: "Premium Home Caregiver Guide & Plan",
        subtitle: "초기 돌봄 계획서",
        clinicalPurpose: ["환자 기본 생활 리듬 파악을 목적으로 생성했습니다."],
        risks: ["초기 관찰 기간에는 보호자 문의 사항을 즉시 공유합니다."],
        conditionSummary: [
          { condition: "초기 관찰", requiredCare: "일상 루틴과 식사량, 수면 상태를 우선 기록합니다." },
        ],
        otherIssues: [
          { issue: "기본 정보 확인", requiredCare: "간병인 배정 전 보호자 입력 정보를 확인합니다." },
        ],
        weeklySchedule: createWeeklySchedule("기상 보조", "생활 루틴 확인", "취침 준비"),
      },
    ],
  },
  {
    id: "patient-song",
    name: "송영수",
    phone: "010-2244-7873",
    guardianName: "강영우",
    guardianRequest: "정서 돌봄과 인지 활동을 포함한 주간 계획을 요청했습니다.",
    reports: [
      {
        id: "report-song-v2",
        version: "v2",
        createdAt: "2026-07-13 14:20",
        approvedAt: "07-13 16:30",
        requestedBy: "보호자 강영우",
        status: "ACTIVE",
        title: "Premium Home Caregiver Guide & Plan",
        subtitle: "정서 돌봄 중심 주간 계획서",
        clinicalPurpose: [
          "정서 안정과 회상 대화를 통해 방문 시간의 불안을 낮춥니다.",
          "인지 활동은 짧고 반복 가능한 활동으로 구성합니다.",
        ],
        risks: ["활동 시간이 길어지면 피로감이 누적될 수 있으므로 20분 단위로 휴식합니다."],
        conditionSummary: [
          { condition: "인지 활동 필요", requiredCare: "달력 확인, 사진 회상 대화, 짧은 퍼즐 활동을 제공합니다." },
        ],
        otherIssues: [
          { issue: "정서적 고립", requiredCare: "방문 시작과 종료 시 짧은 안부 대화를 기록합니다." },
        ],
        weeklySchedule: createWeeklySchedule("안부 확인", "회상 대화와 퍼즐", "보호자 공유 메모 정리"),
      },
      {
        id: "report-song-v1",
        version: "v1",
        createdAt: "2026-07-10 11:30",
        requestedBy: "보호자 강영우",
        status: "PENDING",
        title: "Premium Home Caregiver Guide & Plan",
        subtitle: "보호자 수정 요청 계획서",
        clinicalPurpose: ["오후 시간대 정서 돌봄 빈도를 높이는 요청입니다."],
        risks: ["수행 범위가 의료 행위로 확장되지 않도록 주의합니다."],
        conditionSummary: [
          { condition: "오후 불안", requiredCare: "오후 방문 시 말벗과 산책 보조를 우선 배치합니다." },
        ],
        otherIssues: [
          { issue: "보호자 요청", requiredCare: "매 방문 후 간단한 인수인계 메모를 남깁니다." },
        ],
        weeklySchedule: createWeeklySchedule("컨디션 확인", "정서 돌봄", "인수인계"),
      },
    ],
  },
  {
    id: "patient-park",
    name: "박인호",
    phone: "010-1007-3730",
    guardianName: "홍수호",
    guardianRequest: "복약 알림과 이동 보조 중심의 신규 AI 스케줄 생성을 요청했습니다.",
    reports: [
      {
        id: "report-park-v1",
        version: "v1",
        createdAt: "2026-07-16 09:50",
        requestedBy: "보호자 홍수호",
        status: "PENDING",
        title: "Premium Home Caregiver Guide & Plan",
        subtitle: "복약 알림 및 이동 보조 계획서",
        clinicalPurpose: [
          "복약 시간 알림과 복약 여부 확인을 비의료 범위에서 수행합니다.",
          "이동 시 낙상 위험 구역을 먼저 확인합니다.",
        ],
        risks: ["복약 조제나 투약 판단은 금지하고, 알림과 확인만 수행합니다."],
        conditionSummary: [
          { condition: "복약 알림 필요", requiredCare: "정해진 시간에 알림 후 보호자 공유 기록을 남깁니다." },
          { condition: "실내 이동 보조", requiredCare: "문턱, 욕실, 침실 이동 시 밀착 보조합니다." },
        ],
        otherIssues: [
          { issue: "식사량 편차", requiredCare: "식사량은 비율로 기록하고 이상 시 보호자에게 공유합니다." },
        ],
        weeklySchedule: createWeeklySchedule("복약 알림", "실내 보행 보조", "식사량과 컨디션 기록"),
      },
    ],
  },
];

export default function AdminAiSchedulePage() {
  const [patients, setPatients] = useState(initialPatients);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [selectedReportId, setSelectedReportId] = useState("");
  const [activeTab, setActiveTab] = useState<ScheduleTab>("plan");
  const [noticeMessage, setNoticeMessage] = useState("");

  const selectedPatient = useMemo(
    () => patients.find((patient) => patient.id === selectedPatientId) ?? null,
    [patients, selectedPatientId]
  );

  const selectedReport = useMemo(() => {
    if (!selectedPatient) {
      return null;
    }

    return (
      selectedPatient.reports.find((report) => report.id === selectedReportId) ??
      selectedPatient.reports[0] ??
      null
    );
  }, [selectedPatient, selectedReportId]);

  function handlePatientChange(patientId: string) {
    const nextPatient = patients.find((patient) => patient.id === patientId) ?? null;
    setSelectedPatientId(patientId);
    setSelectedReportId(nextPatient?.reports[0]?.id ?? "");
    setActiveTab("plan");
    setNoticeMessage("");
  }

  function createPendingReport() {
    if (!selectedPatient) {
      setNoticeMessage("환자를 먼저 선택해 주세요.");
      return;
    }

    const nextVersion = `v${selectedPatient.reports.length + 1}`;
    const nextReport: AiCareReport = {
      id: `report-${selectedPatient.id}-${Date.now()}`,
      version: nextVersion,
      createdAt: formatNow(),
      requestedBy: "관리자 생성",
      status: "PENDING",
      title: "Premium Home Caregiver Guide & Plan",
      subtitle: "관리자 생성 후 승인 대기 중인 계획서",
      clinicalPurpose: [
        "보호자 AI 생성 요청을 바탕으로 비의료 돌봄 범위의 주간 계획을 구성했습니다.",
        "관리자는 승인 전 수행 내용이 의료 행위로 확장되지 않는지 검토해야 합니다.",
      ],
      risks: [
        "의료 판단, 처치, 투약 조제는 제외하고 알림·관찰·생활 보조 중심으로 제한합니다.",
        "낙상, 수면, 식사량 변화는 보호자에게 공유하도록 구성합니다.",
      ],
      conditionSummary: [
        { condition: "보호자 요청 반영", requiredCare: selectedPatient.guardianRequest },
        { condition: "주간 루틴 관리", requiredCare: "기상, 식사, 활동, 취침 시간을 일정하게 유지합니다." },
      ],
      otherIssues: [
        { issue: "관리자 승인 필요", requiredCare: "승인 후 활성 계획서로 전환하고 이전 활성 계획서는 만료 처리합니다." },
      ],
      weeklySchedule: createWeeklySchedule("건강 상태 관찰", "생활 보조와 인지 활동", "취침 준비와 인수인계"),
    };

    setPatients((current) =>
      current.map((patient) =>
        patient.id === selectedPatient.id
          ? { ...patient, reports: [nextReport, ...patient.reports] }
          : patient
      )
    );
    setSelectedReportId(nextReport.id);
    setActiveTab("plan");
    setNoticeMessage("AI 스케줄 초안이 생성되었습니다. 승인 대기 상태로 히스토리에 추가됩니다.");
  }

  function updateReportStatus(reportId: string, nextStatus: ReportStatus) {
    if (!selectedPatient) {
      return;
    }

    setPatients((current) =>
      current.map((patient) => {
        if (patient.id !== selectedPatient.id) {
          return patient;
        }

        return {
          ...patient,
          reports: patient.reports.map((report) => {
            if (report.id === reportId) {
              return {
                ...report,
                status: nextStatus,
                approvedAt: nextStatus === "ACTIVE" ? formatShortNow() : report.approvedAt,
              };
            }

            if (nextStatus === "ACTIVE" && report.status === "ACTIVE") {
              return { ...report, status: "EXPIRED" };
            }

            return report;
          }),
        };
      })
    );

    setNoticeMessage(
      nextStatus === "ACTIVE"
        ? "선택한 AI 케어 스케줄을 활성화했습니다. 기존 활성 계획서는 만료 처리됩니다."
        : "선택한 AI 케어 스케줄 상태를 변경했습니다."
    );
  }

  return (
    <>
      <section className="mb-5 rounded-2xl border border-purple-300 bg-purple-50 px-5 py-3 text-sm font-semibold text-slate-700">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <p>
            <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1f3b2d] text-xs text-white">i</span>
            관리자 뷰 · 보호자 AI 생성 요청을 확인하고, 관리자가 승인 및 생성 후 보고서를 상세 조회합니다.
          </p>
          <Link
            href="/dashboard/ai-approvals"
            className="w-fit rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#a64f34]"
          >
            AI 승인 관리로 이동 ›
          </Link>
        </div>
      </section>

      <header className="mb-5">
        <h1 className="text-2xl font-bold text-slate-900">AI 비의료 케어 스케줄</h1>
        <p className="mt-2 text-sm text-slate-500">
          환자를 선택하면 생성 히스토리, VIP 돌봄 계획서, 주간 상세 스케줄을 확인할 수 있습니다.
        </p>
      </header>

      <section className="mb-5 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-5 py-3 text-sm font-semibold text-slate-700">
        AI가 생성한 스케줄은 비의료 돌봄 범위로 제한됩니다. 승인 전 내용을 반드시 검토하세요.
      </section>

      <section className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <select
          value={selectedPatientId}
          onChange={(event) => handlePatientChange(event.target.value)}
          className="w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20 sm:max-w-xs"
        >
          <option value="">환자 선택</option>
          {patients.map((patient) => (
            <option key={patient.id} value={patient.id}>
              {patient.name} ({patient.phone})
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={createPendingReport}
          disabled={!selectedPatient}
          className="w-full rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:bg-[#b85c3d]/60 sm:w-fit"
        >
          AI 스케줄 생성
        </button>
      </section>

      {!selectedPatient || !selectedReport ? (
        <section className="rounded-3xl border border-[#ead7c8] bg-white px-5 py-16 text-center text-sm text-slate-400 shadow-sm">
          환자를 선택하면 AI 케어 스케줄 생성 히스토리와 상세 보고서가 표시됩니다.
        </section>
      ) : (
        <section className="grid gap-5 xl:grid-cols-[300px_1fr]">
          <aside className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
            <div className="border-b border-[#ead7c8] px-5 py-4">
              <h2 className="font-bold text-slate-900">생성 히스토리 ({selectedPatient.reports.length})</h2>
              <p className="mt-1 text-sm text-slate-400">
                보호자 {selectedPatient.guardianName} 요청 기준
              </p>
            </div>
            <div className="space-y-3 p-3">
              {selectedPatient.reports.map((report) => {
                const isActive = selectedReport.id === report.id;

                return (
                  <button
                    key={report.id}
                    type="button"
                    onClick={() => {
                      setSelectedReportId(report.id);
                      setNoticeMessage("");
                    }}
                    className={`w-full rounded-2xl border p-4 text-left transition hover:border-[#b85c3d] ${
                      isActive ? "border-[#b85c3d] bg-blue-50" : "border-[#ead7c8] bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-lg font-black text-slate-900">{report.version}</p>
                        <p className="mt-1 text-xs text-slate-400">{report.createdAt}</p>
                      </div>
                      <span className={`rounded-md border px-2 py-1 text-xs font-bold ${statusClassName[report.status]}`}>
                        {statusLabel[report.status]}
                      </span>
                    </div>
                    <p className="mt-3 text-xs font-semibold text-slate-500">{report.requestedBy}</p>
                    {report.approvedAt && (
                      <p className="mt-1 text-xs font-bold text-green-600">승인 {report.approvedAt}</p>
                    )}
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="min-w-0">
            <div className="mb-4 flex flex-col gap-3 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900">{selectedPatient.name} AI 케어 보고서</h2>
                  <span className={`rounded-md border px-2 py-1 text-xs font-bold ${statusClassName[selectedReport.status]}`}>
                    {statusLabel[selectedReport.status]}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-500">
                  {selectedPatient.guardianRequest}
                </p>
              </div>
              {selectedReport.status === "PENDING" && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => updateReportStatus(selectedReport.id, "ACTIVE")}
                    className="rounded-xl bg-[#b85c3d] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#a64f34]"
                  >
                    승인
                  </button>
                  <button
                    type="button"
                    onClick={() => setNoticeMessage("수정 요청 알림을 보호자와 담당 관리자에게 전송했습니다.")}
                    className="rounded-xl border border-[#ddcdbd] bg-white px-4 py-2.5 text-sm font-bold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                  >
                    수정 요청
                  </button>
                  <button
                    type="button"
                    onClick={() => updateReportStatus(selectedReport.id, "EXPIRED")}
                    className="rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-bold text-red-500 transition hover:bg-red-50"
                  >
                    거절
                  </button>
                </div>
              )}
            </div>

            {noticeMessage && (
              <p className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                {noticeMessage}
              </p>
            )}

            <nav className="mb-5 flex gap-8 border-b border-[#ddcdbd] text-sm font-bold text-slate-600">
              <TabButton active={activeTab === "plan"} onClick={() => setActiveTab("plan")}>
                VIP 돌봄 계획서
              </TabButton>
              <TabButton active={activeTab === "weekly"} onClick={() => setActiveTab("weekly")}>
                주간 상세 스케줄
              </TabButton>
            </nav>

            {activeTab === "plan" ? (
              <CarePlanReport report={selectedReport} />
            ) : (
              <WeeklyScheduleTable report={selectedReport} />
            )}
          </section>
        </section>
      )}
    </>
  );
}

function CarePlanReport({ report }: { report: AiCareReport }) {
  return (
    <div className="space-y-4">
      <section className="text-center">
        <h2 className="text-xl font-black text-slate-800">{report.title}</h2>
        <p className="mt-1 text-sm text-slate-400">{report.subtitle}</p>
      </section>

      <ReportCard title="임상적 근거 및 목적">
        <ol className="rounded-xl border-l-4 border-emerald-400 bg-emerald-50 px-5 py-4 text-sm leading-7 text-slate-700">
          {report.clinicalPurpose.map((item, index) => (
            <li key={item}>{index + 1}. {item}</li>
          ))}
        </ol>
      </ReportCard>

      <ReportCard title="Key Care Risks (주의 사항)">
        <ul className="list-disc space-y-2 pl-5 text-sm leading-7 text-slate-700">
          {report.risks.map((risk) => (
            <li key={risk}>{risk}</li>
          ))}
        </ul>
      </ReportCard>

      <ReportCard title="PATIENT CONDITION SUMMARY">
        <DataTable
          title="Main Condition (주요 상태)"
          leftHeader="상태"
          rightHeader="케어 시 필수 숙지 사항"
          rows={report.conditionSummary.map((item) => [item.condition, item.requiredCare])}
        />
        <div className="mt-5">
          <DataTable
            title="Other Issues (기타 관리 항목)"
            leftHeader="항목"
            rightHeader="케어 시 필수 숙지 사항"
            rows={report.otherIssues.map((item) => [item.issue, item.requiredCare])}
          />
        </div>
      </ReportCard>
    </div>
  );
}

function WeeklyScheduleTable({ report }: { report: AiCareReport }) {
  return (
    <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="border-b border-[#ead7c8] px-5 py-4">
        <h2 className="font-bold text-slate-900">주간 상세 스케줄</h2>
        <p className="mt-1 text-sm text-slate-400">
          {report.version} 계획서 기준 · 비의료 돌봄 범위 내 수행 항목
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 text-slate-500">
              <th className="border-b border-r border-[#ead7c8] px-4 py-3 text-left font-bold">요일</th>
              <th className="border-b border-r border-[#ead7c8] px-4 py-3 text-left font-bold">오전</th>
              <th className="border-b border-r border-[#ead7c8] px-4 py-3 text-left font-bold">오후</th>
              <th className="border-b border-[#ead7c8] px-4 py-3 text-left font-bold">저녁</th>
            </tr>
          </thead>
          <tbody>
            {report.weeklySchedule.map((row) => (
              <tr key={row.day} className="align-top">
                <th className="border-b border-r border-[#ead7c8] bg-[#fffaf6] px-4 py-4 text-left font-black text-slate-800">
                  {row.day}
                </th>
                <td className="border-b border-r border-[#ead7c8] px-4 py-4 leading-6 text-slate-600">{row.morning}</td>
                <td className="border-b border-r border-[#ead7c8] px-4 py-4 leading-6 text-slate-600">{row.afternoon}</td>
                <td className="border-b border-[#ead7c8] px-4 py-4 leading-6 text-slate-600">{row.evening}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ReportCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <h3 className="border-b border-[#ead7c8] px-5 py-3 font-bold text-slate-900">{title}</h3>
      <div className="p-5">{children}</div>
    </section>
  );
}

function DataTable({
  title,
  leftHeader,
  rightHeader,
  rows,
}: {
  title: string;
  leftHeader: string;
  rightHeader: string;
  rows: string[][];
}) {
  return (
    <div>
      <h4 className="mb-3 font-bold text-slate-800">{title}</h4>
      <div className="overflow-hidden rounded-2xl border border-[#ead7c8]">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 text-slate-500">
              <th className="w-1/3 border-b border-r border-[#ead7c8] px-4 py-3 text-left font-bold">{leftHeader}</th>
              <th className="border-b border-[#ead7c8] px-4 py-3 text-left font-bold">{rightHeader}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([left, right]) => (
              <tr key={`${left}-${right}`}>
                <td className="border-b border-r border-[#ead7c8] px-4 py-3 text-slate-700">{left}</td>
                <td className="border-b border-[#ead7c8] px-4 py-3 leading-6 text-slate-600">{right}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 border-b-2 px-1 pb-3 transition ${
        active ? "border-[#1f3b2d] text-[#1f3b2d]" : "border-transparent hover:text-[#b85c3d]"
      }`}
    >
      {children}
    </button>
  );
}

function createWeeklySchedule(morning: string, afternoon: string, evening: string): WeeklySchedule[] {
  return ["월", "화", "수", "목", "금", "토", "일"].map((day) => ({
    day,
    morning: `${morning} · 아침 컨디션과 환경 확인`,
    afternoon: `${afternoon} · 돌봄 기록과 보호자 공유 메모 확인`,
    evening: `${evening} · 다음 방문 인수인계 작성`,
  }));
}

function formatNow() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hour = String(now.getHours()).padStart(2, "0");
  const minute = String(now.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day} ${hour}:${minute}`;
}

function formatShortNow() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hour = String(now.getHours()).padStart(2, "0");
  const minute = String(now.getMinutes()).padStart(2, "0");

  return `${month}-${day} ${hour}:${minute}`;
}
