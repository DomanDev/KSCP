"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { AppIcon, type AppIconName } from "@/components/icons/AppIcon";
import {
  getAgeText,
  getAssignedPatient,
  getAssignedPatientSurveySummary,
  getAssignmentSchedule,
  getCaregiverApiErrorMessage,
  getCareRecordsForPatient,
  getGenderText,
  getKoreaDateKey,
  getProfileText,
  getTodayScheduleTasks,
  isKoreaTodayWithinPeriod,
  startAcceptedAssignment,
  canRequestCareCompletion,
  requestAssignmentCompletion,
  type CaregiverPatientSurveySummary,
  type CareRecordResponse,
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

const tabs: { id: PatientTab; label: string; icon: AppIconName }[] = [
  { id: "timeline", label: "케어 타임라인", icon: "schedule" },
  { id: "info", label: "환자 정보", icon: "patients" },
  { id: "today-care", label: "오늘 케어", icon: "checklist" },
  { id: "care-records", label: "케어 기록", icon: "records" },
  { id: "shared-memo", label: "공유 메모", icon: "messages" },
  { id: "senior-care", label: "시니어케어", icon: "carePlan" },
  { id: "ai-guide", label: "AI 인수인계 가이드", icon: "aiSchedule" },
];

const statusLabel: Record<string, string> = {
  ACCEPTED: "수락됨",
  ACTIVE: "진행중",
};

const careRecordCategoryLabel:
  Record<string, string> = {
    "physical-care": "신체 돌봄",
    "mobility-support": "이동 지원",
    "meal-nutrition": "식사 · 영양",
    "daily-living": "생활 가사",
    "exercise-assist": "운동 보조",
    "emotional-care": "정서 돌봄",
    "cognitive-activity": "인지 활동",
    "safety-management": "안전 관리",
    "medication-reminder": "복약 알림",
    "sleep-care": "수면 돌봄",
  };

const TIMELINE_PAGE_SIZE = 5;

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
    isRequestingCompletion,
    setIsRequestingCompletion,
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

  const [
    careRecords,
    setCareRecords,
  ] = useState<CareRecordResponse[]>(
    []
  );

  const [
    isCareRecordsLoading,
    setIsCareRecordsLoading,
  ] = useState(true);

  const [
    careRecordsErrorMessage,
    setCareRecordsErrorMessage,
  ] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadPatient() {
      try {
        setIsLoading(true);
        setIsCareRecordsLoading(true);

        setErrorMessage("");
        setScheduleMessage("");
        setCareRecordsErrorMessage("");

        setCareRecords([]);

        const patientResult =
          await getAssignedPatient(
            params.patientId
          );

        if (!isMounted) {
          return;
        }

        setPatient(patientResult);

        const [
          scheduleResult,
          careRecordsResult,
        ] = await Promise.allSettled([
          getAssignmentSchedule(
            patientResult.assignment_id
          ),

          getCareRecordsForPatient(
            patientResult.patient_id
          ),
        ]);

        if (!isMounted) {
          return;
        }

        if (
          scheduleResult.status ===
          "fulfilled"
        ) {
          setSchedule(
            scheduleResult.value
          );
        } else {
          console.error(
            scheduleResult.reason
          );

          setSchedule(null);

          setScheduleMessage(
            "승인된 AI 케어 스케줄을 불러오지 못했습니다."
          );
        }

        if (
          careRecordsResult.status ===
          "fulfilled"
        ) {
          const sortedRecords = [
            ...careRecordsResult.value,
          ].sort(
            (first, second) => {
              const dateDifference =
                second.care_date.localeCompare(
                  first.care_date
                );

              if (
                dateDifference !== 0
              ) {
                return dateDifference;
              }

              return (
                second.updated_at.localeCompare(
                  first.updated_at
                )
              );
            }
          );

          setCareRecords(
            sortedRecords
          );
        } else {
          console.error(
            careRecordsResult.reason
          );

          setCareRecords([]);

          setCareRecordsErrorMessage(
            "케어 기록을 불러오지 못했습니다."
          );
        }
      } catch (error) {
        console.error(error);

        if (isMounted) {
          setPatient(null);
          setSchedule(null);
          setCareRecords([]);

          setErrorMessage(
            "담당 환자 정보를 불러오지 못했습니다."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
          setIsCareRecordsLoading(false);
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

  async function handleRequestCompletion() {
    if (!patient) {
      return;
    }

    if (
      !canRequestCareCompletion(
        patient.assignment_status,
        patient.assignment_end_date,
        patient
          .caregiver_completion_requested_at
      )
    ) {
      return;
    }

    const confirmed =
      window.confirm(
        `${patient.patient_name} 환자의 돌봄 완료를 요청하시겠습니까?\n\n` +
          "완료 요청 후에는 돌봄 기록을 수정할 수 없으며, " +
          "보호자가 별점과 후기를 작성하고 확인하면 최종 완료됩니다."
      );

    if (!confirmed) {
      return;
    }

    try {
      setIsRequestingCompletion(
        true
      );
      setActionMessage("");
      setActionErrorMessage("");

      const updatedAssignment =
        await requestAssignmentCompletion(
          patient.assignment_id
        );

      setPatient((current) =>
        current
          ? {
              ...current,
              caregiver_completion_requested_at:
                updatedAssignment
                  .caregiver_completion_requested_at,
            }
          : current
      );

      setActionMessage(
        `${patient.patient_name} 환자의 돌봄 완료 확인을 보호자에게 요청했습니다.`
      );
    } catch (error) {
      console.error(error);

      setActionMessage("");

      setActionErrorMessage(
        getCaregiverApiErrorMessage(
          error,
          "돌봄 완료 요청을 처리하지 못했습니다."
        )
      );
    } finally {
      setIsRequestingCompletion(
        false
      );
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

  const isCompletionPending =
    patient.assignment_status ===
      "ACTIVE" &&
    patient
      .caregiver_completion_requested_at !==
      null;

  const canCompleteCare =
    canRequestCareCompletion(
      patient.assignment_status,
      patient.assignment_end_date,
      patient
        .caregiver_completion_requested_at
    );

  const statusText =
    isCompletionPending
      ? "완료 확인 대기"
      : statusLabel[
          patient.assignment_status
        ] ??
        patient.assignment_status;

  const canStartCare =
    isKoreaTodayWithinPeriod(
      patient.assignment_start_date,
      patient.assignment_end_date
    );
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
        className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-slate-500 transition hover:text-[#b85c3d]"
      >
        <AppIcon
          name="chevronLeft"
          size={15}
          strokeWidth={2}
        />
        <span>환자 목록으로</span>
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
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 sm:w-auto"
            >
              {isStartingCare ? (
                "처리 중..."
              ) : (
                <>
                  <AppIcon
                    name="chevronRight"
                    size={15}
                    strokeWidth={2}
                  />
                  <span>돌봄 시작</span>
                </>
              )}
            </button>
          ) : (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  void handleOpenSurveyModal();
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#b85c3d] bg-white px-5 py-3 text-sm font-semibold text-[#b85c3d] transition hover:bg-[#fff5ef] sm:w-auto"
              >
                <AppIcon
                  name="records"
                  size={15}
                  strokeWidth={2}
                />
                <span>설문 정보</span>
              </button>

              {!isCompletionPending && (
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
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] sm:w-auto"
                >
                  <AppIcon
                    name="records"
                    size={15}
                    strokeWidth={2}
                  />
                  <span>기록 작성</span>
                </Link>
              )}

              {canCompleteCare && (
                <button
                  type="button"
                  disabled={
                    isRequestingCompletion
                  }
                  onClick={() => {
                    void handleRequestCompletion();
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 sm:w-auto"
                >
                  {isRequestingCompletion ? (
                    "처리 중..."
                  ) : (
                    <>
                      <AppIcon
                        name="checklist"
                        size={15}
                        strokeWidth={2}
                      />
                      <span>돌봄 완료</span>
                    </>
                  )}
                </button>
              )}

              {isCompletionPending && (
                <button
                  type="button"
                  disabled
                  className="inline-flex w-full cursor-not-allowed justify-center rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm font-semibold text-amber-700 sm:w-auto"
                >
                  보호자 확인 대기
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      <section className="mb-5 grid gap-4 xl:grid-cols-[1fr_0.7fr]">
        <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 text-blue-500">
              <AppIcon
                name="home"
                size={17}
                strokeWidth={2}
              />
            </span>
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
            <span className="flex items-center gap-1.5">
              <AppIcon
                name={tab.icon}
                size={15}
                strokeWidth={2}
              />
              <span>{tab.label}</span>
            </span>
          </Link>
        ))}
      </nav>

      {activeTab === "timeline" && (
        <TimelineTab
          patientId={
            patient.patient_id
          }
          records={careRecords}
          isLoading={
            isCareRecordsLoading
          }
          errorMessage={
            careRecordsErrorMessage
          }
        />
      )}

      {activeTab === "info" && (
        <PatientInfoTab
          patient={patient}
        />
      )}

      {activeTab === "today-care" && (
        <TodayCareTab
          schedule={schedule}
        />
      )}

      {activeTab === "care-records" && (
        <CareRecordsTab
          patientId={
            patient.patient_id
          }
          records={careRecords}
          isLoading={
            isCareRecordsLoading
          }
          errorMessage={
            careRecordsErrorMessage
          }
        />
      )}

      {activeTab === "shared-memo" && (
        <SharedMemoTab />
      )}

      {activeTab === "senior-care" && (
        <SeniorCareTab />
      )}

      {activeTab === "ai-guide" && (
        <AiGuideTab
          schedule={schedule}
        />
      )}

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

                          <AppIcon
                            name="chevronRight"
                            size={16}
                            strokeWidth={2}
                            className="rotate-90 text-[#b85c3d] transition-transform duration-200 group-open:rotate-[270deg]"
                          />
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
      <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
        <AppIcon
          name="messages"
          size={14}
          strokeWidth={2}
        />
        <span>{phone?.trim() || "-"}</span>
      </span>
    </div>
  );
}

function TimelineTab({
  patientId,
  records,
  isLoading,
  errorMessage,
}: {
  patientId: string;
  records: CareRecordResponse[];
  isLoading: boolean;
  errorMessage: string;
}) {
  const [
    visibleCount,
    setVisibleCount,
  ] = useState(
    TIMELINE_PAGE_SIZE
  );

  useEffect(() => {
    setVisibleCount(
      TIMELINE_PAGE_SIZE
    );
  }, [
    patientId,
    records.length,
  ]);

  const visibleRecords =
    records.slice(
      0,
      visibleCount
    );

  const hasMoreRecords =
    visibleCount <
    records.length;

  const canCollapse =
    visibleCount >
    TIMELINE_PAGE_SIZE;

  function showMoreRecords() {
    setVisibleCount(
      (current) =>
        Math.min(
          current +
            TIMELINE_PAGE_SIZE,
          records.length
        )
    );
  }

  function collapseRecords() {
    setVisibleCount(
      TIMELINE_PAGE_SIZE
    );

    window.requestAnimationFrame(
      () => {
        document
          .getElementById(
            "care-timeline-top"
          )
          ?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
      }
    );
  }

  return (
    <section
      id="care-timeline-top"
      className="scroll-mt-24 rounded-3xl border border-[#ead7c8] bg-white shadow-sm"
    >
      <SectionHeader
        title="케어 히스토리 타임라인"
        count={records.length}
      />

      <div className="p-5">
        {isLoading ? (
          <EmptyState text="케어 타임라인을 불러오는 중입니다." />
        ) : errorMessage ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
            {errorMessage}
          </div>
        ) : records.length ===
          0 ? (
          <EmptyState text="아직 작성된 케어 기록이 없습니다." />
        ) : (
          <>
            <div className="mb-4 flex flex-col gap-2 rounded-2xl bg-[#fffaf6] px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
              <p className="text-slate-500">
                전체{" "}
                <strong className="text-slate-800">
                  {records.length}건
                </strong>
                중 최근{" "}
                <strong className="text-[#b85c3d]">
                  {
                    visibleRecords.length
                  }
                  건
                </strong>
                을 표시합니다.
              </p>

              <Link
                href={
                  `/caregiver/patients/${patientId}` +
                  "?tab=care-records"
                }
                className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-[#b85c3d] hover:underline"
              >
                <span>전체 케어 기록 보기</span>
                <AppIcon
                  name="chevronRight"
                  size={15}
                  strokeWidth={2}
                />
              </Link>
            </div>

            <div className="relative space-y-4 before:absolute before:bottom-5 before:left-[19px] before:top-5 before:w-px before:bg-[#ead7c8]">
              {visibleRecords.map(
                (record) => {
                  const scheduleCount =
                    getScheduleChecklistCounts(
                      record
                    );

                  const checkedItems =
                    getCheckedCareItems(
                      record
                    );

                  return (
                    <article
                      key={record.id}
                      className="relative flex gap-4"
                    >
                      <div className="relative z-10 mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-4 border-white bg-[#b85c3d] text-sm font-bold text-white shadow-sm">
                        <AppIcon
                          name="checklist"
                          size={17}
                          strokeWidth={2}
                        />
                      </div>

                      <div className="min-w-0 flex-1 rounded-2xl border border-[#ead7c8] bg-white p-4 transition hover:border-[#d9bda8] hover:bg-[#fffaf6]">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <p className="text-xs font-semibold text-[#b85c3d]">
                              {formatCareDate(
                                record.care_date
                              )}
                            </p>

                            <h3 className="mt-1 font-bold text-slate-900">
                              일일 돌봄 기록
                            </h3>
                          </div>

                          <span className="text-xs text-slate-400">
                            수정{" "}
                            {formatDateTime(
                              record.updated_at
                            )}
                          </span>
                        </div>

                        <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">
                          {getCareRecordSummary(
                            record
                          )}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
                            스케줄{" "}
                            {
                              scheduleCount.completed
                            }
                            /
                            {
                              scheduleCount.total
                            }
                          </span>

                          <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
                            돌봄 체크{" "}
                            {
                              checkedItems.length
                            }
                            개
                          </span>

                          {record
                            .observation
                            .bodyTemperature && (
                            <span className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-700">
                              체온{" "}
                              {
                                record
                                  .observation
                                  .bodyTemperature
                              }
                              ℃
                            </span>
                          )}
                        </div>

                        <Link
                          href={
                            `/caregiver/patients/${patientId}` +
                            "?tab=care-records" +
                            `#care-record-${record.id}`
                          }
                          className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#b85c3d] hover:underline"
                        >
                          <span>기록 상세 보기</span>
                          <AppIcon
                            name="chevronRight"
                            size={15}
                            strokeWidth={2}
                          />
                        </Link>
                      </div>
                    </article>
                  );
                }
              )}
            </div>

            {(hasMoreRecords ||
              canCollapse) && (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 border-t border-[#f0e2d6] pt-5">
                {hasMoreRecords && (
                  <button
                    type="button"
                    onClick={
                      showMoreRecords
                    }
                    className="inline-flex items-center justify-center rounded-xl border border-[#ddcdbd] bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:bg-[#fff8f3] hover:text-[#b85c3d]"
                  >
                    이전 기록{" "}
                    {Math.min(
                      TIMELINE_PAGE_SIZE,
                      records.length -
                        visibleCount
                    )}
                    건 더보기
                  </button>
                )}

                {canCollapse && (
                  <button
                    type="button"
                    onClick={
                      collapseRecords
                    }
                    className="inline-flex items-center justify-center rounded-xl bg-[#b85c3d] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
                  >
                    최근 기록만 보기
                  </button>
                )}
              </div>
            )}
          </>
        )}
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

      <details className="group/today-care overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 bg-[#fffaf6] px-5 py-4 transition hover:bg-[#fff4e9] [&::-webkit-details-marker]:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <h2 className="font-bold text-slate-900">
              오늘 케어 항목
            </h2>

            <span className="inline-flex min-w-7 items-center justify-center rounded-md border border-[#ead7c8] bg-white px-2 py-0.5 text-xs font-bold text-slate-600">
              {todayTasks.length}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="text-xs font-semibold text-[#b85c3d]">
              <span className="group-open/today-care:hidden">
                펼치기
              </span>

              <span className="hidden group-open/today-care:inline">
                접기
              </span>
            </span>

            <AppIcon
              name="chevronRight"
              size={16}
              strokeWidth={2}
              className="rotate-90 text-[#b85c3d] transition-transform duration-200 group-open/today-care:rotate-[270deg]"
            />
          </div>
        </summary>

        <div className="border-t border-[#ead7c8] p-5">
          {todayTasks.length === 0 ? (
            <EmptyState text="오늘 표시할 케어 항목이 없습니다." />
          ) : (
            <div className="space-y-3">
              {todayTasks.map(
                (task, index) => (
                  <TaskCard
                    key={`${task.time}-${task.title}-${index}`}
                    task={task}
                    index={index}
                  />
                )
              )}
            </div>
          )}
        </div>
      </details>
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

function CareRecordsTab({
  patientId,
  records,
  isLoading,
  errorMessage,
}: {
  patientId: string;
  records: CareRecordResponse[];
  isLoading: boolean;
  errorMessage: string;
}) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <SectionHeader
        title="케어 히스토리"
        count={records.length}
      />

      <div className="p-5">
        {isLoading ? (
          <EmptyState text="케어 기록을 불러오는 중입니다." />
        ) : errorMessage ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
            {errorMessage}
          </div>
        ) : records.length === 0 ? (
          <EmptyState text="아직 작성된 케어 기록이 없습니다." />
        ) : (
          <div className="space-y-5">
            {records.map(
              (record) => (
                <CareRecordCard
                  key={record.id}
                  patientId={
                    patientId
                  }
                  record={record}
                  defaultOpen={false}
                />
              )
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function CareRecordCard({
  patientId,
  record,
  defaultOpen,
}: {
  patientId: string;
  record: CareRecordResponse;
  defaultOpen: boolean;
}) {
  const checkedItems =
    getCheckedCareItems(
      record
    );

  const scheduleCount =
    getScheduleChecklistCounts(
      record
    );

  const mealEntries =
    Object.entries(
      record.meals ?? {}
    );

  return (
    <details
      id={`care-record-${record.id}`}
      open={defaultOpen}
      className="group scroll-mt-24 overflow-hidden rounded-2xl border border-[#ead7c8] bg-white"
    >
      <summary className="flex cursor-pointer list-none flex-col gap-4 bg-[#fffaf6] px-5 py-4 transition hover:bg-[#fff4e9] sm:flex-row sm:items-center sm:justify-between [&::-webkit-details-marker]:hidden">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold text-[#b85c3d]">
              {formatCareDate(
                record.care_date
              )}
            </p>

            <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
              스케줄{" "}
              {scheduleCount.completed}/
              {scheduleCount.total}
            </span>

            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
              돌봄 체크{" "}
              {checkedItems.length}개
            </span>
          </div>

          <h3 className="mt-2 font-bold text-slate-900">
            일일 돌봄 기록
          </h3>

          <p className="mt-2 line-clamp-1 text-sm text-slate-500">
            {getCareRecordSummary(
              record
            )}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="hidden text-xs text-slate-400 sm:inline">
            수정{" "}
            {formatDateTime(
              record.updated_at
            )}
          </span>

          <span className="text-sm font-semibold text-[#b85c3d]">
            <span className="group-open:hidden">
              펼쳐보기
            </span>

            <span className="hidden group-open:inline">
              접기
            </span>
          </span>

          <AppIcon
            name="chevronRight"
            size={16}
            strokeWidth={2}
            className="rotate-90 text-[#b85c3d] transition-transform duration-200 group-open:rotate-[270deg]"
          />
        </div>
      </summary>

      <div className="border-t border-[#ead7c8] p-5">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-400 sm:hidden">
            마지막 수정{" "}
            {formatDateTime(
              record.updated_at
            )}
          </p>

          <Link
            href={
              "/caregiver/care-records" +
              `?assignmentId=${encodeURIComponent(
                record.assignment_id
              )}` +
              `&patientId=${encodeURIComponent(
                patientId
              )}` +
              `&careDate=${encodeURIComponent(
                record.care_date
              )}`
            }
            className="inline-flex w-fit justify-center rounded-xl border border-[#ddcdbd] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
          >
            기록 수정
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <RecordMetric
            label="스케줄 체크"
            value={
              `${scheduleCount.completed}/` +
              `${scheduleCount.total}`
            }
          />

          <RecordMetric
            label="돌봄 체크"
            value={`${checkedItems.length}개`}
          />

          <RecordMetric
            label="활력"
            value={
              record.observation
                .energy || "-"
            }
          />

          <RecordMetric
            label="체온"
            value={
              record.observation
                .bodyTemperature
                ? (
                    record.observation
                      .bodyTemperature +
                    "℃"
                  )
                : "-"
            }
          />
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-2">
          <CollapsibleRecordSection
            title="전반적 관찰"
          >
            <div className="grid grid-cols-2 gap-3 text-sm">
              <InfoRow
                label="활력"
                value={
                  record.observation
                    .energy || "-"
                }
              />

              <InfoRow
                label="식욕"
                value={
                  record.observation
                    .appetite || "-"
                }
              />

              <InfoRow
                label="기분"
                value={
                  record.observation
                    .mood || "-"
                }
              />

              <InfoRow
                label="의사소통"
                value={
                  record.observation
                    .communication || "-"
                }
              />
            </div>
          </CollapsibleRecordSection>

          <CollapsibleRecordSection
            title="배변 · 수면"
          >
            <div className="grid grid-cols-2 gap-3 text-sm">
              <InfoRow
                label="배변 횟수"
                value={
                  record.bowel_sleep
                    .bowelCount || "-"
                }
              />

              <InfoRow
                label="배변 상태"
                value={
                  record.bowel_sleep
                    .bowelType || "-"
                }
              />

              <InfoRow
                label="수면 시간"
                value={
                  record.bowel_sleep
                    .sleepHours || "-"
                }
              />

              <InfoRow
                label="수면 상태"
                value={
                  record.bowel_sleep
                    .sleepQuality || "-"
                }
              />
            </div>
          </CollapsibleRecordSection>
        </div>

        <CollapsibleRecordSection
          title="완료한 돌봄 항목"
          count={
            checkedItems.length
          }
        >
          {checkedItems.length === 0 ? (
            <p className="text-sm text-slate-400">
              별도로 체크된 돌봄 항목이 없습니다.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {checkedItems.map(
                ([key, item]) => (
                  <CareItemDetail
                    key={key}
                    title={
                      careRecordCategoryLabel[
                        key
                      ] ?? key
                    }
                    note={
                      item.note
                    }
                  />
                )
              )}
            </div>
          )}
        </CollapsibleRecordSection>

        <CollapsibleRecordSection
          title="식사 · 수분"
          count={
            mealEntries.length
          }
        >
          {mealEntries.length === 0 ? (
            <p className="text-sm text-slate-400">
              등록된 식사 기록이 없습니다.
            </p>
          ) : (
            <div className="space-y-3">
              {mealEntries.map(
                ([mealName, meal]) => (
                  <details
                    key={mealName}
                    className="group/meal overflow-hidden rounded-xl border border-[#ead7c8] bg-[#fffaf6]"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm [&::-webkit-details-marker]:hidden">
                      <div>
                        <p className="font-bold text-slate-800">
                          {mealName}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          섭취량{" "}
                          {meal.intake || "-"}
                          {" · "}
                          수분{" "}
                          {meal.water
                            ? `${meal.water}ml`
                            : "-"}
                        </p>
                      </div>

                      <AppIcon
                        name="chevronRight"
                        size={16}
                        strokeWidth={2}
                        className="rotate-90 text-[#b85c3d] transition-transform duration-200 group-open/meal:rotate-[270deg]"
                      />
                    </summary>

                    <div className="border-t border-[#ead7c8] px-4 py-3">
                      <p className="text-sm leading-6 text-slate-600">
                        {meal.memo?.trim() ||
                          "등록된 식사 메모가 없습니다."}
                      </p>
                    </div>
                  </details>
                )
              )}
            </div>
          )}
        </CollapsibleRecordSection>

        <CollapsibleRecordSection
          title="관찰 및 인수인계"
        >
          <div className="space-y-3">
            <HandoverBox
              label="관찰 메모"
              value={
                record.handover
                  .observationMemo
              }
            />

            <HandoverBox
              label="다음 돌봄 메모"
              value={
                record.handover
                  .nextCareMemo
              }
            />
          </div>
        </CollapsibleRecordSection>
      </div>
    </details>
  );
}

function RecordMetric({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-3 text-center">
      <p className="text-xs text-slate-400">
        {label}
      </p>

      <p className="mt-1 font-bold text-slate-800">
        {value}
      </p>
    </div>
  );
}


function CollapsibleRecordSection({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <details className="group/section mt-5 overflow-hidden rounded-2xl border border-[#ead7c8] bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 bg-[#fffaf6] px-4 py-3 transition hover:bg-[#fff4e9] [&::-webkit-details-marker]:hidden">
        <div className="flex items-center gap-2">
          <h4 className="font-bold text-slate-900">
            {title}
          </h4>

          {typeof count ===
            "number" && (
            <span className="rounded-md border border-[#ead7c8] bg-white px-2 py-0.5 text-xs font-bold text-slate-500">
              {count}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[#b85c3d]">
            <span className="group-open/section:hidden">
              펼치기
            </span>

            <span className="hidden group-open/section:inline">
              접기
            </span>
          </span>

          <AppIcon
            name="chevronRight"
            size={16}
            strokeWidth={2}
            className="rotate-90 text-[#b85c3d] transition-transform duration-200 group-open/section:rotate-[270deg]"
          />
        </div>
      </summary>

      <div className="border-t border-[#ead7c8] p-4">
        {children}
      </div>
    </details>
  );
}

function CareItemDetail({
  title,
  note,
}: {
  title: string;
  note: string;
}) {
  return (
    <details className="group/item overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <p className="flex items-center gap-1.5 text-sm font-bold text-emerald-800">
          <AppIcon
            name="checklist"
            size={15}
            strokeWidth={2}
          />
          <span>{title}</span>
        </p>

        <AppIcon
          name="chevronRight"
          size={16}
          strokeWidth={2}
          className="rotate-90 text-emerald-700 transition-transform duration-200 group-open/item:rotate-[270deg]"
        />
      </summary>

      <div className="border-t border-emerald-200 px-4 py-3">
        <p className="text-sm leading-6 text-emerald-800">
          {note?.trim() ||
            "등록된 항목 메모가 없습니다."}
        </p>
      </div>
    </details>
  );
}

function HandoverBox({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">
      <p className="text-xs font-semibold text-blue-600">
        {label}
      </p>

      <p className="mt-2 text-sm leading-6 text-slate-700">
        {value?.trim() ||
          "등록된 내용이 없습니다."}
      </p>
    </div>
  );
}


function getCheckedCareItems(
  record: CareRecordResponse
) {
  return Object.entries(
    record.checklist ?? {}
  ).filter(
    ([, item]) =>
      item.checked
  );
}


function getScheduleChecklistCounts(
  record: CareRecordResponse
) {
  const raw =
    record.schedule_checklist ??
    {};

  const itemIds =
    getStringValues(
      raw.item_ids
    );

  const checkedIds =
    new Set(
      getStringValues(
        raw.checked_item_ids
      )
    );

  const completed =
    itemIds.filter(
      (itemId) =>
        checkedIds.has(itemId)
    ).length;

  return {
    total: itemIds.length,
    completed,
  };
}


function getCareRecordSummary(
  record: CareRecordResponse
) {
  return (
    record.handover
      .observationMemo?.trim() ||
    record.handover
      .nextCareMemo?.trim() ||
    "특이사항 없이 돌봄 기록이 저장되었습니다."
  );
}


function getStringValues(
  value: unknown
) {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(
    new Set(
      value.filter(
        (
          item
        ): item is string =>
          typeof item ===
            "string" &&
          item.trim().length > 0
      )
    )
  );
}


function formatCareDate(
  value: string
) {
  const date =
    new Date(
      `${value}T00:00:00`
    );

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return value;
  }

  return new Intl.DateTimeFormat(
    "ko-KR",
    {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "short",
    }
  ).format(date);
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
