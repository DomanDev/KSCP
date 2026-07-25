"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import {
  getAgeText,
  getAssignedPatient,
  getAssignedPatientSurveySummary,
  getAssignmentSchedule,
  getCaregiverApiErrorMessage,
  getGenderText,
  getKoreaDateKey,
  getProfileText,
  getTodayScheduleTasks,
  isKoreaTodayWithinPeriod,
  startAcceptedAssignment,
  type CaregiverPatientSurveySummary,
  type AssignedPatientResponse,
  type AssignmentSchedule,
  type ScheduleTask,
} from "../../_lib/caregiverApi";

type PatientTab =
  | "timeline"
  | "info"
  | "today-care"
  | "care-records"
  | "shared-memo"
  | "senior-care"
  | "ai-guide";

const tabs: { id: PatientTab; label: string; icon: string }[] = [
  { id: "timeline", label: "케어 타임라인", icon: "◷" },
  { id: "info", label: "환자 정보", icon: "♙" },
  { id: "today-care", label: "오늘 케어", icon: "◷" },
  { id: "care-records", label: "케어 기록", icon: "▤" },
  { id: "shared-memo", label: "공유 메모", icon: "☵" },
  { id: "senior-care", label: "시니어케어", icon: "♡" },
  { id: "ai-guide", label: "AI 인수인계 가이드", icon: "♢" },
];

const statusLabel: Record<string, string> = {
  ACCEPTED: "수락됨",
  ACTIVE: "진행중",
};

const mapProviders = [
  {
    label: "네이버 지도",
    getUrl: (address: string) =>
      `https://map.naver.com/p/search/${encodeURIComponent(address)}`,
  },
  {
    label: "카카오맵",
    getUrl: (address: string) =>
      `https://map.kakao.com/link/search/${encodeURIComponent(address)}`,
  },
  {
    label: "Google 지도",
    getUrl: (address: string) =>
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`,
  },
];

export default function CaregiverPatientDetailPage() {
  const params = useParams<{ patientId: string }>();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab") as PatientTab | null;
  const activeTab = tabs.some((tab) => tab.id === tabParam) ? tabParam ?? "info" : "info";

  const [patient, setPatient] = useState<AssignedPatientResponse | null>(null);
  const [schedule, setSchedule] = useState<AssignmentSchedule | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [scheduleMessage, setScheduleMessage] = useState("");

  const [
    isStartingCare,
    setIsStartingCare,
  ] = useState(false);

  const [
    actionMessage,
    setActionMessage,
  ] = useState("");

  const [
    actionErrorMessage,
    setActionErrorMessage,
  ] = useState("");

    const [
    surveySummary,
    setSurveySummary,
  ] = useState<
    CaregiverPatientSurveySummary | null
  >(null);

  const [
    isSurveyModalOpen,
    setIsSurveyModalOpen,
  ] = useState(false);

  const [
    isSurveyLoading,
    setIsSurveyLoading,
  ] = useState(false);

  const [
    surveyErrorMessage,
    setSurveyErrorMessage,
  ] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadPatient() {
      try {
        setIsLoading(true);
        setErrorMessage("");
        setScheduleMessage("");

        const patientResult = await getAssignedPatient(params.patientId);

        if (!isMounted) {
          return;
        }

        setPatient(patientResult);

        try {
          const scheduleResult = await getAssignmentSchedule(patientResult.assignment_id);

          if (isMounted) {
            setSchedule(scheduleResult);
          }
        } catch (error) {
          console.error(error);

          if (isMounted) {
            setSchedule(null);
            setScheduleMessage("승인된 AI 케어 스케줄을 불러오지 못했습니다.");
          }
        }
      } catch (error) {
        console.error(error);

        if (isMounted) {
          setPatient(null);
          setSchedule(null);
          setErrorMessage("담당 환자 정보를 불러오지 못했습니다.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadPatient();

    return () => {
      isMounted = false;
    };
  }, [params.patientId]);

  async function handleOpenSurveyModal() {
    if (!patient) {
      return;
    }

    setIsSurveyModalOpen(true);
    setSurveyErrorMessage("");

    if (surveySummary) {
      return;
    }

    try {
      setIsSurveyLoading(true);

      const result =
        await getAssignedPatientSurveySummary(
          patient.patient_id
        );

      setSurveySummary(result);
    } catch (error) {
      console.error(error);

      setSurveyErrorMessage(
        getCaregiverApiErrorMessage(
          error,
          "환자의 설문 정보를 불러오지 못했습니다."
        )
      );
    } finally {
      setIsSurveyLoading(false);
    }
  }

  async function handleStartCare() {
    if (
      !patient ||
      patient.assignment_status !==
        "ACCEPTED"
    ) {
      return;
    }

    const canStartToday =
      isKoreaTodayWithinPeriod(
        patient.assignment_start_date,
        patient.assignment_end_date
      );

    if (!canStartToday) {
      setActionMessage("");

      setActionErrorMessage(
        "배정 시작일부터 종료일 사이에만 돌봄을 시작할 수 있습니다."
      );

      return;
    }

    const confirmed =
      window.confirm(
        `${patient.patient_name} 환자의 ` +
        "돌봄을 시작하시겠습니까?\n\n" +
        "돌봄을 시작하면 상태가 " +
        "'돌봄 진행 중'으로 변경되고 " +
        "돌봄 기록을 작성할 수 있습니다."
      );

    if (!confirmed) {
      return;
    }

    try {
      setIsStartingCare(true);
      setActionMessage("");
      setActionErrorMessage("");

      await startAcceptedAssignment(
        patient.assignment_id
      );

      setPatient(
        (current) =>
          current
            ? {
                ...current,
                assignment_status:
                  "ACTIVE",
                care_status:
                  "ACTIVE",
              }
            : current
      );

      setSchedule(
        (current) =>
          current
            ? {
                ...current,
                assignment_status:
                  "ACTIVE",
              }
            : current
      );

      setActionMessage(
        `${patient.patient_name} 환자의 돌봄을 시작했습니다.`
      );
    } catch (error) {
      console.error(error);

      setActionMessage("");

      setActionErrorMessage(
        getCaregiverApiErrorMessage(
          error,
          "돌봄을 시작하지 못했습니다. 배정 기간과 현재 상태를 확인해 주세요."
        )
      );
    } finally {
      setIsStartingCare(false);
    }
  }

  if (isLoading) {
    return (
      <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-10 text-center text-sm text-slate-400 shadow-sm">
        환자 정보를 불러오는 중입니다.
      </section>
    );
  }

  if (!patient) {
    return (
      <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-10 text-center shadow-sm">
        <h1 className="text-xl font-bold text-slate-800">환자 정보를 찾을 수 없습니다.</h1>
        <p className="mt-2 text-sm text-slate-500">
          {errorMessage || "배정된 환자 목록에서 다시 선택해 주세요."}
        </p>
        <Link
          href="/caregiver/patients"
          className="mt-6 inline-flex rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
        >
          환자관리로 이동
        </Link>
      </section>
    );
  }

  const statusText = statusLabel[patient.assignment_status] ?? patient.assignment_status;
  const canStartCare =isKoreaTodayWithinPeriod(patient.assignment_start_date, patient.assignment_end_date);
  const diagnosisText = patient.diagnosis?.trim() || "진단 정보 없음";
  const mobilityText = patient.mobility_status?.trim() || "이동 정보 없음";
  const patientAddress = patient.address?.trim() ?? "";
  const tagItems = [
    diagnosisText,
    patient.cognitive_status?.trim(),
    patient.mobility_status?.trim(),
  ].filter(Boolean) as string[];

  return (
    <>
      <Link
        href="/caregiver/patients"
        className="mb-4 inline-flex text-sm font-semibold text-slate-500 transition hover:text-[#b85c3d]"
      >
        ← 환자 목록으로
      </Link>

      {actionMessage && (
        <section className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-semibold text-emerald-700">
          {actionMessage}
        </section>
      )}

      {actionErrorMessage && (
        <section className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
          {actionErrorMessage}
        </section>
      )}

      {scheduleMessage && (
        <section className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-700">
          {scheduleMessage}
        </section>
      )}

      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-blue-50 text-2xl font-bold text-blue-500">
              {patient.patient_name[0]}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-slate-900">{patient.patient_name}</h1>
                <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600">
                  {statusText}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-500">
                {getAgeText(patient.birth_date)} · {getGenderText(patient.gender)} · {mobilityText} · {diagnosisText}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {tagItems.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {patient.assignment_status ===
            "ACCEPTED" ? (
            <button
              type="button"
              onClick={() => {
                void handleStartCare();
              }}
              disabled={
                isStartingCare ||
                !canStartCare
              }
              title={
                canStartCare
                  ? "돌봄을 시작합니다."
                  : "배정 시작일부터 종료일 사이에만 돌봄을 시작할 수 있습니다."
              }
              className="inline-flex w-full justify-center rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 sm:w-auto"
            >
              {isStartingCare
                ? "처리 중..."
                : "▶ 돌봄 시작"}
            </button>
          ) : (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  void handleOpenSurveyModal();
                }}
                className="inline-flex w-full justify-center rounded-xl border border-[#b85c3d] bg-white px-5 py-3 text-sm font-semibold text-[#b85c3d] transition hover:bg-[#fff5ef] sm:w-auto"
              >
                ▤ 설문 정보
              </button>

              <Link
                href={
                  (
                    "/caregiver/" +
                    "care-records" +
                    `?assignmentId=${encodeURIComponent(
                      patient.assignment_id
                    )}` +
                    `&patientId=${encodeURIComponent(
                      patient.patient_id
                    )}` +
                    `&careDate=${encodeURIComponent(
                      getKoreaDateKey()
                    )}`
                  )
                }
                className="inline-flex w-full justify-center rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] sm:w-auto"
              >
                ✎ 돌봄 기록 작성
              </Link>
            </div>
          )}
        </div>
      </header>

      <section className="mb-5 grid gap-4 xl:grid-cols-[1fr_0.7fr]">
        <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="text-blue-500">⌖</span>
            <div>
              <h2 className="font-bold text-slate-900">거주지 주소</h2>
              <p className="mt-2 text-sm text-slate-600">
                {patientAddress || "주소 정보 없음"}
              </p>
              <MapButtons address={patientAddress} />
            </div>
          </div>
        </article>

        <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <h2 className="font-bold text-slate-900">비상 연락처</h2>
          <div className="mt-4 space-y-2 text-sm">
            <ContactLine label="보호자" name={patient.guardian_name} phone={patient.guardian_phone} />
            <ContactLine label="환자" name={patient.patient_name} phone={patient.patient_phone} />
          </div>
        </article>
      </section>

      <section className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-bold text-slate-900">케어 이어받기 — 빠른 파악</h2>
            <div className="mt-4 space-y-2 text-sm text-slate-600">
              <p>· 배정 기간: {formatPeriod(patient.assignment_start_date, patient.assignment_end_date)}</p>
              <p>· 배정 메모: {patient.assignment_memo?.trim() || "등록된 배정 메모가 없습니다."}</p>
              <p>· 환자 메모: {patient.patient_memo?.trim() || "등록된 환자 메모가 없습니다."}</p>
            </div>
          </div>
          <span className="text-xs text-slate-400">DB 환자 정보 기준</span>
        </div>
      </section>

      <nav className="mb-4 flex gap-5 overflow-x-auto border-b border-[#ddcdbd] text-sm font-semibold text-slate-600">
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            href={`/caregiver/patients/${patient.patient_id}?tab=${tab.id}`}
            className={`shrink-0 border-b-2 px-1 pb-3 transition ${
              activeTab === tab.id
                ? "border-[#1f3b2d] text-[#1f3b2d]"
                : "border-transparent hover:text-[#b85c3d]"
            }`}
          >
            {tab.icon} {tab.label}
          </Link>
        ))}
      </nav>

      {activeTab === "timeline" && <TimelineTab />}
      {activeTab === "info" && <PatientInfoTab patient={patient} />}
      {activeTab === "today-care" && <TodayCareTab schedule={schedule} />}
      {activeTab === "care-records" && <CareRecordsTab />}
      {activeTab === "shared-memo" && <SharedMemoTab />}
      {activeTab === "senior-care" && <SeniorCareTab />}
      {activeTab === "ai-guide" && <AiGuideTab schedule={schedule} />}

      {isSurveyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <section className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-2xl">
            <header className="flex items-start justify-between border-b border-[#ead7c8] px-6 py-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {patient.patient_name} 환자 설문 정보
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  보호자가 등록한 설문 내용을 돌봄에 필요한 항목별로 정리했습니다.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsSurveyModalOpen(
                    false
                  );
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-lg text-slate-500 hover:bg-slate-50"
              >
                ×
              </button>
            </header>

            <div className="overflow-y-auto p-6">
              {isSurveyLoading ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  설문 정보를 불러오는 중입니다.
                </p>
              ) : surveyErrorMessage ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
                  {surveyErrorMessage}
                </div>
              ) : !surveySummary ||
                surveySummary.sections.length ===
                  0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  표시할 설문 정보가 없습니다.
                </p>
              ) : (
                <div className="space-y-5">
                  {surveySummary.sections.map(
                    (section) => (
                      <details
                        key={section.title}
                        className="group overflow-hidden rounded-2xl border border-[#ead7c8] bg-white"
                      >
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 border-b border-[#ead7c8] bg-[#fffaf6] px-5 py-4 text-sm font-bold text-slate-800 transition hover:bg-[#fff4e9] [&::-webkit-details-marker]:hidden">
                          <span>
                            {section.title}
                          </span>

                          <span
                            aria-hidden="true"
                            className="text-lg text-[#b85c3d] transition-transform duration-200 group-open:rotate-180"
                          >
                            ⌄
                          </span>
                        </summary>

                        <dl className="divide-y divide-slate-100">
                          {section.items.map(
                            (item) => (
                              <div
                                key={item.key}
                                className="grid gap-2 px-5 py-4 sm:grid-cols-[170px_1fr]"
                              >
                                <dt className="text-sm font-semibold text-slate-500">
                                  {item.label}
                                </dt>

                                <dd className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-800">
                                  {item.value}
                                </dd>
                              </div>
                            )
                          )}
                        </dl>
                      </details>
                    )
                  )}
                </div>
              )}
            </div>

            <footer className="border-t border-[#ead7c8] px-6 py-4 text-right">
              <button
                type="button"
                onClick={() => {
                  setIsSurveyModalOpen(
                    false
                  );
                }}
                className="rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-900"
              >
                닫기
              </button>
            </footer>
          </section>
        </div>
      )}

    </>
  );
}

function MapButtons({ address }: { address: string }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {mapProviders.map((provider) => {
        if (!address) {
          return (
            <button
              key={provider.label}
              type="button"
              disabled
              className="cursor-not-allowed rounded-lg border border-[#ead7c8] bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-300"
            >
              {provider.label}
            </button>
          );
        }

        return (
          <a
            key={provider.label}
            href={provider.getUrl(address)}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-[#ead7c8] bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
          >
            {provider.label}
          </a>
        );
      })}
    </div>
  );
}

function ContactLine({
  label,
  name,
  phone,
}: {
  label: string;
  name: string | null;
  phone: string | null;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-slate-600">
        {name?.trim() || "-"} <span className="text-slate-400">({label})</span>
      </span>
      <span className="font-semibold text-slate-800">⌁ {phone?.trim() || "-"}</span>
    </div>
  );
}

function TimelineTab() {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <SectionHeader title="케어 히스토리 타임라인" />
      <div className="p-5">
        <EmptyState text="케어 타임라인 API 연동 후 기록이 표시됩니다." />
      </div>
    </section>
  );
}

function PatientInfoTab({ patient }: { patient: AssignedPatientResponse }) {
  const buildingInfo = getProfileFallback(patient.profile, ["buildingInfo", "building_info"], "-");
  const relationText = patient.relation?.trim() || "-";
  const specialNotes = getProfileList(patient.profile, ["specialNotes", "special_notes", "notes"]);

  return (
    <section className="grid gap-5 xl:grid-cols-[1fr_1fr]">
      <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <SectionHeader title="기본 정보" />
        <div className="space-y-3 p-5 text-sm text-slate-600">
          <InfoRow label="성별/나이" value={`${getGenderText(patient.gender)} · ${getAgeText(patient.birth_date)}`} />
          <InfoRow label="인지 상태" value={patient.cognitive_status?.trim() || "-"} />
          <InfoRow label="이동 형태" value={patient.mobility_status?.trim() || "-"} />
          <InfoRow label="진단" value={patient.diagnosis?.trim() || "-"} />
          <InfoRow label="거주 환경" value={buildingInfo} />
        </div>
      </article>

      <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <SectionHeader title="배정 정보" />
        <div className="space-y-3 p-5 text-sm text-slate-600">
          <InfoRow label="배정 상태" value={statusLabel[patient.assignment_status] ?? patient.assignment_status} />
          <InfoRow label="배정 기간" value={formatPeriod(patient.assignment_start_date, patient.assignment_end_date)} />
          <InfoRow label="시급" value={patient.hourly_rate ? `₩${Number(patient.hourly_rate).toLocaleString()}` : "-"} />
          <InfoRow label="배정 메모" value={patient.assignment_memo?.trim() || "-"} />
        </div>
      </article>

      <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <SectionHeader title="보호자 정보" />
        <div className="space-y-3 p-5 text-sm text-slate-600">
          <InfoRow label="이름" value={patient.guardian_name?.trim() || "-"} />
          <InfoRow label="연락처" value={patient.guardian_phone?.trim() || "-"} />
          <InfoRow label="관계" value={relationText} />
        </div>
      </article>

      <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <SectionHeader title="주의사항 / 특이사항" count={specialNotes.length} />
        <div className="space-y-3 p-5 text-sm text-slate-600">
          {specialNotes.length === 0 ? (
            <EmptyState text="등록된 특이사항이 없습니다." />
          ) : (
            specialNotes.map((note) => (
              <p key={note} className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-3">
                {note}
              </p>
            ))
          )}
        </div>
      </article>
    </section>
  );
}

function TodayCareTab({ schedule }: { schedule: AssignmentSchedule | null }) {
  const todayTasks = getTodayScheduleTasks(schedule);
  const weeklySchedule = schedule?.result.weeklySchedule ?? [];

  return (
    <section className="grid gap-5 xl:grid-cols-[0.5fr_1fr]">
      <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <SectionHeader title="AI 스케줄 정보" count={weeklySchedule.length} />
        <div className="p-5">
          {!schedule ? (
            <EmptyState text="승인된 AI 스케줄이 없습니다." />
          ) : (
            <div className="space-y-3 text-sm text-slate-600">
              <InfoRow label="스케줄 상태" value={statusLabel[schedule.assignment_status] ?? schedule.assignment_status} />
              <InfoRow label="적용 기간" value={formatPeriod(schedule.start_date, schedule.end_date)} />
              <InfoRow label="승인 시각" value={formatDateTime(schedule.approved_at)} />
            </div>
          )}
        </div>
      </article>

      <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
        <h2 className="font-bold text-slate-900">오늘 케어 항목</h2>
        <div className="mt-4 space-y-3">
          {todayTasks.length === 0 ? (
            <EmptyState text="오늘 표시할 케어 항목이 없습니다." />
          ) : (
            todayTasks.map((task, index) => (
              <TaskCard key={`${task.time}-${task.title}-${index}`} task={task} index={index} />
            ))
          )}
        </div>
      </article>
    </section>
  );
}

function TaskCard({ task, index }: { task: ScheduleTask; index: number }) {
  return (
    <article className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-3 text-sm text-slate-600">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#b85c3d]">{task.time ?? "시간 미정"}</p>
          <h3 className="mt-1 font-bold text-slate-900">
            {index + 1}. {task.title ?? "케어 항목"}
          </h3>
          {task.detail && <p className="mt-2 leading-6 text-slate-600">{task.detail}</p>}
          {task.reason && <p className="mt-2 text-xs text-slate-400">근거: {task.reason}</p>}
        </div>
        {task.category && (
          <span className="w-fit rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600">
            {task.category}
          </span>
        )}
      </div>
    </article>
  );
}

function CareRecordsTab() {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <SectionHeader title="케어 히스토리" />
      <div className="p-5">
        <EmptyState text="케어 기록 API 연동 후 최근 기록이 표시됩니다." />
      </div>
    </section>
  );
}

function SharedMemoTab() {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <SectionHeader title="공유 메모" />
      <div className="border-b border-[#f0e2d6] p-5">
        <textarea
          disabled
          rows={5}
          placeholder="공유 메모 작성 API 연동 후 사용할 수 있습니다."
          className="w-full cursor-not-allowed rounded-xl border border-[#ddcdbd] bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-400 outline-none"
        />
      </div>
      <div className="p-5">
        <EmptyState text="공유 메모 API 연동 후 메모가 표시됩니다." />
      </div>
    </section>
  );
}

function SeniorCareTab() {
  return (
    <section className="space-y-5">
      <article className="rounded-2xl bg-slate-700 px-5 py-4 text-white shadow-sm">
        <p className="font-bold">참고용 데이터입니다</p>
        <p className="mt-2 text-sm text-slate-200">
          시니어케어 검사 결과는 의료 진단이 아닙니다. 검사 결과 API 연동 후 실제 데이터가 표시됩니다.
        </p>
      </article>
      <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
        <EmptyState text="시니어케어 검사 결과 API 연동 후 표시됩니다." />
      </article>
    </section>
  );
}

function AiGuideTab({ schedule }: { schedule: AssignmentSchedule | null }) {
  const vipPlan = schedule?.result.vipPlan;

  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
        <h2 className="font-bold text-slate-900">AI 인수인계 가이드</h2>
        <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700">
          승인 스케줄 기준
        </span>
      </div>
      <div className="p-5">
        {!vipPlan ? (
          <EmptyState text="승인된 AI 인수인계 가이드가 없습니다." />
        ) : (
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#fffaf6] p-4 text-sm leading-6 text-slate-600">
              <h3 className="font-bold text-slate-900">{vipPlan.title ?? "VIP 돌봄 계획서"}</h3>
              {vipPlan.subtitle && <p className="mt-2 text-slate-500">{vipPlan.subtitle}</p>}
            </div>
            <GuideList title="임상적 근거 및 목적" items={vipPlan.clinicalPurpose} />
            <GuideList title="행동 중재" items={vipPlan.behavioralInterventions} />
            <GuideList title="환경 안전 가이드" items={vipPlan.environmentalSafetyGuides} />
          </div>
        )}
      </div>
    </section>
  );
}

function GuideList({ title, items }: { title: string; items?: string[] }) {
  const values = items?.filter(Boolean) ?? [];

  return (
    <div>
      <h3 className="font-bold text-slate-900">{title}</h3>
      <div className="mt-3 space-y-3">
        {values.length === 0 ? (
          <EmptyState text="표시할 항목이 없습니다." />
        ) : (
          values.map((item, index) => (
            <p key={item} className="rounded-2xl border border-[#ead7c8] px-4 py-3 text-sm text-slate-600">
              {index + 1}. {item}
            </p>
          ))
        )}
      </div>
    </div>
  );
}

function SectionHeader({ title, count }: { title: string; count?: number }) {
  return (
    <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
      <h2 className="font-bold text-slate-900">{title}</h2>
      {typeof count === "number" && (
        <span className="rounded-md border border-[#ead7c8] px-2 py-0.5 text-xs font-bold text-slate-500">
          {count}
        </span>
      )}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-slate-400">{label}</span>
      <span className="text-right font-semibold text-slate-800">{value}</span>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#ead7c8] bg-white py-12 text-center text-sm text-slate-400">
      {text}
    </div>
  );
}

function getProfileFallback(
  profile: Record<string, unknown>,
  keys: string[],
  fallback: string
) {
  for (const key of keys) {
    const value = getProfileText(profile, key, "");

    if (value) {
      return value;
    }
  }

  return fallback;
}

function getProfileList(profile: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = profile[key];

    if (Array.isArray(value)) {
      return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
    }
  }

  return [] as string[];
}

function formatPeriod(startDate: string, endDate: string) {
  return `${formatDate(startDate)} - ${formatDate(endDate)}`;
}

function formatDate(value: string | null | undefined) {
  if (!value) {
    return "-";
  }

  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function formatDateTime(value: string | null | undefined) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
