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
  schedule_type_ids: string[];
  result: CareScheduleResult | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
};

type CareScheduleTypeId =
  | "comprehensive"
  | "cognitive"
  | "functional";

type CareScheduleTypeOption = {
  id: CareScheduleTypeId;
  title: string;
  subtitle: string;
  description: string;
  emphasis: string[];
  promptGuide: string;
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
  scheduleTypeIds: CareScheduleTypeId[];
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

type PageData = {
  patients: Patient[];
  schedules: AiScheduleVersion[];
  surveyResponses: SurveyResponseApiResponse[];
  aiRequests: AIRequestApiResponse[];
  isSurveyStateAvailable: boolean;
  isAiRequestStateAvailable: boolean;
  hasPartialFailure: boolean;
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

const careScheduleTypeOptions: CareScheduleTypeOption[] = [
  {
    id: "comprehensive",
    title: "기본 돌봄형",
    subtitle: "기본 돌봄 전체 반영",
    description:
      "식사, 위생, 수면, 이동, 복약 알림 등 기본 돌봄 요소와 환자별 주의사항을 전체적으로 반영합니다.",
    emphasis: ["식사", "위생", "수면", "이동", "복약 알림", "주의사항"],
    promptGuide:
      "기본 돌봄 요소와 환자별 주의사항을 균형 있게 반영한 케어 스케줄을 생성합니다.",
  },
  {
    id: "cognitive",
    title: "인지·정서 안정형",
    subtitle: "대화와 정서 안정 중심",
    description:
      "대화, 회상 활동, 음악 감상, TV·드라마·영화 시청 등 정서 안정과 인지 자극 활동을 강화합니다.",
    emphasis: ["대화", "회상 활동", "음악 감상", "정서 안정", "인지 활동"],
    promptGuide:
      "인지 상태와 정서 안정을 고려해 대화, 회상, 음악·영상 감상 등 정서·인지 활동을 포함합니다.",
  },
  {
    id: "functional",
    title: "기능 회복·활동 유지형",
    subtitle: "신체 기능 유지 중심",
    description:
      "보행, 관절 움직임, 근력 유지, 스트레칭, 실내 활동 등 신체 기능 유지와 회복을 돕는 활동을 포함합니다.",
    emphasis: ["보행", "관절 움직임", "근력 유지", "스트레칭", "실내 활동"],
    promptGuide:
      "환자의 보행, 관절 움직임, 근력 유지, 스트레칭 등 기능 유지 활동을 포함합니다.",
  },
];

export default function GuardianAiSchedulePage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [schedules, setSchedules] = useState<AiScheduleVersion[]>([]);
  const [surveyResponses, setSurveyResponses] = useState<SurveyResponseApiResponse[]>([]);
  const [aiRequests, setAiRequests] = useState<AIRequestApiResponse[]>([]);

  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [selectedVersionId, setSelectedVersionId] = useState("");
  const [selectedView, setSelectedView] = useState<ScheduleView>("weekly");
  const [isTypeModalOpen, setIsTypeModalOpen] = useState(false);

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

        const data = await fetchPageData();
        setPatients(data.patients);
        setSchedules(data.schedules);
        setSurveyResponses(data.surveyResponses);
        setAiRequests(data.aiRequests);
        setIsSurveyStateAvailable(data.isSurveyStateAvailable);
        setIsAiRequestStateAvailable(data.isAiRequestStateAvailable);
        setWarningMessage(
          data.hasPartialFailure
            ? "일부 승인 결과 또는 AI 요청 상태를 불러오지 못했습니다. 불러오지 못한 기능은 안전을 위해 비활성화합니다."
            : ""
        );

        const queryPatientId = new URLSearchParams(window.location.search).get("patientId");
        const initialPatientId =
          queryPatientId && data.patients.some((patient) => patient.id === queryPatientId)
            ? queryPatientId
            : "";

        const initialSchedule = data.schedules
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
    setRequestMessage("");
    setIsTypeModalOpen(false);

    const nextSchedule = schedules
      .filter((schedule) => schedule.patientId === patientId)
      .sort(compareSchedulesNewestFirst)[0];

    setSelectedVersionId(nextSchedule?.id ?? "");
  }

  function handleOpenRequestModal() {
    if (!canRequestSchedule) return;
    setRequestFeedback(null);
    setIsTypeModalOpen(true);
  }

  async function handleRequestSchedule(selectedTypeIds: CareScheduleTypeId[]) {
    if (!selectedPatient || !selectedSurveyResponse || !canRequestSchedule) return;

    try {
      setIsRequesting(true);
      setRequestFeedback(null);

      const createdRequest = await apiClient<AIRequestApiResponse>(
        `/api/ai-requests/from-response/${selectedSurveyResponse.id}`,
        {
          method: "POST",
          body: JSON.stringify({ schedule_type_ids: selectedTypeIds }), // 유형 배열 전달
        }
      );

      setAiRequests((current) => [
        createdRequest,
        ...current.filter((request) => request.id !== createdRequest.id),
      ]);
      setIsTypeModalOpen(false);
      setRequestFeedback({
        type: "success",
        message: `${selectedPatient.name} 환자의 AI 케어 스케줄 생성 요청이 접수되었습니다. 선택 유형: ${getScheduleTypeLabels(selectedTypeIds).join(", ")}`,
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

      const data = await fetchPageData();
      setPatients(data.patients);
      setSchedules(data.schedules);
      setSurveyResponses(data.surveyResponses);
      setAiRequests(data.aiRequests);
      setIsSurveyStateAvailable(data.isSurveyStateAvailable);
      setIsAiRequestStateAvailable(data.isAiRequestStateAvailable);

      const newestSchedule = data.schedules
        .filter((schedule) => schedule.patientId === selectedPatientId)
        .sort(compareSchedulesNewestFirst)[0];

      setSelectedVersionId(newestSchedule?.id ?? "");
      setWarningMessage(
        data.hasPartialFailure
          ? "일부 승인 결과 또는 AI 요청 상태를 갱신하지 못했습니다. 불러오지 못한 기능은 안전을 위해 비활성화합니다."
          : ""
      );
      setRequestMessage(
        data.hasPartialFailure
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
              onClick={handleOpenRequestModal}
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

      <AiScheduleTypeRequestModal
        isOpen={isTypeModalOpen}
        patientName={selectedPatient?.name ?? "선택 환자"}
        isSubmitting={isRequesting}
        onClose={() => setIsTypeModalOpen(false)}
        onSubmit={(selectedTypeIds) => {
          void handleRequestSchedule(selectedTypeIds);
        }}
      />
    </>
  );
}

function AiScheduleTypeRequestModal({
  isOpen,
  patientName,
  isSubmitting,
  onClose,
  onSubmit,
}: {
  isOpen: boolean;
  patientName: string;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (selectedTypeIds: CareScheduleTypeId[]) => void;
}) {
  const [selectedTypeIds, setSelectedTypeIds] 
    = useState<CareScheduleTypeId[]>(["comprehensive",]);

  const selectedOptions = careScheduleTypeOptions.filter((option) =>
    selectedTypeIds.includes(option.id)
  );

  useEffect(() => {
    if (isOpen) {
      setSelectedTypeIds([
        "comprehensive",
      ]);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  function toggleType(
    typeId: CareScheduleTypeId
  ) {
    if (
      typeId === "comprehensive"
    ) {
      return;
    }

    setSelectedTypeIds(
      (current) => {
        if (
          current.includes(typeId)
        ) {
          return current.filter(
            (item) =>
              item !== typeId
          );
        }

        return [
          ...current,
          typeId,
        ];
      }
    );
  }

  function handleSubmit() {
    if (selectedTypeIds.length === 0 || isSubmitting) return;
    onSubmit(selectedTypeIds);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-schedule-type-modal-title"
    >
      <button
        type="button"
        aria-label="AI 유형 선택 창 닫기"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <section className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-2xl">
        <header className="shrink-0 border-b border-[#ead7c8] px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600">
                AI Schedule Request
              </p>
              <h2 id="ai-schedule-type-modal-title" className="mt-2 text-xl font-bold text-blue-900">
                AI 케어 스케줄 유형 선택
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                {patientName} 환자에게는
                기본 돌봄형이 항상 적용됩니다.
                필요에 따라 인지·정서 안정형과
                기능 회복·활동 유지형을
                추가로 선택할 수 있습니다.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#ead7c8] bg-white px-3 py-1 text-lg leading-none text-slate-400 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
              aria-label="닫기"
            >
              ×
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <div className="grid gap-4 md:grid-cols-1">
            {careScheduleTypeOptions.map((option) => {
              const isSelected = selectedTypeIds.includes(option.id);

              const isRequired = option.id === "comprehensive";

              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => toggleType(option.id)}
                  aria-disabled={isRequired}
                  className={`rounded-2xl border p-5 text-left transition ${
                    isSelected
                      ? "border-[#1f3b2d] bg-emerald-50 shadow-sm"
                      : "border-[#ead7c8] bg-white hover:border-[#b85c3d] hover:bg-[#fffaf6]"
                    }
                  ${isRequired
                    ? "cursor-default"
                    : "cursor-pointer"}
                  `}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-900">{option.title}</h3>
                      <p className="mt-1 text-xs font-semibold text-emerald-700">{option.subtitle}</p>
                    </div>

                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                        isSelected
                          ? "border-[#1f3b2d] bg-[#1f3b2d] text-white"
                          : "border-[#ddcdbd] bg-white text-transparent"
                      }`}
                    >
                      ✓
                    </span>
                  </div>

                  <p className="mt-4 text-sm leading-6 text-slate-600">{option.description}</p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {option.emphasis.map((item) => (
                      <span
                        key={item}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          isSelected ? "bg-white text-emerald-700" : "bg-slate-50 text-slate-500"
                        }`}
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          <section className="mt-5 rounded-2xl border border-blue-100 bg-blue-50 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="font-bold text-blue-900">선택된 요청 방향</h3>
                <p className="mt-2 text-sm leading-6 text-blue-700">
                </p>
              </div>

              <span className="w-fit rounded-lg bg-white px-3 py-2 text-xs font-bold text-blue-600">
                {selectedTypeIds.length}개 선택
              </span>
            </div>

            {selectedOptions.length === 0 ? (
              <p className="mt-4 rounded-xl bg-white/70 px-4 py-3 text-sm font-semibold text-red-600">
                최소 1개 이상의 AI 유형을 선택해야 합니다.
              </p>
            ) : (
              <ul className="mt-4 space-y-2">
                {selectedOptions.map((option) => (
                  <li key={option.id} className="rounded-xl bg-white/70 px-4 py-3 text-sm leading-6 text-blue-900">
                    <span className="font-bold">{option.title}</span>
                    <span className="mx-2 text-blue-300">/</span>
                    {option.promptGuide}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <footer className="shrink-0 border-t border-[#ead7c8] bg-[#fffaf6] px-6 py-4">
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-5 text-slate-500">
              요청 후에는 관리자가 검토하고 최종 승인한 결과만 보호자 화면에 표시됩니다.
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-60"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={selectedTypeIds.length === 0 || isSubmitting}
                className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
              >
                {isSubmitting ? "요청 중" : "선택 유형으로 요청"}
              </button>
            </div>
          </div>
        </footer>
      </section>
    </div>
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
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-lg">{schedule.version}</p>
                      <SelectedTypeBadges typeIds={schedule.scheduleTypeIds} />
                    </div>
                    <StatusBadge />
                  </div>
                  <p className="mt-2 text-sm text-slate-500">생성 {formatApiDateTime(schedule.createdAt)}</p>
                  {schedule.approvedAt && (
                    <p className="mt-2 text-xs font-semibold text-emerald-600">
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
              <h2 className="text-lg font-bold">{schedule.version}</h2>
              <SelectedTypeBadges typeIds={schedule.scheduleTypeIds} />
              <StatusBadge />
            </div>
            <p className="mt-2 text-sm text-slate-500">생성일 {formatApiDateTime(schedule.createdAt)}</p>
            {schedule.approvedAt && (
              <p className="mt-2 text-xs font-semibold text-emerald-600">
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
          <WeeklySchedule
            key={schedule.id}
            schedule={schedule}
            displayContext={displayContext}
          />
        )}
      </div>
    </>
  );
}

const TYPE_TITLE_MAP: Record<CareScheduleTypeId, string> = {
  comprehensive: "기본 돌봄",
  cognitive: "인지·정서 안정",
  functional: "기능 회복·재활",
};

function buildVipPlanTitle(scheduleTypeIds: CareScheduleTypeId[]): string {
  if (scheduleTypeIds.length === 0 || scheduleTypeIds.length === 3) {
    return "프리미엄 종합 VIP 돌봄 계획";
  }
  const labels = scheduleTypeIds.map((id) => TYPE_TITLE_MAP[id]).join("·");
  return `${labels} 중심 VIP 돌봄 계획`;
}

function buildVipPlanSubtitle(scheduleTypeIds: CareScheduleTypeId[]): string {
  if (scheduleTypeIds.length === 0 || scheduleTypeIds.length === 3) {
    return "일상생활 전반과 신체·정서 건강을 아우르는 통합 돌봄 계획서";
  }
  const labels = scheduleTypeIds.map((id) => TYPE_TITLE_MAP[id]).join(", ");
  return `${labels}에 집중한 맞춤 돌봄 계획서`;
}

function VipCarePlan({ schedule }: { schedule: AiScheduleVersion }) {
  const vipPlan = schedule.vipPlan;
  const displayTitle = buildVipPlanTitle(schedule.scheduleTypeIds);
  const displaySubtitle = buildVipPlanSubtitle(schedule.scheduleTypeIds);

  return (
    <div className="space-y-5">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-slate-800">{displayTitle}</h2>
        <p className="mt-1 text-sm text-slate-400">{displaySubtitle}</p>
      </div>

      <SimpleListSection title="케어 목적" items={vipPlan.clinicalPurpose} ordered />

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

      <SimpleListSection title="행동 중재 가이드" items={vipPlan.behavioralInterventions} />
      <SimpleListSection title="환경 안전 가이드" items={vipPlan.environmentalSafetyGuides} />

      <section className="rounded-3xl border border-red-100 bg-red-50 p-5">
        <h3 className="font-bold text-red-700">응급 대응 프로토콜</h3>
        <div className="mt-4 grid gap-3 text-sm leading-6 text-slate-700 md:grid-cols-3">
          <InfoBox label="지정 병원" value={vipPlan.emergencyProtocol.designated_hospital} />
          <InfoBox label="최초 행동" value={vipPlan.emergencyProtocol.first_action} />
          <InfoBox label="핵심 전달 정보" value={vipPlan.emergencyProtocol.crucial_info} />
        </div>
      </section>
    </div>
  );
}

const KOREAN_DAY_NAMES = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];

function getTodayKoreanDayName(): string {
  return KOREAN_DAY_NAMES[new Date().getDay()];
}

function getPriorityStyle(priority: string): string {
  switch (priority) {
    case "필수":
      return "border-red-200 bg-red-50 text-red-600";
    case "권장":
      return "border-amber-200 bg-amber-50 text-amber-600";
    case "선택":
      return "border-slate-200 bg-slate-50 text-slate-500";
    default:
      return "border-blue-200 bg-blue-50 text-blue-600";
  }
}

function WeeklySchedule({
  schedule,
  displayContext,
}: {
  schedule: AiScheduleVersion;
  displayContext: ScheduleDisplayContext;
}) {
  const [expandedDays, setExpandedDays] = useState<Set<number>>(
    () => new Set(schedule.weeklySchedule.map((_, index) => index)),
  );
  const todayName = getTodayKoreanDayName();

  function toggleDay(index: number) {
    setExpandedDays((current) => {
      const next = new Set(current);

      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }

      return next;
    });
  }

  return (
    <div className="space-y-4">
      {schedule.weeklySchedule.length === 0 ? (
        <EmptySectionMessage />
      ) : (
        schedule.weeklySchedule.map((day, dayIndex) => {
          const isExpanded = expandedDays.has(dayIndex);
          const isToday = day.day === todayName;
          const contentId = `weekly-schedule-${schedule.id}-${dayIndex}`;

          return (
            <section
              key={`${day.day}-${dayIndex}`}
              className={`overflow-hidden rounded-3xl border bg-white ${
                isToday
                  ? "border-[#1f3b2d] ring-2 ring-[#1f3b2d]/20"
                  : "border-[#ead7c8]"
              }`}
            >
              <button
                type="button"
                aria-expanded={isExpanded}
                aria-controls={contentId}
                onClick={() => toggleDay(dayIndex)}
                className={`flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-[#fff4eb] ${
                  isToday ? "bg-[#1f3b2d]/5" : "bg-[#fffaf6]"
                } ${
                  isExpanded ? "border-b border-[#ead7c8]" : ""
                }`}
              >
                <span className="flex items-center gap-2 font-bold text-slate-800">
                  {day.day}
                  {isToday && (
                    <span className="rounded-full bg-[#1f3b2d] px-2 py-0.5 text-xs font-bold text-white">
                      오늘
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-3 text-xs font-semibold text-slate-500">
                  {day.tasks.length}개 일정
                  <span
                    aria-hidden="true"
                    className="inline-flex size-7 items-center justify-center rounded-full border border-[#dfc7b5] bg-white text-base text-[#1f3b2d]"
                  >
                    {isExpanded ? "−" : "+"}
                  </span>
                </span>
              </button>

              {isExpanded && (
                <div id={contentId} className="divide-y divide-[#f0e2d6]">
                  {day.tasks.map((task, index) => (
                    <article key={`${day.day}-${task.time}-${task.title}-${index}`} className="grid gap-4 px-5 py-4 lg:grid-cols-[120px_1fr_90px]">
                      <div>
                        <p className="font-bold text-[#1f3b2d]">{task.time}</p>
                        <p className="mt-1 text-xs font-semibold text-slate-400">{task.category}</p>
                      </div>

                      <div>
                        <h4 className="font-bold text-slate-800">{task.title}</h4>
                        <p className="mt-2 text-sm leading-6 text-slate-600">{task.detail}</p>
                        <p className="mt-2 text-xs leading-5 text-slate-400">근거: {task.reason}</p>
                        <DisplayContextInlineNote task={task} context={displayContext} />
                      </div>

                      <div className="flex items-start justify-end">
                        <span
                          className={`rounded-lg border px-3 py-1 text-xs font-bold ${getPriorityStyle(
                            task.priority,
                          )}`}
                        >
                          {task.priority || "권장"}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}


function SimpleListSection({
  title,
  items,
  ordered = false,
}: {
  title: string;
  items: string[];
  ordered?: boolean;
}) {
  const ListTag = ordered ? "ol" : "ul";

  return (
    <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white">
      <div className="border-b border-[#ead7c8] px-5 py-4">
        <h3 className="font-bold">{title}</h3>
      </div>
      {items.length === 0 ? (
        <EmptySectionMessage />
      ) : (
        <ListTag className={`${ordered ? "list-decimal" : "list-disc"} list-inside space-y-2 p-5 text-sm leading-6 text-slate-700`}>
          {items.map((item, index) => (
            <li key={`${item}-${index}`}>{item}</li>
          ))}
        </ListTag>
      )}
    </section>
  );
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-4">
      <p className="text-xs font-bold text-red-500">{label}</p>
      <p className="mt-2 text-sm leading-6 text-slate-700">{value}</p>
    </div>
  );
}

function EmptySectionMessage() {
  return <p className="p-5 text-sm text-slate-400">등록된 정보가 없습니다.</p>;
}

function StatusBadge() {
  return (
    <span className="rounded-lg border border-green-200 bg-green-50 px-2 py-1 text-xs font-bold text-green-600">
      승인됨
    </span>
  );
}

function SelectedTypeBadges({
  typeIds,
  className = "",
}: {
  typeIds: CareScheduleTypeId[];
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {getScheduleTypeLabels(typeIds).map((label) => (
        <span key={label} className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
          {label}
        </span>
      ))}
    </div>
  );
}

function DisplayContextInlineNote({
  task,
  context,
}: {
  task: ScheduleTask;
  context: ScheduleDisplayContext;
}) {
  const note = getTaskDisplayContextNote(task, context);
  if (!note) return null;

  return (
    <p className="mt-3 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-xs leading-5 text-blue-700">
      <span className="font-bold">보호자 참고:</span> {note}
    </p>
  );
}

async function fetchPageData(): Promise<PageData> {
  const [patientResult, resultRows, surveyResponseRows, aiRequestRows] = await Promise.allSettled([
    apiClient<PatientApiResponse[]>("/api/patients/"),
    apiClient<UserResultApiResponse[]>("/api/results/me"),
    apiClient<SurveyResponseApiResponse[]>("/api/survey-responses/me"),
    apiClient<AIRequestApiResponse[]>("/api/ai-requests/me"),
  ]);

  if (patientResult.status === "rejected") {
    throw new Error("Required guardian patient data failed to load.");
  }

  return {
    patients: patientResult.value.map(mapPatient),
    schedules: resultRows.status === "fulfilled" ? mapResultsToSchedules(resultRows.value) : [],
    surveyResponses: surveyResponseRows.status === "fulfilled" ? surveyResponseRows.value : [],
    aiRequests: aiRequestRows.status === "fulfilled" ? aiRequestRows.value : [],
    isSurveyStateAvailable: surveyResponseRows.status === "fulfilled",
    isAiRequestStateAvailable: aiRequestRows.status === "fulfilled",
    hasPartialFailure:
      resultRows.status === "rejected" ||
      surveyResponseRows.status === "rejected" ||
      aiRequestRows.status === "rejected",
  };
}

function mapPatient(row: PatientApiResponse): Patient {
  const profile = row.profile ?? {};

  return {
    id: row.id,
    name: row.name,
    age: getAgeLabel(row.birth_date),
    gender: formatGender(row.gender),
    condition: row.diagnosis || getProfileString(profile, ["diagnosis", "condition", "mainDisease"]) || "진단 정보 없음",
    displayContext: {
      foodPreference: getProfileString(profile, ["foodPreference", "mealPreference", "preferredFood"]),
      preferredActivities: getProfileString(profile, ["preferredActivities", "activityPreference"]),
      sleepPatternDetail: getProfileString(profile, ["sleepPatternDetail", "sleepPattern"]),
      communicationPreference: getProfileString(profile, ["communicationPreference", "communicationStyle"]),
      dailyRoutine: getProfileString(profile, ["dailyRoutine", "routine"]),
      guardianRequest: getProfileString(profile, ["guardianRequest", "request"]),
      specialNote: getProfileString(profile, ["specialNote", "memo", "note"]),
    },
  };
}

function mapResultsToSchedules(rows: UserResultApiResponse[]): AiScheduleVersion[] {
  const approvedRows = rows.filter((row) => row.result);
  const versionByResultId = new Map<string, number>();
  const versionCountByPatient = new Map<string, number>();

  [...approvedRows]
    .sort(
      (first, second) =>
        getTimestamp(first.approved_at ?? first.created_at) -
        getTimestamp(second.approved_at ?? second.created_at),
    )
    .forEach((row) => {
      const patientKey = row.patient_id ?? `unlinked:${row.survey_response_id}`;
      const version = (versionCountByPatient.get(patientKey) ?? 0) + 1;
      versionCountByPatient.set(patientKey, version);
      versionByResultId.set(row.id, version);
    });

  return approvedRows
    .map((row) => ({
      id: row.id,
      version: `v${versionByResultId.get(row.id) ?? 1}`,
      patientId: row.patient_id ?? "",
      patientName: row.patient_name,
      surveyResponseId: row.survey_response_id,
      aiReportId: row.ai_report_id,
      createdAt: row.created_at,
      approvedAt: row.approved_at,
      status: "승인됨" as const,
      scheduleTypeIds: (row.schedule_type_ids ?? []) as CareScheduleTypeId[],
      warning: RESULT_WARNING,
      vipPlan: row.result?.vipPlan ?? EMPTY_VIP_PLAN,
      weeklySchedule: row.result?.weeklySchedule ?? [],
    }))
    .sort(compareSchedulesNewestFirst);
}

function compareSchedulesNewestFirst(first: AiScheduleVersion, second: AiScheduleVersion) {
  return getTimestamp(second.createdAt) - getTimestamp(first.createdAt);
}

function getTimestamp(value: string | null | undefined) {
  if (!value) return 0;
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function getAgeLabel(birthDate: string | null) {
  if (!birthDate) return "나이 미등록";
  const birthYear = new Date(birthDate).getFullYear();
  if (Number.isNaN(birthYear)) return "나이 미등록";
  return `${new Date().getFullYear() - birthYear}세`;
}

function formatGender(gender: string | null) {
  if (!gender) return "성별 미등록";
  if (["M", "MALE", "남", "남성"].includes(gender.toUpperCase())) return "남성";
  if (["F", "FEMALE", "여", "여성"].includes(gender.toUpperCase())) return "여성";
  return gender;
}

function formatApiDateTime(value: string | null | undefined) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day} ${hour}:${minute}`;
}

function getProfileString(profile: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = profile[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (Array.isArray(value) && value.length > 0) return value.map(String).join(", ");
  }

  return "";
}

function getDisplayContextSummaryNotes(context: ScheduleDisplayContext): DisplayNote[] {
  return [
    { label: "식사 선호", value: context.foodPreference },
    { label: "선호 활동", value: context.preferredActivities },
    { label: "수면 패턴", value: context.sleepPatternDetail },
    { label: "소통 방식", value: context.communicationPreference },
    { label: "하루 루틴", value: context.dailyRoutine },
    { label: "보호자 요청", value: context.guardianRequest },
    { label: "특이사항", value: context.specialNote },
  ].filter((note) => note.value);
}

function getTaskDisplayContextNote(task: ScheduleTask, context: ScheduleDisplayContext) {
  const text = `${task.category} ${task.title} ${task.detail}`;

  if (/식사|간식|수분|섭취/.test(text) && context.foodPreference) return context.foodPreference;
  if (/활동|운동|산책|인지|정서|회상|음악/.test(text) && context.preferredActivities) return context.preferredActivities;
  if (/수면|취침|휴식/.test(text) && context.sleepPatternDetail) return context.sleepPatternDetail;
  if (/대화|소통|정서|인지/.test(text) && context.communicationPreference) return context.communicationPreference;
  if (/루틴|일과|일상/.test(text) && context.dailyRoutine) return context.dailyRoutine;

  return context.guardianRequest || context.specialNote;
}

function getRequestButtonLabel(
  surveyResponse: SurveyResponseApiResponse | undefined,
  aiRequest: AIRequestApiResponse | undefined,
  isRequesting: boolean
) {
  if (isRequesting) return "요청 중";
  if (!surveyResponse) return "설문 제출 필요";
  if (!aiRequest) return "AI 스케줄 생성 요청";

  switch (aiRequest.status) {
    case "REQUESTED":
      return "승인 대기 중";
    case "APPROVED":
      return "생성 · 검토 중";
    case "REJECTED":
      return "다시 요청 가능";
    case "COMPLETED":
      return "새 스케줄 요청";
  }
}

function getRequestStatusDescription(
  surveyResponse: SurveyResponseApiResponse | undefined,
  aiRequest: AIRequestApiResponse | undefined
) {
  if (!surveyResponse) return "제출된 설문이 없어 AI 생성을 요청할 수 없습니다.";
  if (!aiRequest) return "제출된 설문을 기준으로 AI 케어 스케줄 생성을 요청할 수 있습니다.";

  switch (aiRequest.status) {
    case "REQUESTED":
      return "AI 생성 요청이 접수되어 관리자 승인을 기다리고 있습니다.";
    case "APPROVED":
      return "관리자 승인 후 AI 생성 및 최종 검토가 진행 중입니다.";
    case "REJECTED":
      return "기존 요청이 반려되었습니다. 설문 상태를 확인한 뒤 다시 요청할 수 있습니다.";
    case "COMPLETED":
      return "최종 승인된 AI 케어 스케줄이 있습니다. 필요하면 새 요청을 접수할 수 있습니다.";
  }
}

function getScheduleTypeLabels(typeIds: CareScheduleTypeId[]) {
  return typeIds.map(
    (typeId) => careScheduleTypeOptions.find((option) => option.id === typeId)?.title ?? typeId
  );
}
