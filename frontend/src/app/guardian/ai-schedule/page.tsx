"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { ApiError, apiClient } from "@/lib/apiClient";

type PatientApiResponse = {
  id: string;
  guardian_id: string;
  name: string;
  birth_date: string | null;
  gender: string | null;
  relation: string | null;
  phone: string | null;
  diagnosis: string | null;
  address: string | null;
  memo: string | null;
  care_status: string;
  profile: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};

type ScheduleDisplayContext = {
  foodPreference: string;
  preferredActivities: string;
  sleepPatternDetail: string;
  communicationPreference: string;
  dailyRoutine: string;
  guardianRequest: string;
  specialNote: string;
};

type Patient = {
  id: string;
  name: string;
  age: string;
  gender: string;
  condition: string;
  displayContext: ScheduleDisplayContext;
};

type ScheduleTask = {
  time: string;
  category: string;
  title: string;
  detail: string;
  reason: string;
  priority: string;
};

type DaySchedule = {
  day: string;
  tasks: ScheduleTask[];
};

type CareRiskItem = {
  risk_factor: string;
  trigger_condition: string;
  prevention_guide: string;
};

type EmergencyProtocol = {
  designated_hospital: string;
  first_action: string;
  crucial_info: string;
};

type VipPlan = {
  title: string;
  subtitle: string;
  clinicalPurpose: string[];
  detailedCareRisks: CareRiskItem[];
  behavioralInterventions: string[];
  environmentalSafetyGuides: string[];
  emergencyProtocol: EmergencyProtocol;
};

type CareScheduleResult = {
  format: string;
  weeklySchedule: DaySchedule[];
  vipPlan: VipPlan;
};

type UserResultApiResponse = {
  id: string;
  patient_id: string | null;
  patient_name: string | null;
  survey_response_id: string;
  ai_report_id: string;
  result: CareScheduleResult | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
};

type AiScheduleVersion = {
  id: string;
  version: string;
  patientId: string;
  patientName: string | null;
  surveyResponseId: string;
  aiReportId: string;
  createdAt: string;
  approvedAt: string | null;
  status: "승인됨";
  warning: string;
  vipPlan: VipPlan;
  weeklySchedule: DaySchedule[];
};

type SurveyResponseApiResponse = {
  id: string;
  user_id: string;
  survey_id: string;
  patient_id: string | null;
  status: string;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
};

type AIRequestStatus = "REQUESTED" | "APPROVED" | "REJECTED" | "COMPLETED";

type AIRequestApiResponse = {
  id: string;
  user_id: string;
  survey_response_id: string;
  ai_report_id: string;
  status: AIRequestStatus;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
};

type ScheduleView = "vip" | "weekly";

type RequestFeedback = {
  type: "success" | "error";
  message: string;
};

type DisplayNote = {
  label: string;
  value: string;
};

const EMPTY_VIP_PLAN: VipPlan = {
  title: "AI 케어 스케줄",
  subtitle: "최종 승인된 돌봄 계획",
  clinicalPurpose: [],
  detailedCareRisks: [],
  behavioralInterventions: [],
  environmentalSafetyGuides: [],
  emergencyProtocol: {
    designated_hospital: "등록된 정보가 없습니다.",
    first_action: "등록된 정보가 없습니다.",
    crucial_info: "등록된 정보가 없습니다.",
  },
};

const RESULT_WARNING =
  "관리자가 최종 검토하고 승인한 비의료 돌봄 계획입니다. 환자의 상태가 달라지거나 의료적 판단이 필요한 경우 의료진과 상의해 주세요.";

export default function GuardianAiSchedulePage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [schedules, setSchedules] = useState<AiScheduleVersion[]>([]);
  const [surveyResponses, setSurveyResponses] = useState<SurveyResponseApiResponse[]>([]);
  const [aiRequests, setAiRequests] = useState<AIRequestApiResponse[]>([]);

  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [selectedVersionId, setSelectedVersionId] = useState("");
  const [selectedView, setSelectedView] = useState<ScheduleView>("weekly");

  const [isLoading, setIsLoading] = useState(true);
  const [isRequesting, setIsRequesting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [warningMessage, setWarningMessage] = useState("");
  const [isSurveyStateAvailable, setIsSurveyStateAvailable] = useState(false);
  const [isAiRequestStateAvailable, setIsAiRequestStateAvailable] = useState(false);
  const [requestMessage, setRequestMessage] = useState("");
  const [requestFeedback, setRequestFeedback] = useState<RequestFeedback | null>(null);

  useEffect(() => {
    async function loadPageData() {
      try {
        setIsLoading(true);
        setErrorMessage("");
        setWarningMessage("");

        const [patientResult, resultRows, surveyResponseRows, aiRequestRows] = await Promise.allSettled([
          apiClient<PatientApiResponse[]>("/api/patients/"),
          apiClient<UserResultApiResponse[]>("/api/results/me"),
          apiClient<SurveyResponseApiResponse[]>("/api/survey-responses/me"),
          apiClient<AIRequestApiResponse[]>("/api/ai-requests/me"),
        ]);

        if (patientResult.status === "rejected") {
          throw new Error("Required guardian patient data failed to load.");
        }

        const patientRows = patientResult.value;
        const approvedResultRows = resultRows.status === "fulfilled" ? resultRows.value : [];
        const surveyRows = surveyResponseRows.status === "fulfilled" ? surveyResponseRows.value : [];
        const requestRows = aiRequestRows.status === "fulfilled" ? aiRequestRows.value : [];
        const mappedPatients = patientRows.map(mapPatient);
        const mappedSchedules = mapResultsToSchedules(approvedResultRows);

        setPatients(mappedPatients);
        setSchedules(mappedSchedules);
        setSurveyResponses(surveyRows);
        setAiRequests(requestRows);
        setIsSurveyStateAvailable(surveyResponseRows.status === "fulfilled");
        setIsAiRequestStateAvailable(aiRequestRows.status === "fulfilled");

        if (
          resultRows.status === "rejected" ||
          surveyResponseRows.status === "rejected" ||
          aiRequestRows.status === "rejected"
        ) {
          setWarningMessage(
            "일부 승인 결과 또는 AI 요청 상태를 불러오지 못했습니다. 불러오지 못한 기능은 안전을 위해 비활성화합니다."
          );
        }

        const queryPatientId = new URLSearchParams(window.location.search).get("patientId");
        const initialPatientId =
          queryPatientId && mappedPatients.some((patient) => patient.id === queryPatientId)
            ? queryPatientId
            : "";

        const initialSchedule = mappedSchedules
          .filter((schedule) => schedule.patientId === initialPatientId)
          .sort(compareSchedulesNewestFirst)[0];

        setSelectedPatientId(initialPatientId);
        setSelectedVersionId(initialSchedule?.id ?? "");
      } catch (error) {
        console.error(error);
        setErrorMessage("AI 케어 스케줄을 불러오지 못했습니다. 로그인 상태와 백엔드 서버를 확인해 주세요.");
      } finally {
        setIsLoading(false);
      }
    }

    void loadPageData();
  }, []);

  const selectedPatient = patients.find((patient) => patient.id === selectedPatientId);

  const selectedSurveyResponse = useMemo(() => {
    if (!selectedPatientId) return undefined;

    return surveyResponses
      .filter((response) => response.patient_id === selectedPatientId)
      .sort((first, second) => getTimestamp(second.updated_at) - getTimestamp(first.updated_at))[0];
  }, [selectedPatientId, surveyResponses]);

  const selectedAiRequest = useMemo(() => {
    if (!selectedSurveyResponse) return undefined;

    return aiRequests
      .filter((request) => request.survey_response_id === selectedSurveyResponse.id)
      .sort((first, second) => getTimestamp(second.created_at) - getTimestamp(first.created_at))[0];
  }, [aiRequests, selectedSurveyResponse]);

  const patientSchedules = useMemo(() => {
    if (!selectedPatientId) return [];

    return schedules
      .filter((schedule) => schedule.patientId === selectedPatientId)
      .sort(compareSchedulesNewestFirst);
  }, [schedules, selectedPatientId]);

  const selectedSchedule =
    patientSchedules.find((schedule) => schedule.id === selectedVersionId) ?? patientSchedules[0];

  const canRequestSchedule =
    isSurveyStateAvailable &&
    isAiRequestStateAvailable &&
    Boolean(selectedSurveyResponse) &&
    !isRequesting &&
    (!selectedAiRequest || selectedAiRequest.status === "COMPLETED");

  function handleSelectPatient(patientId: string) {
    setSelectedPatientId(patientId);
    setSelectedView("weekly");
    setRequestFeedback(null);

    const nextSchedule = schedules
      .filter((schedule) => schedule.patientId === patientId)
      .sort(compareSchedulesNewestFirst)[0];

    setSelectedVersionId(nextSchedule?.id ?? "");
  }

  async function handleRequestSchedule() {
    if (!selectedPatient || !selectedSurveyResponse || !canRequestSchedule) return;

    try {
      setIsRequesting(true);
      setRequestFeedback(null);

      const createdRequest = await apiClient<AIRequestApiResponse>(
        `/api/ai-requests/from-response/${selectedSurveyResponse.id}`,
        { method: "POST" }
      );

      setAiRequests((current) => [
        createdRequest,
        ...current.filter((request) => request.id !== createdRequest.id),
      ]);
      setRequestFeedback({
        type: "success",
        message: `${selectedPatient.name} 환자의 AI 케어 스케줄 생성 요청이 접수되었습니다.`,
      });
    } catch (error) {
      const statusCode = error instanceof ApiError ? error.status : null;
      console.error("[AI_REQUEST_FAILED]", { status: statusCode ?? "NETWORK_ERROR" });
      setRequestFeedback({
        type: "error",
        message:
          statusCode === 409
            ? "이미 처리 중인 AI 케어 스케줄 요청이 있습니다. 최신 상태를 새로고침해 주세요."
            : "AI 케어 스케줄 생성 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      });
    } finally {
      setIsRequesting(false);
    }
  }

  async function handleRefreshStatus() {
    if (isRefreshing) return;

    try {
      setIsRefreshing(true);
      setRequestMessage("");

      const [resultRows, surveyResponseRows, aiRequestRows] = await Promise.allSettled([
        apiClient<UserResultApiResponse[]>("/api/results/me"),
        apiClient<SurveyResponseApiResponse[]>("/api/survey-responses/me"),
        apiClient<AIRequestApiResponse[]>("/api/ai-requests/me"),
      ]);

      const mappedSchedules =
        resultRows.status === "fulfilled" ? mapResultsToSchedules(resultRows.value) : schedules;

      if (resultRows.status === "fulfilled") setSchedules(mappedSchedules);

      if (surveyResponseRows.status === "fulfilled") {
        setSurveyResponses(surveyResponseRows.value);
        setIsSurveyStateAvailable(true);
      } else {
        setIsSurveyStateAvailable(false);
      }

      if (aiRequestRows.status === "fulfilled") {
        setAiRequests(aiRequestRows.value);
        setIsAiRequestStateAvailable(true);
      } else {
        setIsAiRequestStateAvailable(false);
      }

      if (selectedPatientId) {
        const newestSchedule = mappedSchedules
          .filter((schedule) => schedule.patientId === selectedPatientId)
          .sort(compareSchedulesNewestFirst)[0];

        setSelectedVersionId(newestSchedule?.id ?? "");
      }

      const hasRefreshFailure =
        resultRows.status === "rejected" ||
        surveyResponseRows.status === "rejected" ||
        aiRequestRows.status === "rejected";

      setWarningMessage(
        hasRefreshFailure
          ? "일부 승인 결과 또는 AI 요청 상태를 갱신하지 못했습니다. 불러오지 못한 기능은 안전을 위해 비활성화합니다."
          : ""
      );
      setRequestMessage(
        hasRefreshFailure
          ? "불러올 수 있는 최신 정보만 반영했습니다."
          : "최신 AI 요청 상태와 승인 결과를 불러왔습니다."
      );
    } catch (error) {
      console.error(error);
      setRequestMessage("최신 상태를 불러오지 못했습니다. 로그인 상태와 백엔드 서버를 확인해 주세요.");
    } finally {
      setIsRefreshing(false);
    }
  }

  if (isLoading) return <LoadingView />;
  if (errorMessage) return <ErrorView message={errorMessage} />;

  return (
    <>
      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl text-emerald-600">▣</span>
              <h1 className="text-2xl font-bold text-blue-900">AI 케어 스케줄</h1>
            </div>
            <p className="mt-2 text-sm text-slate-500">
              AI 케어 스케줄 생성을 요청하고 관리자가 최종 승인한 결과를 환자별로 확인합니다.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="flex items-center gap-2">
              <span className="shrink-0 text-sm font-semibold text-slate-700">환자 선택:</span>
              <select
                value={selectedPatientId}
                onChange={(event) => handleSelectPatient(event.target.value)}
                disabled={patients.length === 0}
                className="w-32 rounded-xl border border-[#ddcdbd] bg-white px-3 py-3 text-sm font-semibold outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                {patients.length === 0 ? (
                  <option value="">등록 환자 없음</option>
                ) : (
                  <>
                    <option value="">미선택</option>
                    {patients.map((patient) => (
                      <option key={patient.id} value={patient.id}>
                        {patient.name}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </label>

            <button
              type="button"
              onClick={handleRequestSchedule}
              disabled={!canRequestSchedule}
              className={`w-full whitespace-nowrap rounded-xl px-4 py-3 text-sm font-semibold transition sm:w-52 ${
                canRequestSchedule
                  ? "bg-[#b85c3d] text-white hover:bg-[#a64f34]"
                  : "cursor-not-allowed bg-slate-200 text-slate-400"
              }`}
            >
              {getRequestButtonLabel(selectedSurveyResponse, selectedAiRequest, isRequesting)}
            </button>

            <button
              type="button"
              onClick={handleRefreshStatus}
              disabled={isRefreshing}
              className="w-full whitespace-nowrap rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-60 sm:w-32"
            >
              {isRefreshing ? "갱신 중" : "상태 새로고침"}
            </button>
          </div>
        </div>
      </header>

      {warningMessage && (
        <section className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-700">
          {warningMessage}
        </section>
      )}

      {selectedPatient && (
        <section className="mb-5 rounded-2xl border border-[#ead7c8] bg-white px-5 py-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-slate-800">AI 생성 요청 상태</p>
              <p className="mt-1 text-sm text-slate-500">
                {isSurveyStateAvailable && isAiRequestStateAvailable
                  ? getRequestStatusDescription(selectedSurveyResponse, selectedAiRequest)
                  : "설문 및 AI 요청 상태를 확인할 수 없습니다."}
              </p>
            </div>
            {isSurveyStateAvailable && isAiRequestStateAvailable ? (
              <RequestStatusBadge surveyResponse={selectedSurveyResponse} aiRequest={selectedAiRequest} />
            ) : (
              <span className="w-fit rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700">
                상태 확인 불가
              </span>
            )}
          </div>

          {requestFeedback && (
            <p
              className={`mt-3 rounded-xl px-4 py-3 text-sm font-semibold ${
                requestFeedback.type === "success" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"
              }`}
            >
              {requestFeedback.message}
            </p>
          )}

          {requestMessage && (
            <p className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-600">
              {requestMessage}
            </p>
          )}
        </section>
      )}

      {patients.length === 0 ? (
        <NoPatientView />
      ) : !selectedPatient ? (
        <SelectPatientView />
      ) : (
        <section className="grid gap-5 xl:grid-cols-[0.35fr_1.65fr]">
          <aside className="space-y-5">
            <PatientSummaryCard patient={selectedPatient} />
            <DisplayContextCard context={selectedPatient.displayContext} />
            <ScheduleHistory
              schedules={patientSchedules}
              selectedScheduleId={selectedSchedule?.id}
              onSelect={(scheduleId) => {
                setSelectedVersionId(scheduleId);
                setSelectedView("weekly");
              }}
            />
          </aside>

          <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
            {!selectedSchedule ? (
              <NoScheduleView patientName={selectedPatient.name} />
            ) : (
              <ScheduleDetail
                schedule={selectedSchedule}
                selectedView={selectedView}
                displayContext={selectedPatient.displayContext}
                onViewChange={setSelectedView}
              />
            )}
          </section>
        </section>
      )}
    </>
  );
}

function RequestStatusBadge({
  surveyResponse,
  aiRequest,
}: {
  surveyResponse: SurveyResponseApiResponse | undefined;
  aiRequest: AIRequestApiResponse | undefined;
}) {
  let label = "요청 가능";
  let className = "border-blue-200 bg-blue-50 text-blue-600";

  if (!surveyResponse) {
    label = "설문 없음";
    className = "border-slate-200 bg-slate-50 text-slate-500";
  } else if (aiRequest) {
    switch (aiRequest.status) {
      case "REQUESTED":
        label = "승인 대기";
        className = "border-yellow-200 bg-yellow-50 text-yellow-700";
        break;
      case "APPROVED":
        label = "생성 · 검토 중";
        className = "border-orange-200 bg-orange-50 text-orange-600";
        break;
      case "REJECTED":
        label = "반려됨";
        className = "border-red-200 bg-red-50 text-red-600";
        break;
      case "COMPLETED":
        label = "최종 승인 완료";
        className = "border-green-200 bg-green-50 text-green-600";
        break;
    }
  }

  return <span className={`w-fit rounded-lg border px-3 py-2 text-xs font-bold ${className}`}>{label}</span>;
}

function LoadingView() {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-12 text-center shadow-sm">
      <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[#b85c3d]" />
      <p className="mt-5 font-bold text-slate-700">AI 케어 스케줄을 불러오는 중입니다.</p>
    </section>
  );
}

function ErrorView({ message }: { message: string }) {
  return (
    <section className="rounded-3xl border border-red-200 bg-red-50 p-10 text-center shadow-sm">
      <p className="font-bold text-red-600">{message}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-5 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700"
      >
        다시 불러오기
      </button>
    </section>
  );
}

function NoPatientView() {
  return (
    <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-12 text-center shadow-sm">
      <p className="text-lg font-bold text-slate-700">등록된 환자가 없습니다.</p>
      <p className="mt-2 text-sm text-slate-500">환자를 먼저 등록한 후 AI 케어 스케줄을 신청해 주세요.</p>
      <Link
        href="/guardian/patients/new"
        className="mt-6 inline-flex rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
      >
        환자 등록
      </Link>
    </section>
  );
}

function SelectPatientView() {
  return (
    <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-12 text-center shadow-sm">
      <p className="text-lg font-bold text-slate-700">환자를 선택해 주세요.</p>
      <p className="mt-2 text-sm text-slate-500">환자를 선택하면 최종 승인된 케어 스케줄을 확인할 수 있습니다.</p>
    </section>
  );
}

function PatientSummaryCard({ patient }: { patient: Patient }) {
  return (
    <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <p className="text-sm font-semibold text-slate-500">선택 환자</p>
      <div className="mt-4 rounded-2xl bg-[#fffaf6] p-4">
        <h2 className="text-xl font-bold text-slate-900">{patient.name}</h2>
        <p className="mt-2 text-sm text-slate-500">
          {patient.age} · {patient.gender}
        </p>
        <p className="mt-2 text-sm text-slate-500">
          진단 정보: <span className="font-semibold text-slate-700">{patient.condition}</span>
        </p>
      </div>
      <Link
        href={`/guardian/patients/${patient.id}`}
        className="mt-4 inline-flex w-full justify-center rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
      >
        환자 상세 보기
      </Link>
    </article>
  );
}

function DisplayContextCard({ context }: { context: ScheduleDisplayContext }) {
  const notes = getDisplayContextSummaryNotes(context);

  return (
    <article className="rounded-3xl border border-blue-100 bg-blue-50 p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold text-blue-900">보호자 입력 참고정보</h2>
        <span className="rounded-md bg-white px-2 py-1 text-[11px] font-bold text-blue-600">프론트 표시</span>
      </div>
      <p className="mt-2 text-xs leading-5 text-blue-700">
        AI 결과 원본을 수정하지 않고 화면에서만 스케줄 항목에 맞춰 덧붙이는 정보입니다.
      </p>
      {notes.length === 0 ? (
        <p className="mt-4 rounded-xl bg-white/70 px-3 py-3 text-sm text-blue-700">등록된 맞춤 참고정보가 없습니다.</p>
      ) : (
        <ul className="mt-4 space-y-2 text-sm leading-6 text-blue-900">
          {notes.map((note) => (
            <li key={note.label} className="rounded-xl bg-white/70 px-3 py-2">
              <span className="font-bold">{note.label}:</span> {note.value}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function ScheduleHistory({
  schedules,
  selectedScheduleId,
  onSelect,
}: {
  schedules: AiScheduleVersion[];
  selectedScheduleId: string | undefined;
  onSelect: (scheduleId: string) => void;
}) {
  return (
    <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="border-b border-[#ead7c8] px-5 py-4">
        <h2 className="font-bold">승인된 스케줄 ({schedules.length})</h2>
      </div>
      <div className="p-4">
        {schedules.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#ead7c8] p-6 text-center">
            <p className="text-sm font-semibold text-slate-600">승인된 스케줄이 없습니다.</p>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              AI 생성 요청 후 관리자의 최종 승인이 완료되면 이곳에 표시됩니다.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {schedules.map((schedule) => {
              const isSelected = selectedScheduleId === schedule.id;
              return (
                <button
                  key={schedule.id}
                  type="button"
                  onClick={() => onSelect(schedule.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? "border-blue-200 bg-blue-50"
                      : "border-[#ead7c8] bg-white hover:border-[#b85c3d] hover:bg-[#fffaf6]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-bold">{schedule.version}</p>
                    <StatusBadge />
                  </div>
                  <p className="mt-2 text-sm text-slate-500">생성 {formatApiDateTime(schedule.createdAt)}</p>
                  {schedule.approvedAt && (
                    <p className="mt-1 text-xs font-semibold text-emerald-600">
                      최종 승인 {formatApiDateTime(schedule.approvedAt)}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </article>
  );
}

function NoScheduleView({ patientName }: { patientName: string }) {
  return (
    <div className="p-12 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#fffaf6] text-3xl">▣</div>
      <p className="mt-5 text-lg font-bold text-slate-700">열람할 AI 케어 스케줄이 없습니다.</p>
      <p className="mt-2 text-sm leading-6 text-slate-500">
        {patientName} 환자의 AI 생성 요청과 관리자 최종 승인이 완료되면 이 영역에 표시됩니다.
      </p>
    </div>
  );
}

function ScheduleDetail({
  schedule,
  selectedView,
  displayContext,
  onViewChange,
}: {
  schedule: AiScheduleVersion;
  selectedView: ScheduleView;
  displayContext: ScheduleDisplayContext;
  onViewChange: (view: ScheduleView) => void;
}) {
  return (
    <>
      <header className="border-b border-[#ead7c8] px-5 py-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold">{schedule.version} AI 케어 스케줄</h2>
              <StatusBadge />
            </div>
            <p className="mt-2 text-sm text-slate-500">생성일 {formatApiDateTime(schedule.createdAt)}</p>
            {schedule.approvedAt && (
              <p className="mt-1 text-xs font-semibold text-emerald-600">
                최종 승인일 {formatApiDateTime(schedule.approvedAt)}
              </p>
            )}
          </div>
          <span className="inline-flex w-fit rounded-xl border border-green-200 bg-green-50 px-4 py-2 text-sm font-semibold text-green-600">
            보호자 열람 가능
          </span>
        </div>
      </header>

      <div className="p-5">
        <div className="mb-5 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
          <p className="text-sm font-bold text-slate-700">이용 안내</p>
          <p className="mt-2 text-sm leading-6 text-slate-600">{schedule.warning}</p>
        </div>

        <div className="mb-5 flex flex-wrap gap-4 border-b border-[#ead7c8]">
          <button
            type="button"
            onClick={() => onViewChange("vip")}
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
            onClick={() => onViewChange("weekly")}
            className={`border-b-2 px-2 py-3 text-sm font-semibold transition ${
              selectedView === "weekly"
                ? "border-[#1f3b2d] text-[#1f3b2d]"
                : "border-transparent text-slate-600 hover:text-[#b85c3d]"
            }`}
          >
            주간 상세 스케줄
          </button>
        </div>

        {selectedView === "vip" ? (
          <VipCarePlan schedule={schedule} />
        ) : (
          <WeeklySchedule schedule={schedule} displayContext={displayContext} />
        )}
      </div>
    </>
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
          <h3 className="font-bold">케어 목적</h3>
        </div>
        {vipPlan.clinicalPurpose.length === 0 ? (
          <EmptySectionMessage />
        ) : (
          <ol className="list-inside list-decimal space-y-2 p-5 text-sm leading-6 text-slate-700">
            {vipPlan.clinicalPurpose.map((purpose, index) => (
              <li key={`${purpose}-${index}`}>{purpose}</li>
            ))}
          </ol>
        )}
      </section>

      <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h3 className="font-bold">주요 위험 요소 및 예방 방법</h3>
        </div>
        {vipPlan.detailedCareRisks.length === 0 ? (
          <EmptySectionMessage />
        ) : (
          <div className="grid gap-4 p-5 lg:grid-cols-2">
            {vipPlan.detailedCareRisks.map((risk, index) => (
              <article key={`${risk.risk_factor}-${index}`} className="rounded-2xl border border-red-100 bg-red-50 p-4">
                <h4 className="font-bold text-red-700">{risk.risk_factor}</h4>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  <strong>발생 조건:</strong> {risk.trigger_condition}
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  <strong>예방 방법:</strong> {risk.prevention_guide}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <GuideListCard title="행동 대응 지침" items={vipPlan.behavioralInterventions} />
        <GuideListCard title="환경 안전 지침" items={vipPlan.environmentalSafetyGuides} />
      </section>

      <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white">
        <div className="border-b border-[#ead7c8] bg-slate-700 px-5 py-4 text-white">
          <h3 className="font-bold">응급 대응 절차</h3>
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-3">
          <EmergencyCard title="지정 병원" content={vipPlan.emergencyProtocol.designated_hospital} />
          <EmergencyCard title="최초 대응" content={vipPlan.emergencyProtocol.first_action} />
          <EmergencyCard title="필수 확인 정보" content={vipPlan.emergencyProtocol.crucial_info} />
        </div>
      </section>
    </div>
  );
}

function GuideListCard({ title, items }: { title: string; items: string[] }) {
  return (
    <article className="rounded-3xl border border-[#ead7c8] bg-white p-5">
      <h3 className="font-bold">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-slate-400">등록된 지침이 없습니다.</p>
      ) : (
        <ul className="mt-4 list-inside list-disc space-y-2 text-sm leading-6 text-slate-600">
          {items.map((item, index) => (
            <li key={`${item}-${index}`}>{item}</li>
          ))}
        </ul>
      )}
    </article>
  );
}

function EmergencyCard({ title, content }: { title: string; content: string }) {
  return (
    <article className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
      <h4 className="font-bold text-[#b85c3d]">{title}</h4>
      <p className="mt-2 text-sm leading-6 text-slate-600">{content}</p>
    </article>
  );
}

function WeeklySchedule({
  schedule,
  displayContext,
}: {
  schedule: AiScheduleVersion;
  displayContext: ScheduleDisplayContext;
}) {
  const [openDayIndexes, setOpenDayIndexes] = useState<number[]>([]);

  useEffect(() => {
    setOpenDayIndexes(schedule.weeklySchedule.length > 0 ? [0] : []);
  }, [schedule.id, schedule.weeklySchedule.length]);

  if (schedule.weeklySchedule.length === 0) {
    return (
      <section className="rounded-3xl border border-dashed border-[#ead7c8] p-10 text-center">
        <p className="font-semibold text-slate-500">등록된 주간 일정이 없습니다.</p>
      </section>
    );
  }

  return (
    <div className="grid items-start gap-4 xl:grid-cols-3">
      {schedule.weeklySchedule.map((daySchedule, dayIndex) => {
        const isOpen = openDayIndexes.includes(dayIndex);
        const panelId = `weekly-schedule-${schedule.id}-${dayIndex}`;

        return (
          <section key={`${daySchedule.day}-${dayIndex}`} className="overflow-hidden rounded-2xl border border-[#ead7c8] bg-white shadow-sm">
            <button
              type="button"
              onClick={() =>
                setOpenDayIndexes((current) =>
                  current.includes(dayIndex)
                    ? current.filter((index) => index !== dayIndex)
                    : [...current, dayIndex]
                )
              }
              aria-expanded={isOpen}
              aria-controls={panelId}
              className="flex w-full items-center justify-between gap-3 bg-[#fffaf6] px-4 py-4 text-left transition hover:bg-[#fff1e8]"
            >
              <div>
                <h3 className="text-lg font-bold text-slate-900">{daySchedule.day}</h3>
                <p className="mt-1 text-xs text-slate-400">일정 {daySchedule.tasks.length}개</p>
              </div>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#ead7c8] bg-white text-sm font-bold text-[#b85c3d] transition-transform ${isOpen ? "rotate-180" : ""}`}
                aria-hidden="true"
              >
                ▼
              </span>
            </button>

            {isOpen && (
              <div id={panelId} className="border-t border-[#ead7c8]">
                {daySchedule.tasks.length === 0 ? (
                  <p className="p-4 text-sm text-slate-400">등록된 일정이 없습니다.</p>
                ) : (
                  <div className="divide-y divide-[#f0e2d6]">
                    {daySchedule.tasks.map((task, taskIndex) => (
                      <ScheduleTaskCard
                        key={`${daySchedule.day}-${task.time}-${task.title}-${taskIndex}`}
                        task={task}
                        displayContext={displayContext}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function ScheduleTaskCard({ task, displayContext }: { task: ScheduleTask; displayContext: ScheduleDisplayContext }) {
  const notes = getTaskDisplayNotes(task, displayContext);

  return (
    <article className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold text-slate-900">{task.time}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-600">
              {task.category}
            </span>
            <span className="font-semibold text-slate-800">{task.title}</span>
          </div>
        </div>
        <PriorityBadge priority={task.priority} />
      </div>

      <p className="mt-3 text-sm leading-6 text-slate-500">{task.detail}</p>
      <p className="mt-2 text-xs leading-5 text-slate-400">선정 이유: {task.reason}</p>
      {notes.length > 0 && <TaskDisplayNotes notes={notes} />}
    </article>
  );
}

function TaskDisplayNotes({ notes }: { notes: DisplayNote[] }) {
  return (
    <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-blue-800">보호자 입력 참고</p>
        <span className="rounded-md bg-white px-2 py-1 text-[11px] font-bold text-blue-600">프론트 표시</span>
      </div>
      <ul className="mt-2 space-y-1 text-xs leading-5 text-blue-800">
        {notes.map((note) => (
          <li key={note.label}>
            <span className="font-semibold">{note.label}:</span> {note.value}
          </li>
        ))}
      </ul>
    </div>
  );
}

function StatusBadge() {
  return (
    <span className="rounded-md border border-green-300 bg-green-50 px-2 py-1 text-xs font-semibold text-green-600">
      승인됨
    </span>
  );
}

function PriorityBadge({ priority }: { priority: string }) {
  const className =
    priority === "필수"
      ? "border-red-300 bg-red-50 text-red-600"
      : priority === "권장"
        ? "border-orange-300 bg-orange-50 text-orange-600"
        : "border-slate-300 bg-slate-50 text-slate-600";

  return <span className={`shrink-0 rounded-md border px-2 py-1 text-xs font-semibold ${className}`}>{priority || "선택"}</span>;
}

function EmptySectionMessage() {
  return <p className="p-5 text-sm text-slate-400">등록된 내용이 없습니다.</p>;
}

function mapPatient(row: PatientApiResponse): Patient {
  return {
    id: row.id,
    name: row.name,
    age: getAgeText(row.birth_date),
    gender: row.gender ?? "-",
    condition: row.diagnosis || "진단 정보 없음",
    displayContext: buildDisplayContext(row.profile),
  };
}

function buildDisplayContext(profile: Record<string, unknown> | null): ScheduleDisplayContext {
  return {
    foodPreference: getProfileText(profile, ["foodPreference", "preferredFood", "preferredFoods", "mealPreference"]),
    preferredActivities: getProfileText(profile, ["preferredActivities", "preferredActivity", "activityPreference", "favoriteActivities"]),
    sleepPatternDetail: getProfileText(profile, ["sleepPatternDetail", "sleepPreference", "sleepNote"]),
    communicationPreference: getProfileText(profile, ["communicationPreference", "communication", "conversationPreference"]),
    dailyRoutine: getProfileText(profile, ["dailyRoutine", "routinePreference"]),
    guardianRequest: getProfileText(profile, ["guardianRequest", "request"]),
    specialNote: getProfileText(profile, ["specialNote", "memo", "note"]),
  };
}

function getDisplayContextSummaryNotes(context: ScheduleDisplayContext): DisplayNote[] {
  return [
    { label: "선호 음식·식사 참고", value: context.foodPreference },
    { label: "선호 활동", value: context.preferredActivities },
    { label: "수면 참고사항", value: context.sleepPatternDetail },
    { label: "의사소통 참고", value: context.communicationPreference },
    { label: "하루 루틴", value: context.dailyRoutine },
    { label: "보호자 요청사항", value: context.guardianRequest },
    { label: "특이사항", value: context.specialNote },
  ].filter((note) => Boolean(note.value.trim()));
}

function getTaskDisplayNotes(task: ScheduleTask, context: ScheduleDisplayContext): DisplayNote[] {
  const target = `${task.category} ${task.title} ${task.detail}`;
  const notes: DisplayNote[] = [];

  if (hasAnyKeyword(target, ["식사", "영양", "간식", "아침", "점심", "저녁", "죽", "식이"]) && context.foodPreference) {
    notes.push({ label: "선호 음식·식사 참고", value: context.foodPreference });
  }

  if (hasAnyKeyword(target, ["활동", "운동", "산책", "인지", "놀이", "여가", "정서"]) && context.preferredActivities) {
    notes.push({ label: "선호 활동", value: context.preferredActivities });
  }

  if (hasAnyKeyword(target, ["수면", "취침", "야간", "밤", "기상", "새벽"]) && context.sleepPatternDetail) {
    notes.push({ label: "수면 참고사항", value: context.sleepPatternDetail });
  }

  if (hasAnyKeyword(target, ["대화", "소통", "인지", "정서", "불안", "안정"]) && context.communicationPreference) {
    notes.push({ label: "의사소통 참고", value: context.communicationPreference });
  }

  if (hasAnyKeyword(target, ["루틴", "일과", "활동", "기상", "취침"]) && context.dailyRoutine) {
    notes.push({ label: "하루 루틴", value: context.dailyRoutine });
  }

  if (notes.length === 0 && hasAnyKeyword(target, ["일반", "관찰", "케어", "돌봄"]) && context.guardianRequest) {
    notes.push({ label: "보호자 요청사항", value: context.guardianRequest });
  }

  if (notes.length === 0 && context.specialNote) {
    notes.push({ label: "특이사항", value: context.specialNote });
  }

  return notes;
}

function hasAnyKeyword(value: string, keywords: string[]) {
  return keywords.some((keyword) => value.includes(keyword));
}

function getProfileText(profile: Record<string, unknown> | null, keys: string[]): string {
  if (!profile) return "";

  for (const key of keys) {
    const value = profile[key];
    const text = stringifyProfileValue(value);
    if (text) return text;
  }

  return "";
}

function stringifyProfileValue(value: unknown): string {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }

  if (Array.isArray(value) && value.length > 0) {
    return value
      .map((item) => String(item).trim())
      .filter(Boolean)
      .join(", ");
  }

  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return Object.entries(value)
      .map(([key, item]) => {
        const text = stringifyProfileValue(item);
        return text ? `${key}: ${text}` : "";
      })
      .filter(Boolean)
      .join(", ");
  }

  return "";
}

function mapResultsToSchedules(rows: UserResultApiResponse[]): AiScheduleVersion[] {
  const validRows = rows.filter(
    (row): row is UserResultApiResponse & { patient_id: string } => Boolean(row.patient_id)
  );

  const versionByPatientId = new Map<string, number>();

  return validRows
    .sort(compareResultsOldestFirst)
    .map((row) => {
      const nextVersion = (versionByPatientId.get(row.patient_id) ?? 0) + 1;
      versionByPatientId.set(row.patient_id, nextVersion);
      const normalizedResult = normalizeResult(row.result);

      return {
        id: row.id,
        version: `v${nextVersion}`,
        patientId: row.patient_id,
        patientName: row.patient_name,
        surveyResponseId: row.survey_response_id,
        aiReportId: row.ai_report_id,
        createdAt: row.created_at,
        approvedAt: row.approved_at,
        status: "승인됨" as const,
        warning: RESULT_WARNING,
        vipPlan: normalizedResult.vipPlan,
        weeklySchedule: normalizedResult.weeklySchedule,
      };
    })
    .sort(compareSchedulesNewestFirst);
}

function normalizeResult(result: CareScheduleResult | null): CareScheduleResult {
  return {
    format: typeof result?.format === "string" ? result.format : "structured_care_report_v1",
    weeklySchedule: Array.isArray(result?.weeklySchedule) ? result.weeklySchedule.map(normalizeDaySchedule) : [],
    vipPlan: normalizeVipPlan(result?.vipPlan),
  };
}

function normalizeVipPlan(value: VipPlan | undefined): VipPlan {
  if (!value) return EMPTY_VIP_PLAN;

  return {
    title: typeof value.title === "string" && value.title.trim() ? value.title : EMPTY_VIP_PLAN.title,
    subtitle: typeof value.subtitle === "string" && value.subtitle.trim() ? value.subtitle : EMPTY_VIP_PLAN.subtitle,
    clinicalPurpose: asStringArray(value.clinicalPurpose),
    detailedCareRisks: Array.isArray(value.detailedCareRisks) ? value.detailedCareRisks.map(normalizeRiskItem) : [],
    behavioralInterventions: asStringArray(value.behavioralInterventions),
    environmentalSafetyGuides: asStringArray(value.environmentalSafetyGuides),
    emergencyProtocol: normalizeEmergencyProtocol(value.emergencyProtocol),
  };
}

function normalizeRiskItem(value: CareRiskItem): CareRiskItem {
  return {
    risk_factor: value.risk_factor || "위험 요소",
    trigger_condition: value.trigger_condition || "등록된 발생 조건이 없습니다.",
    prevention_guide: value.prevention_guide || "등록된 예방 방법이 없습니다.",
  };
}

function normalizeEmergencyProtocol(value: EmergencyProtocol | undefined): EmergencyProtocol {
  if (!value) return EMPTY_VIP_PLAN.emergencyProtocol;

  return {
    designated_hospital: value.designated_hospital || EMPTY_VIP_PLAN.emergencyProtocol.designated_hospital,
    first_action: value.first_action || EMPTY_VIP_PLAN.emergencyProtocol.first_action,
    crucial_info: value.crucial_info || EMPTY_VIP_PLAN.emergencyProtocol.crucial_info,
  };
}

function normalizeDaySchedule(value: DaySchedule): DaySchedule {
  return {
    day: value.day || "요일 미지정",
    tasks: Array.isArray(value.tasks) ? value.tasks.map(normalizeTask) : [],
  };
}

function normalizeTask(value: ScheduleTask): ScheduleTask {
  return {
    time: value.time || "시간 미지정",
    category: value.category || "일반",
    title: value.title || "돌봄 일정",
    detail: value.detail || "상세 내용이 없습니다.",
    reason: value.reason || "선정 이유가 없습니다.",
    priority: value.priority || "선택",
  };
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => String(item).trim()).filter(Boolean) : [];
}

function compareSchedulesNewestFirst(first: AiScheduleVersion, second: AiScheduleVersion) {
  return getTimestamp(second.approvedAt ?? second.createdAt) - getTimestamp(first.approvedAt ?? first.createdAt);
}

function compareResultsOldestFirst(first: UserResultApiResponse, second: UserResultApiResponse) {
  return getTimestamp(first.approved_at ?? first.created_at) - getTimestamp(second.approved_at ?? second.created_at);
}

function getRequestButtonLabel(
  surveyResponse: SurveyResponseApiResponse | undefined,
  aiRequest: AIRequestApiResponse | undefined,
  isRequesting: boolean
) {
  if (isRequesting) return "요청 중...";
  if (!surveyResponse) return "설문 응답 없음";
  if (!aiRequest) return "AI 스케줄 생성 요청";

  switch (aiRequest.status) {
    case "REQUESTED":
      return "관리자 승인 대기";
    case "APPROVED":
      return "AI 생성 · 최종 검토 중";
    case "REJECTED":
      return "요청 반려됨";
    case "COMPLETED":
      return "새 스케줄 생성 요청";
  }
}

function getRequestStatusDescription(
  surveyResponse: SurveyResponseApiResponse | undefined,
  aiRequest: AIRequestApiResponse | undefined
) {
  if (!surveyResponse) {
    return "이 환자에게 연결된 설문 응답이 없습니다.";
  }

  if (!aiRequest) {
    return "설문 작성이 완료되었습니다. AI 케어 스케줄 생성을 요청할 수 있습니다.";
  }

  switch (aiRequest.status) {
    case "REQUESTED":
      return "생성 요청이 접수됐으며 관리자 승인을 기다리고 있습니다.";
    case "APPROVED":
      return "관리자가 요청을 승인했습니다. AI 생성 또는 최종 검토가 진행 중입니다.";
    case "REJECTED":
      return "관리자가 요청을 반려했습니다.";
    case "COMPLETED":
      return "최종 승인이 완료되었습니다. 기존 결과를 열람하거나 새 버전을 요청할 수 있습니다.";
  }
}

function getAgeText(birthDate: string | null) {
  if (!birthDate) return "-";

  const birth = new Date(birthDate);
  if (Number.isNaN(birth.getTime())) return "-";

  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const birthdayPassed =
    today.getMonth() > birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() >= birth.getDate());

  if (!birthdayPassed) age -= 1;
  return `${Math.max(age, 0)}세`;
}

function formatApiDateTime(value: string | null) {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getTimestamp(value: string | null) {
  if (!value) return 0;

  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}
