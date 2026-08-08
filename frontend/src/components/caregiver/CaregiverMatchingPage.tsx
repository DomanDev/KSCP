"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { apiClient } from "@/lib/apiClient";
import {
  useSearchParams,
} from "next/navigation";
import CaregiverReviewPanel from "@/components/caregiver/CaregiverReviewPanel";

import {
  getAvailableCaregiverReviews,
  type CaregiverReviewListResponse,
} from "@/lib/caregiverReviewApi";

type PageMode = "guardian" | "admin";

type PatientOption = {
  id: string;
  name: string;
  label: string;
  guardianName?: string | null;
};


type Caregiver = {
  id: string;
  user_id?: string | null;
  name: string;
  phone?: string | null;
  gender: string | null;
  birth_date: string | null;
  experience_years: number | null;
  introduction: string | null;
  services: unknown[];
  service_regions: unknown[];
  languages: unknown[];
  certifications: unknown[];
  preferred_work_types: unknown[];
  availability: Record<string, unknown>;
  base_hourly_rate: string | number | null;
  rating: string | number | null;
  review_count: number;
  status: string;
  profile?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

type Assignment = {
  id: string;
  patient_id: string;
  report_revision_id: string | null;
  guardian_id: string;
  caregiver_id: string;

  patient_name: string | null;
  guardian_name: string | null;
  caregiver_name: string | null;

  hourly_rate: string | number | null;
  start_date: string | null;
  end_date: string | null;

  status: string;
  memo: string | null;

  requested_by: string | null;
  approved_by: string | null;
  cancelled_by: string | null;

  caregiver_completion_requested_by:
    | string
    | null;

  guardian_completed_by:
    | string
    | null;

  requested_at: string;
  approved_at: string | null;
  cancelled_at: string | null;

  caregiver_completion_requested_at:
    | string
    | null;

  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

type GuardianPatientApiResponse = {
  id: string;
  name: string;
  birth_date: string | null;
  gender: string | null;
  diagnosis: string | null;
  cognitive_status: string | null;
};

type AdminPatientSummary = {
  id: string;
  name: string;
  age: number | null;
  gender: string | null;
  cognitive_status: string | null;
  guardian_name: string | null;
};

type ApprovedResultApiResponse = {
  id: string;
  patient_id: string | null;
  patient_name: string | null;
  survey_response_id: string;
  ai_report_id: string;
  result: Record<string, unknown> | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
};

type ActiveTab = "profile" | "reviews" | "assignment" | "edit";
type AvailabilityGrid = Record<string, number[]>;

const serviceBadgeStyle: Record<string, string> = {
  신체: "border-pink-200 bg-pink-50 text-pink-600",
  수면: "border-purple-200 bg-purple-50 text-purple-600",
  이동: "border-orange-200 bg-orange-50 text-orange-600",
  가사: "border-amber-200 bg-amber-50 text-amber-700",
  안전: "border-sky-200 bg-sky-50 text-sky-600",
  운동: "border-lime-200 bg-lime-50 text-lime-700",
  복약: "border-indigo-200 bg-indigo-50 text-indigo-600",
  인지: "border-teal-200 bg-teal-50 text-teal-600",
  정서: "border-green-200 bg-green-50 text-green-600",
};

const assignmentStatusLabel: Record<string, string> = {
  REQUESTED: "요청",
  ACCEPTED: "수락",
  REJECTED: "거절",
  ACTIVE: "진행",
  CANCELLED: "취소",
  COMPLETED: "완료",
};

const weekDays = ["월", "화", "수", "목", "금", "토", "일"];
const hours = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];

function getRequestErrorMessage(
  error: unknown,
  fallbackMessage: string
) {
  if (
    error instanceof Error &&
    error.message.trim()
  ) {
    return error.message;
  }

  return fallbackMessage;
}

export default function CaregiverMatchingPage({ mode }: { mode: PageMode }) {
  const isAdmin = mode === "admin";
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [caregivers, setCaregivers] = useState<Caregiver[]>([]);
  const [approvedResults, setApprovedResults] = useState<ApprovedResultApiResponse[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [selectedCaregiverId, setSelectedCaregiverId] = useState("");
  const [detailCaregiverId, setDetailCaregiverId] = useState("");
  const [hourlyRate, setHourlyRate] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [memo, setMemo] = useState("");
  const [
    showAssignmentValidation,
    setShowAssignmentValidation,
  ] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isWorking, setIsWorking] = useState(false);
  const [message, setMessage] = useState("");
  const searchParams =
    useSearchParams();

  const requestedPatientId =
    searchParams.get(
      "patientId"
    );
  const detailCaregiver = caregivers.find((caregiver) => caregiver.id === detailCaregiverId);
  const selectedApprovedResult = useMemo(() => {
    if (isAdmin || !selectedPatientId) {
      return undefined;
    }

    return approvedResults
      .filter(
        (result) =>
          result.patient_id === selectedPatientId
      )
      .sort(
        (first, second) =>
          getTimestamp(
            second.approved_at ??
              second.created_at
          ) -
          getTimestamp(
            first.approved_at ??
              first.created_at
          )
      )[0];
  }, [
    approvedResults,
    isAdmin,
    selectedPatientId,
  ]);
  const hasCompleteAssignmentPeriod =
    Boolean(startDate) &&
    Boolean(endDate);

  const hourlyRateNumber = Number(
    hourlyRate.replace(/,/g, "")
  );

  const hasValidHourlyRate =
    Number.isFinite(hourlyRateNumber) &&
    hourlyRateNumber > 0;

  const hasValidAssignmentPeriod =
    Boolean(startDate) &&
    Boolean(endDate) &&
    endDate >= startDate;

  const canAssign =
    !isAdmin &&
    Boolean(selectedPatientId) &&
    Boolean(selectedApprovedResult) &&
    Boolean(selectedCaregiverId) &&
    hasValidHourlyRate &&
    hasValidAssignmentPeriod &&
    !isWorking;

  const patientFieldError =
    showAssignmentValidation &&
    !selectedPatientId
      ? "환자를 선택해 주세요."
      : "";

  const caregiverFieldError =
    showAssignmentValidation &&
    !selectedCaregiverId
      ? "간병인을 선택해 주세요."
      : "";

  const hourlyRateFieldError =
    showAssignmentValidation &&
    !hasValidHourlyRate
      ? "0원보다 큰 값을 입력해 주세요."
      : "";

  const startDateFieldError =
    showAssignmentValidation &&
    !startDate
      ? "배정 시작일을 입력해 주세요."
      : "";

  const endDateFieldError =
    showAssignmentValidation &&
    !endDate
      ? "배정 종료일을 입력해 주세요."
      : showAssignmentValidation &&
          startDate &&
          endDate &&
          endDate < startDate
        ? "배정 종료일은 시작일과 같거나 이후여야 합니다."
        : "";

    const sortedAssignments = useMemo(
      () =>
        [...assignments].sort((a, b) =>
          (b.created_at || b.requested_at).localeCompare(a.created_at || a.requested_at)
        ),
      [assignments]
    );

  async function loadData() {
    try {
      setIsLoading(true);
      setMessage("");
      const [patientResult,caregiverResult, assignmentResult, approvedResult] = await Promise.all([
        isAdmin  ? fetchAdminPatients() : fetchGuardianPatients(),
        isAdmin
          ? apiClient<Caregiver[]>("/api/admin/caregivers?limit=100")
          : apiClient<Caregiver[]>("/api/caregivers/available?limit=100"),
        isAdmin
          ? apiClient<Assignment[]>("/api/admin/caregiver-assignments?limit=100")
          : apiClient<Assignment[]>("/api/caregivers/assignments/me?limit=100"),

        isAdmin
          ? Promise.resolve<ApprovedResultApiResponse[]>(
              []
            )
          : apiClient<ApprovedResultApiResponse[]>(
              "/api/results/me"
            ),
      ]);

      setPatients(patientResult);
      setCaregivers(caregiverResult);
      setAssignments(assignmentResult);
      setApprovedResults(approvedResult);
    } catch (error) {
      console.error(error);
      setMessage(
        isAdmin
          ? "관리자 간병인 배정 정보를 불러오지 못했습니다."
          : "간병인 배정 정보를 불러오지 못했습니다."
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
    // 최초 로딩만 수행합니다. 이후 새로고침 버튼/액션 후 reload로 갱신합니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (
      isAdmin ||
      !requestedPatientId ||
      selectedPatientId ||
      patients.length === 0
    ) {
      return;
    }

    const patientExists =
      patients.some(
        (patient) =>
          patient.id ===
          requestedPatientId
      );

    if (patientExists) {
      setSelectedPatientId(
        requestedPatientId
      );
    }
  }, [
    isAdmin,
    patients,
    requestedPatientId,
    selectedPatientId,
  ]);

  async function handleAssign() {
    if (isAdmin || isWorking) {
      return;
    }

    setShowAssignmentValidation(true);
    setMessage("");

    if (!canAssign || !selectedApprovedResult) {
      return;
    }

    try {
      setIsWorking(true);

      await apiClient(
        "/api/caregivers/assignments",
        {
          method: "POST",
          body: JSON.stringify({
            patient_id:
              selectedPatientId,

            report_revision_id:
              selectedApprovedResult.id,

            caregiver_id:
              selectedCaregiverId,

            hourly_rate:
              hourlyRateNumber,

            start_date:
              startDate,

            end_date:
              endDate,

            memo:
              memo.trim() || null,
          }),
        }
      );

      setStartDate("");
      setEndDate("");
      setMemo("");
      setShowAssignmentValidation(
        false
      );

      setMessage(
        "최종 승인된 AI 케어 스케줄을 기준으로 간병인 배정 요청을 보냈습니다."
      );

      await loadData();
    } catch (error) {
      console.error(error);

      setMessage(
        getRequestErrorMessage(
          error,
          "배정 요청을 처리하지 못했습니다."
        )
      );
    }
  }

  async function cancelAssignment(
    assignment: Assignment
  ) {
    if (isAdmin) {
      return;
    }

    try {
      setIsWorking(true);
      setMessage("");

      await apiClient(
        `/api/caregivers/assignments/${assignment.id}/cancel`,
        {
          method: "PATCH",
        }
      );

      await loadData();
    } catch (error) {
      console.error(error);

      setMessage(
        "배정 취소를 처리하지 못했습니다."
      );
    } finally {
      setIsWorking(false);
    }
  }

  return (
    <>
      {isAdmin && (
        <section className="mb-4 flex items-center justify-between rounded-lg border border-purple-200 bg-purple-50 px-4 py-3 text-sm text-slate-700">
          <span>
            <strong>관리자 뷰</strong>
            {" · "}
            간병인 프로필을 조회·관리할 수
            있습니다. 배정 상태 확인과 강제
            취소는 배정 관리 화면에서
            처리합니다.
          </span>
          <Link
            href="/dashboard/assignments"
            className="rounded-md bg-[#b85c3d] px-3 py-2 text-xs font-semibold text-white"
          >
            배정 관리로 이동
          </Link>
        </section>
      )}

      {!isAdmin && (
        <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-2xl text-[#b85c3d]">♡</span>
                <h1 className="text-2xl font-bold text-blue-900">간병인 배정</h1>
              </div>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                환자와 간병인을 선택하고 시급을 입력해 배정 요청을 생성합니다.
                간병인의 자세한 정보는 아래 목록의 상세보기 버튼에서 확인할 수 있습니다.
              </p>
            </div>

            <Link
              href="/guardian/patients"
              className="w-fit whitespace-nowrap rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
            >
              환자 관리로 이동
            </Link>
          </div>
        </header>
      )}

      {!isAdmin && (
        
      <section className="mb-4 rounded-lg border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h1 className="text-xl font-bold text-slate-900">
            간병인 배정
          </h1>
        </div>

        {/* 필수 배정 정보 */}
        <div className="grid gap-4 px-5 pt-5 md:grid-cols-2 xl:grid-cols-[minmax(180px,1fr)_minmax(260px,1.4fr)_minmax(150px,0.8fr)_minmax(170px,0.9fr)_minmax(170px,0.9fr)]">
          <label className="block min-w-0">
            <span className="mb-2 block text-left text-xs font-semibold text-slate-600">
              &nbsp;환자 선택
              <span className="ml-1 text-red-500">
                *
              </span>
            </span>

            <SelectBox
              value={selectedPatientId}
              onChange={(value) => {
                setSelectedPatientId(
                  value
                );

                if (
                  showAssignmentValidation
                ) {
                  setMessage("");
                }
              }}
              placeholder="환자 선택"
              options={patients.map(
                (patient) => ({
                  value: patient.id,
                  label: patient.label,
                })
              )}
            />

            {patientFieldError && (
              <p className="mt-1.5 text-xs font-medium text-red-500">
                &nbsp;{patientFieldError}
              </p>
            )}
          </label>

          <label className="block min-w-0">
            <span className="mb-2 block text-left text-xs font-semibold text-slate-600">
              &nbsp;간병인 선택
              <span className="ml-1 text-red-500">
                *
              </span>
            </span>

            <SelectBox
              value={selectedCaregiverId}
              onChange={(value) => {
                setSelectedCaregiverId(
                  value
                );

                const caregiver =
                  caregivers.find(
                    (item) =>
                      item.id === value
                  );

                if (caregiver) {
                  setHourlyRate(
                    formatNumber(
                      toNumber(
                        caregiver
                          .base_hourly_rate
                      )
                    )
                  );
                } else {
                  setHourlyRate("");
                }

                if (
                  showAssignmentValidation
                ) {
                  setMessage("");
                }
              }}
              placeholder="간병인 선택"
              options={caregivers.map(
                (caregiver) => ({
                  value: caregiver.id,
                  label: `${caregiver.name} (기본 시급: ${formatWon(
                    caregiver
                      .base_hourly_rate
                  )})`,
                })
              )}
            />

            {caregiverFieldError && (
              <p className="mt-1.5 text-xs font-medium text-red-500">
                &nbsp;{caregiverFieldError}
              </p>
            )}
          </label>

          <label className="block min-w-0">
            <span className="mb-2 block text-left text-xs font-semibold text-slate-600">
              &nbsp;요청 시급
              <span className="ml-1 text-red-500">
                *
              </span>
            </span>

            <input
              value={hourlyRate}
              inputMode="numeric"
              aria-invalid={
                Boolean(
                  hourlyRateFieldError
                )
              }
              onChange={(event) =>
                setHourlyRate(
                  formatNumber(
                    event.target.value
                      .replace(
                        /\D/g,
                        ""
                      )
                  )
                )
              }
              placeholder="시급(원)"
              className={`w-full min-w-0 rounded-md border bg-white px-3 py-2 text-sm outline-none focus:ring-2 ${
                hourlyRateFieldError
                  ? "border-red-300 focus:border-red-500 focus:ring-red-100"
                  : "border-[#ddcdbd] focus:border-[#b85c3d] focus:ring-[#b85c3d]/15"
              }`}
            />

            {hourlyRateFieldError && (
              <p className="mt-1.5 text-xs font-medium text-red-500">
                &nbsp;{hourlyRateFieldError}
              </p>
            )}
          </label>

          <label className="block min-w-0">
            <span className="mb-2 block text-left text-xs font-semibold text-slate-600">
              &nbsp;배정 시작일
              <span className="ml-1 text-red-500">
                *
              </span>
            </span>

            <input
              type="date"
              value={startDate}
              required
              aria-invalid={
                Boolean(
                  startDateFieldError
                )
              }
              onChange={(event) => {
                const nextStartDate =
                  event.target.value;

                setStartDate(
                  nextStartDate
                );

                if (
                  endDate &&
                  nextStartDate &&
                  endDate < nextStartDate
                ) {
                  setEndDate("");
                }
              }}
              className={`w-full min-w-0 rounded-md border bg-white px-3 py-2 text-sm outline-none focus:ring-2 ${
                startDateFieldError
                  ? "border-red-300 focus:border-red-500 focus:ring-red-100"
                  : "border-[#ddcdbd] focus:border-[#b85c3d] focus:ring-[#b85c3d]/15"
              }`}
            />

            {startDateFieldError && (
              <p className="mt-1.5 text-xs font-medium text-red-500">
                &nbsp;{startDateFieldError}
              </p>
            )}
          </label>

          <label className="block min-w-0">
            <span className="mb-2 block text-left text-xs font-semibold text-slate-600">
              &nbsp;배정 종료일
              <span className="ml-1 text-red-500">
                *
              </span>
            </span>

            <input
              type="date"
              value={endDate}
              min={
                startDate || undefined
              }
              required
              aria-invalid={
                Boolean(
                  endDateFieldError
                )
              }
              onChange={(event) =>
                setEndDate(
                  event.target.value
                )
              }
              className={`w-full min-w-0 rounded-md border bg-white px-3 py-2 text-sm outline-none focus:ring-2 ${
                endDateFieldError
                  ? "border-red-300 focus:border-red-500 focus:ring-red-100"
                  : "border-[#ddcdbd] focus:border-[#b85c3d] focus:ring-[#b85c3d]/15"
              }`}
            />

            {endDateFieldError && (
              <p className="mt-1.5 text-xs font-medium text-red-500">
                &nbsp;{endDateFieldError}
              </p>
            )}
          </label>
        </div>

        {/* 선택 환자의 AI 케어 스케줄 상태 */}
        <div className="px-5 pt-4">
          {!selectedPatientId ? (
            <p className="rounded-md border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-500">
              간병인 요청을 생성할
              환자를 선택해 주세요.
            </p>
          ) : selectedApprovedResult ? (
            <p className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700">
              이 환자의 가장 최근 최종
              승인 AI 케어 스케줄을
              기준으로 배정 요청이
              생성됩니다.
            </p>
          ) : (
            <p className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-600">
              이 환자는 최종 승인된 AI
              케어 스케줄이 없어 간병인
              요청을 생성할 수 없습니다.
            </p>
          )}
        </div>

        {/* 선택 메모 및 최종 요청 */}
        <div className="grid gap-3 px-5 pb-5 pt-4 md:grid-cols-[minmax(0,1fr)_160px]">
          <label className="block min-w-0">
            <span className="mb-2 block text-left text-xs font-semibold text-slate-600">
              전달 메모
            </span>

            <input
              value={memo}
              onChange={(event) =>
                setMemo(
                  event.target.value
                )
              }
              placeholder="간병인에게 전달할 내용을 입력해 주세요."
              className="w-full min-w-0 rounded-md border border-[#ddcdbd] bg-white px-3 py-2 text-sm outline-none focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            />
          </label>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() =>
                void handleAssign()
              }
              disabled={isWorking}
              className="min-h-10 w-full whitespace-nowrap rounded-md bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              {isWorking
                ? "요청 중..."
                : "배정 요청"}
            </button>
          </div>
        </div>
      </section>
    )}

      {message && (
        <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700">
          {message}
        </div>
      )}

      <section className="mb-4 rounded-lg border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-900">
              {isAdmin
              ? "간병인 목록"
              : "신청 가능한 간병인"}
          </h2>
        </div>

        <div className="overflow-x-auto p-5">
          <table className="w-full min-w-[920px] text-center text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-3 font-semibold">이름</th>
                <th className="px-3 py-3 font-semibold">서비스</th>
                <th className="px-3 py-3 font-semibold">지역</th>
                <th className="px-3 py-3 font-semibold">시급</th>
                <th className="px-3 py-3 font-semibold">평점</th>
                <th className="px-3 py-3 font-semibold">상세</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0e2d6]">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-3 py-10 text-center text-slate-500">
                    간병인 목록을 불러오는 중입니다.
                  </td>
                </tr>
              ) : caregivers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-10 text-center text-slate-500">
                    표시할 간병인이 없습니다.
                  </td>
                </tr>
              ) : (
                caregivers.map((caregiver) => (
                  <tr
                    key={caregiver.id}
                    className={selectedCaregiverId === caregiver.id ? "bg-blue-50" : "bg-white"}
                  >
                    <td className="px-3 py-4 font-semibold text-slate-800">
                      {caregiver.name}
                    </td>
                    <td className="px-3 py-4">
                      <div className="flex justify-center">
                        <BadgeList values={caregiver.services} />
                      </div>
                    </td>
                    <td className="px-3 py-4 text-slate-600">
                      {stringList(caregiver.service_regions).join(", ") || "-"}
                    </td>
                    <td className="px-3 py-4 font-semibold text-slate-700">
                      {formatWon(caregiver.base_hourly_rate)}
                    </td>
                    <td className="px-3 py-4">
                      {caregiver.review_count >
                        0 &&
                      caregiver.rating !== null ? (
                        <div className="flex items-center justify-center gap-2">
                          <span className="text-amber-400">
                            ★
                          </span>

                          <span className="font-bold text-slate-800">
                            {Number(
                              caregiver.rating
                            ).toFixed(1)}
                          </span>

                          <span className="text-slate-400">
                            리뷰{" "}
                            {caregiver.review_count}개
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">
                          리뷰 없음
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-4 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setDetailCaregiverId(
                            caregiver.id
                          )
                        }
                        className="whitespace-nowrap rounded-md border border-[#ddcdbd] bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:bg-[#fff8f3] hover:text-[#b85c3d]"
                      >
                        상세
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-lg border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-900">배정 요청 현황</h2>
        </div>  

        <div className="overflow-x-auto p-5">
          <table className="w-full min-w-[840px] text-center text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-3 font-semibold">환자</th>
                <th className="px-3 py-3 font-semibold">간병인</th>
                <th className="px-3 py-3 font-semibold">상태</th>
                <th className="px-3 py-3 font-semibold">배정 기간</th>
                <th className="px-3 py-3 font-semibold">시급</th>
                <th className="px-3 py-3 font-semibold">메모</th>
                <th className="px-3 py-3 font-semibold">액션</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0e2d6]">
              {sortedAssignments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-10 text-center text-slate-500">
                    아직 배정 내역이 없습니다.
                  </td>
                </tr>
              ) : (
                sortedAssignments.map((assignment) => (
                  <tr key={assignment.id} className="bg-white">
                    <td className="px-3 py-4 font-semibold text-slate-800">
                      {assignment.patient_name ?? patientNameById(patients, assignment.patient_id)}
                    </td>
                    <td className="px-3 py-4 text-slate-700">
                      {assignment.caregiver_name ?? caregiverNameById(caregivers, assignment.caregiver_id)}
                    </td>
                    <td className="px-3 py-4">
                      <StatusBadge
                        status={
                          assignment.status
                        }
                        completionRequestedAt={
                          assignment
                            .caregiver_completion_requested_at
                        }
                      />
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-slate-600">
                      {formatAssignmentPeriod(
                        assignment.start_date,
                        assignment.end_date
                      )}
                    </td>
                    <td className="px-3 py-4 font-semibold text-slate-700">
                      {formatWon(assignment.hourly_rate)}
                    </td>
                    <td className="max-w-xs truncate px-3 py-4 text-slate-600">
                      {assignment.memo || "-"}
                    </td>
                    <td className="px-3 py-4">
                      {isAdmin ? (
                        <Link
                          href="/dashboard/assignments"
                          className="inline-flex whitespace-nowrap rounded-md border border-[#ddcdbd] bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                        >
                          배정 관리
                        </Link>
                      ) : (
                        assignment.status ===
                          "REQUESTED" ||
                        assignment.status ===
                          "ACCEPTED" ? (
                          <button
                            type="button"
                            onClick={() =>
                              void cancelAssignment(
                                assignment
                              )
                            }
                            disabled={isWorking}
                            className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            요청 취소
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">
                            변경 불가
                          </span>
                        )
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {detailCaregiver && (
        <CaregiverDetailModal
          caregiver={detailCaregiver}
          mode={mode}
          isWorking={isWorking}
          onClose={() =>
            setDetailCaregiverId("")
          }
          onSaved={async () => {
            await loadData();

            setMessage(
              "간병인 정보가 수정되었습니다."
            );
          }}
        />
      )}
    </>
  );
}

async function fetchGuardianPatients(): Promise<PatientOption[]> {
  const patients = await apiClient<GuardianPatientApiResponse[]>("/api/patients/");
  return patients.map((patient) => ({
    id: patient.id,
    name: patient.name,
    label: `${patient.name} · ${patient.gender ?? "-"} · ${
      patient.cognitive_status ?? patient.diagnosis ?? "상태 미입력"
    }`,
  }));
}

async function fetchAdminPatients(): Promise<PatientOption[]> {
  const patients = await apiClient<AdminPatientSummary[]>("/api/admin/patients?limit=100");
  return patients.map((patient) => ({
    id: patient.id,
    name: patient.name,
    guardianName: patient.guardian_name,
    label: `${patient.name} · ${patient.gender ?? "-"}${
      patient.age !== null ? `/${patient.age}세` : ""
    } · 보호자 ${patient.guardian_name ?? "-"}`,
  }));
}

function CaregiverDetailModal({
  caregiver,
  mode,
  isWorking,
  onClose,
  onSaved,
}: {
  caregiver: Caregiver;
  mode: PageMode;
  isWorking: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const isAdmin = mode === "admin";
  const [activeTab, setActiveTab] = useState<ActiveTab>("profile");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="presentation"
    >
      <button
        type="button"
        aria-label="간병인 상세 팝업 닫기"
        onClick={onClose}
        className="absolute inset-0 z-0 h-full w-full cursor-default"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="caregiver-detail-title"
        className="relative z-10 flex max-h-[90vh] w-full max-w-[760px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#ead7c8] px-6">
          <h2
            id="caregiver-detail-title"
            className="font-bold text-slate-800"
          >
            간병인 상세 정보
          </h2>

          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex h-9 w-9 items-center justify-center rounded-full text-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            ×
          </button>
        </header>

        <section className="shrink-0 bg-emerald-50 px-6 py-6">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-3xl text-white">
              ♙
            </div>

            <div>
              <h3 className="text-2xl font-bold text-slate-900">
                {caregiver.name}
              </h3>

              <div className="mt-2 flex items-center gap-2 text-sm">
                <span className="text-yellow-400">
                  {renderStars(
                    toNumber(caregiver.rating)
                  )}
                </span>

                {caregiver.review_count >
                    0 &&
                  caregiver.rating !== null ? (
                    <>
                      <span className="text-yellow-400">
                        {renderStars(
                          toNumber(
                            caregiver.rating
                          )
                        )}
                      </span>

                      <span className="font-semibold text-slate-700">
                        {Number(
                          caregiver.rating
                        ).toFixed(1)}
                      </span>

                      <span className="text-slate-500">
                        리뷰{" "}
                        {caregiver.review_count}개
                      </span>
                    </>
                  ) : (
                    <span className="text-slate-500">
                      아직 작성된 리뷰가 없습니다.
                    </span>
                  )}
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-3">
            <StatBox
              label="기본 시급(원)"
              value={formatWon(
                caregiver.base_hourly_rate
              )}
            />

            <StatBox
              label="서비스 수"
              value={`${caregiver.services.length}`}
            />

            <StatBox
              label="리뷰 수"
              value={`${caregiver.review_count}`}
            />
          </div>
        </section>

        <nav className="flex shrink-0 gap-6 border-b border-[#ead7c8] px-6">
          <DrawerTab
            active={activeTab === "profile"}
            onClick={() =>
              setActiveTab("profile")
            }
          >
            프로필
          </DrawerTab>
          {!isAdmin && (
            <DrawerTab
              active={
                activeTab ===
                "reviews"
              }
              onClick={() =>
                setActiveTab(
                  "reviews"
                )
              }
            >
              리뷰
              {caregiver.review_count >
                0
                ? ` (${caregiver.review_count})`
                : ""}
            </DrawerTab>
          )}

          <DrawerTab
            active={activeTab === "assignment"}
            onClick={() =>
              setActiveTab("assignment")
            }
          >
            배정
          </DrawerTab>

          {isAdmin && (
            <DrawerTab
              active={activeTab === "edit"}
              onClick={() =>
                setActiveTab("edit")
              }
            >
              편집
            </DrawerTab>
          )}
        </nav>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {activeTab === "profile" && (
            <CaregiverProfile
              caregiver={caregiver}
              isAdmin={isAdmin}
            />
          )}

          {activeTab ===
            "reviews" &&
            !isAdmin && (
              <CaregiverReviewsTab
                caregiverId={
                  caregiver.id
                }
              />
          )}

          {activeTab === "assignment" && (
            <CaregiverAssignmentInfo
              caregiver={caregiver}
            />
          )}

          {activeTab === "edit" &&
            isAdmin && (
              <CaregiverEditForm
                caregiver={caregiver}
                isWorking={isWorking}
                onSaved={onSaved}
              />
            )}
        </div>

        <footer className="shrink-0 border-t border-[#ead7c8] bg-white px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-md bg-[#1f3b2d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#162c21]"
          >
            닫기
          </button>
        </footer>
      </section>
    </div>
  );
}

function CaregiverProfile({ caregiver, isAdmin }: { caregiver: Caregiver; isAdmin: boolean }) {
  const availabilityGrid = normalizeAvailability(caregiver.availability);

  return (
    <div className="space-y-5">
      <DetailCard title="자기소개">
        <p className="text-sm leading-6 text-slate-600">
          {caregiver.introduction || "등록된 자기소개가 없습니다."}
        </p>
      </DetailCard>

      <DetailCard title="서비스">
        <BadgeList values={caregiver.services} />
      </DetailCard>

      <div className="grid gap-4 md:grid-cols-2">
        <DetailCard title="서비스 가능 지역">
          <SimpleTagList values={caregiver.service_regions} tone="blue" />
        </DetailCard>
        <DetailCard title="언어">
          <SimpleTagList values={caregiver.languages} tone="purple" />
        </DetailCard>
      </div>

      <DetailCard title="가능 요일 · 시간대">
        <AvailabilityTable availability={availabilityGrid} />
        <p className="mt-3 text-xs text-slate-400">
          실제 방문 일정 확정은 추후 스케줄 기능에서 관리하고, 여기서는 간병인의 기본 가능 시간대를 참고용으로 표시합니다.
        </p>
      </DetailCard>

      <DetailCard title="보유 자격">
        <SimpleTagList values={caregiver.certifications} tone="slate" />
      </DetailCard>

      {isAdmin && (
        <DetailCard title="연락처">
          <div className="space-y-3 text-sm text-slate-600">
            <DetailRow label="이메일" value="-" />
            <DetailRow label="연락처" value={caregiver.phone || "-"} />
          </div>
          <p className="mt-3 text-xs text-slate-400">
            이메일은 현재 caregiver 응답에 포함되어 있지 않아 표시하지 않습니다.
          </p>
        </DetailCard>
      )}
    </div>
  );
}

function CaregiverAssignmentInfo({ caregiver }: { caregiver: Caregiver }) {
  return (
    <div className="space-y-5">
      <DetailCard title="배정 진행 방식">
        <div className="space-y-2 text-sm leading-6 text-slate-600">
          <p>
            · 보호자가 환자와 간병인을
            선택해 배정 요청을 생성합니다.
          </p>

          <p>
            · 간병인이 요청을 수락한 뒤
            배정 기간에 맞춰 돌봄을
            시작합니다.
          </p>

          <p>
            · 배정 종료 후 간병인이 돌봄
            완료를 요청하고, 보호자가
            리뷰를 작성해 최종 완료합니다.
          </p>

          <p>
            · 관리자는 배정 상태를 임의로
            완료 처리하지 않으며, 운영상
            필요한 배정 관리는 전용 배정
            관리 화면에서 수행합니다.
          </p>
        </div>
      </DetailCard>

      <DetailCard title="간병인 요약">
        <div className="space-y-3 text-sm text-slate-600">
          <DetailRow label="이름" value={caregiver.name} />
          <DetailRow label="연락처" value={caregiver.phone ?? "관리자 전용 또는 미등록"} />
          <DetailRow label="시급" value={formatWon(caregiver.base_hourly_rate)} />
          <DetailRow label="경력" value={caregiver.experience_years !== null ? `${caregiver.experience_years}년` : "-"} />
          <DetailRow label="지역" value={stringList(caregiver.service_regions).join(", ") || "-"} />
        </div>
      </DetailCard>
    </div>
  );
}

function CaregiverEditForm({
  caregiver,
  isWorking,
  onSaved,
}: {
  caregiver: Caregiver;
  isWorking: boolean;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(caregiver.name);
  const [phone, setPhone] = useState(caregiver.phone ?? "");
  const [introduction, setIntroduction] = useState(caregiver.introduction ?? "");
  const [services, setServices] = useState(stringList(caregiver.services).join(", "));
  const [regions, setRegions] = useState(stringList(caregiver.service_regions).join(", "));
  const [languages, setLanguages] = useState(stringList(caregiver.languages).join(", "));
  const [hourlyRate, setHourlyRate] = useState(formatNumber(toNumber(caregiver.base_hourly_rate)));
  const [status, setStatus] = useState(caregiver.status);
  const [availability, setAvailability] = useState<AvailabilityGrid>(
    normalizeAvailability(caregiver.availability)
  );
  const [message, setMessage] = useState("");

  async function save() {
    try {
      setMessage("");
      await apiClient(`/api/admin/caregivers/${caregiver.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name,
          phone: phone || null,
          introduction,
          services: splitTags(services),
          service_regions: splitTags(regions),
          languages: splitTags(languages),
          base_hourly_rate: Number(hourlyRate.replace(/,/g, "")),
          status,
          availability,
        }),
      });
      await onSaved();
    } catch (error) {
      console.error(error);
      setMessage("간병인 정보를 저장하지 못했습니다.");
    }
  }

  return (
    <div className="space-y-5">
      <DetailCard title="프로필 편집">
        <div className="space-y-4">
          <TextInput label="이름" value={name} onChange={setName} />
          <TextInput label="연락처" value={phone} onChange={setPhone} />
          <label className="block">
            <span className="text-sm font-semibold text-slate-600">자기소개</span>
            <textarea
              value={introduction}
              onChange={(event) => setIntroduction(event.target.value)}
              rows={4}
              className="mt-2 w-full rounded-md border border-[#ddcdbd] px-3 py-2 text-sm outline-none focus:border-[#b85c3d]"
            />
          </label>
          <TextInput label="제공 서비스" value={services} onChange={setServices} />
          <TextInput label="서비스 가능 지역" value={regions} onChange={setRegions} />
          <TextInput label="언어" value={languages} onChange={setLanguages} />
          <TextInput
            label="기본 시급(원)"
            value={hourlyRate}
            onChange={(value) => setHourlyRate(formatNumber(value.replace(/\D/g, "")))}
          />
          <label className="block">
            <span className="text-sm font-semibold text-slate-600">상태</span>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="mt-2 w-full rounded-md border border-[#ddcdbd] px-3 py-2 text-sm outline-none focus:border-[#b85c3d]"
            >
              <option value="ACTIVE">활성</option>
              <option value="INACTIVE">비활성</option>
              <option value="SUSPENDED">정지</option>
            </select>
          </label>

          <section>
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-slate-600">가능 요일 · 시간대</span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setAvailability(applyAvailabilityPreset("weekday_day"))}
                  className="rounded-md border border-[#ddcdbd] px-2 py-1 text-xs font-semibold text-slate-600"
                >
                  평일 09-17시
                </button>
                <button
                  type="button"
                  onClick={() => setAvailability(applyAvailabilityPreset("weekday_morning"))}
                  className="rounded-md border border-[#ddcdbd] px-2 py-1 text-xs font-semibold text-slate-600"
                >
                  평일 오전
                </button>
                <button
                  type="button"
                  onClick={() => setAvailability(applyAvailabilityPreset("all_day"))}
                  className="rounded-md border border-[#ddcdbd] px-2 py-1 text-xs font-semibold text-slate-600"
                >
                  전 요일
                </button>
                <button
                  type="button"
                  onClick={() => setAvailability(emptyAvailability())}
                  className="rounded-md border border-[#ddcdbd] px-2 py-1 text-xs font-semibold text-slate-600"
                >
                  전체 지우기
                </button>
              </div>
            </div>
            <EditableAvailabilityTable
              availability={availability}
              onToggle={(day, hour) =>
                setAvailability((current) => toggleAvailabilityHour(current, day, hour))
              }
            />
          </section>

          {message && <p className="text-sm font-semibold text-red-600">{message}</p>}

          <button
            type="button"
            disabled={isWorking}
            onClick={() => void save()}
            className="rounded-md bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            저장
          </button>
        </div>
      </DetailCard>
    </div>
  );
}

function SelectBox({
  value,
  onChange,
  placeholder,
  options,
}: {
  value: string;
  onChange: (
    value: string
  ) => void;
  placeholder: string;
  options: {
    value: string;
    label: string;
  }[];
}) {
  return (
    <select
      value={value}
      onChange={(event) =>
        onChange(
          event.target.value
        )
      }
      className="w-full min-w-0 rounded-md border border-[#ddcdbd] bg-white px-3 py-2 text-sm outline-none focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
    >
      <option value="">
        {placeholder}
      </option>

      {options.map((option) => (
        <option
          key={option.value}
          value={option.value}
        >
          {option.label}
        </option>
      ))}
    </select>
  );
}

function DetailCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-[#ead7c8] bg-white">
      <div className="border-b border-[#ead7c8] px-4 py-3">
        <h3 className="font-bold text-slate-800">{title}</h3>
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

function DrawerTab({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`border-b-2 py-4 text-sm font-bold transition ${
        active ? "border-[#1f3b2d] text-[#1f3b2d]" : "border-transparent text-slate-500 hover:text-[#b85c3d]"
      }`}
    >
      {children}
    </button>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[#ead7c8] bg-white px-3 py-3 text-center">
      <p className="text-xs font-semibold text-slate-400">{label}</p>
      <p className="mt-2 font-bold text-emerald-600">{value}</p>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-[#f0e2d6] pb-2">
      <span className="text-slate-400">{label}</span>
      <span className="text-right font-semibold text-slate-700">{value}</span>
    </div>
  );
}

function TextInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-slate-600">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-md border border-[#ddcdbd] px-3 py-2 text-sm outline-none focus:border-[#b85c3d]"
      />
    </label>
  );
}

function BadgeList({ values }: { values: unknown[] }) {
  const list = stringList(values);
  if (list.length === 0) {
    return <span className="text-slate-400">-</span>;
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {list.map((service) => (
        <span
          key={service}
          className={`rounded-md border px-2 py-1 text-xs font-semibold ${
            serviceBadgeStyle[service] ?? "border-slate-200 bg-slate-50 text-slate-600"
          }`}
        >
          {serviceIcon(service)} {service}
        </span>
      ))}
    </div>
  );
}

function SimpleTagList({ values, tone }: { values: unknown[]; tone: "blue" | "purple" | "slate" }) {
  const list = stringList(values);
  const toneClass = {
    blue: "border-blue-200 bg-blue-50 text-blue-600",
    purple: "border-purple-200 bg-purple-50 text-purple-600",
    slate: "border-slate-200 bg-slate-50 text-slate-600",
  }[tone];

  if (list.length === 0) {
    return <span className="text-slate-400">-</span>;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {list.map((item) => (
        <span key={item} className={`rounded-md border px-2 py-1 text-xs font-semibold ${toneClass}`}>
          {item}
        </span>
      ))}
    </div>
  );
}

function AvailabilityTable({ availability }: { availability: AvailabilityGrid }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] border-collapse text-center text-xs">
        <thead>
          <tr>
            <th className="w-12 border border-slate-100 bg-white px-2 py-2 text-slate-600">요일</th>
            {hours.map((hour) => (
              <th key={hour} className="border border-slate-100 bg-white px-2 py-2 text-slate-500">
                {hour}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weekDays.map((day) => (
            <tr key={day}>
              <td className="border border-slate-100 bg-white px-2 py-2 font-semibold text-slate-600">
                {day}
              </td>
              {hours.map((hour) => {
                const isAvailable = availability[day]?.includes(hour);

                return (
                  <td
                    key={`${day}-${hour}`}
                    className={`h-7 border border-slate-100 ${
                      isAvailable ? "bg-emerald-100" : "bg-white"
                    }`}
                  />
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EditableAvailabilityTable({
  availability,
  onToggle,
}: {
  availability: AvailabilityGrid;
  onToggle: (day: string, hour: number) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-md border border-[#ead7c8]">
      <table className="w-full min-w-[520px] border-collapse text-center text-xs">
        <thead>
          <tr>
            <th className="w-12 border border-slate-100 bg-white px-2 py-2 text-slate-600">요일</th>
            {hours.map((hour) => (
              <th key={hour} className="border border-slate-100 bg-white px-2 py-2 text-slate-500">
                {hour}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weekDays.map((day) => (
            <tr key={day}>
              <td className="border border-slate-100 bg-white px-2 py-2 font-semibold text-slate-600">
                {day}
              </td>
              {hours.map((hour) => {
                const isAvailable = availability[day]?.includes(hour);

                return (
                  <td key={`${day}-${hour}`} className="border border-slate-100 p-0">
                    <button
                      type="button"
                      aria-label={`${day} ${hour}시`}
                      onClick={() => onToggle(day, hour)}
                      className={`h-7 w-full transition ${
                        isAvailable ? "bg-emerald-200 hover:bg-emerald-300" : "bg-white hover:bg-slate-100"
                      }`}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatusBadge({
  status,
  completionRequestedAt,
}: {
  status: string;
  completionRequestedAt:
    | string
    | null;
}) {
  const completionPending =
    status === "ACTIVE" &&
    Boolean(
      completionRequestedAt
    );

  const style =
    completionPending
      ? "border-amber-300 bg-amber-50 text-amber-700"
      : status === "CANCELLED" ||
          status === "REJECTED"
        ? "border-red-300 bg-red-50 text-red-600"
        : status === "ACTIVE" ||
            status === "ACCEPTED"
          ? "border-green-300 bg-green-50 text-green-600"
          : status === "COMPLETED"
            ? "border-purple-300 bg-purple-50 text-purple-600"
            : "border-yellow-300 bg-yellow-50 text-yellow-700";

  const label =
    completionPending
      ? "완료 확인 대기"
      : assignmentStatusLabel[
          status
        ] ?? status;

  return (
    <span
      className={`rounded-md border px-2 py-1 text-xs font-semibold ${style}`}
    >
      {label}
    </span>
  );
}

function stringList(values: unknown[]) {
  return values.map((value) => String(value)).filter(Boolean);
}

function splitTags(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function toNumber(value: string | number | null | undefined) {
  if (value === null || value === undefined) {
    return 0;
  }
  const numberValue = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numberValue) ? numberValue : 0;
}

function formatAssignmentPeriod(
  startDate: string | null,
  endDate: string | null
) {
  if (!startDate || !endDate) {
    return "기간 미등록";
  }

  return `${formatAssignmentDate(
    startDate
  )} ~ ${formatAssignmentDate(
    endDate
  )}`;
}

function formatAssignmentDate(
  value: string
) {
  const [year, month, day] =
    value.split("-");

  if (!year || !month || !day) {
    return value;
  }

  return `${year}.${month}.${day}`;
}

function formatWon(value: string | number | null | undefined) {
  const numberValue = toNumber(value);
  if (!numberValue) {
    return "-";
  }
  return `${formatNumber(numberValue)}원`;
}

function formatNumber(value: number | string) {
  const numberValue =
    typeof value === "number" ? value : Number(value.toString().replace(/,/g, ""));
  if (!numberValue) {
    return "";
  }
  return numberValue.toLocaleString("ko-KR");
}

function renderStars(rating: number) {
  const fullStars = Math.max(0, Math.min(5, Math.round(rating)));
  return `${"★".repeat(fullStars)}${"☆".repeat(5 - fullStars)}`;
}

function serviceIcon(service: string) {
  const iconMap: Record<string, string> = {
    신체: "🛏",
    수면: "🌙",
    이동: "🚶",
    가사: "🧺",
    안전: "🛡",
    운동: "🏃",
    복약: "⏰",
    인지: "🧠",
    정서: "🌿",
  };
  return iconMap[service] ?? "·";
}

function emptyAvailability(): AvailabilityGrid {
  return Object.fromEntries(weekDays.map((day) => [day, []])) as AvailabilityGrid;
}

function normalizeAvailability(value: Record<string, unknown> | null | undefined): AvailabilityGrid {
  const grid = emptyAvailability();

  if (!value || typeof value !== "object") {
    return grid;
  }

  weekDays.forEach((day) => {
    const directValue = value[day];
    if (Array.isArray(directValue)) {
      grid[day] = directValue.map((hour) => Number(hour)).filter((hour) => hours.includes(hour));
    }
  });

  const weekdayRanges = value.weekday;
  if (Array.isArray(weekdayRanges)) {
    const parsedHours = parseAvailabilityRanges(weekdayRanges);
    weekDays.slice(0, 5).forEach((day) => {
      if (grid[day].length === 0) {
        grid[day] = parsedHours;
      }
    });
  }

  const weekendRanges = value.weekend;
  if (Array.isArray(weekendRanges)) {
    const parsedHours = parseAvailabilityRanges(weekendRanges);
    weekDays.slice(5).forEach((day) => {
      if (grid[day].length === 0) {
        grid[day] = parsedHours;
      }
    });
  }

  return grid;
}

function parseAvailabilityRanges(values: unknown[]) {
  const parsed = new Set<number>();

  values.forEach((value) => {
    if (typeof value !== "string") {
      return;
    }

    const [startText, endText] = value.split("-");
    const start = Number(startText);
    const end = Number(endText);

    if (Number.isNaN(start) || Number.isNaN(end)) {
      return;
    }

    hours.forEach((hour) => {
      if (hour >= start && hour <= end) {
        parsed.add(hour);
      }
    });
  });

  return [...parsed].sort((a, b) => a - b);
}

function toggleAvailabilityHour(current: AvailabilityGrid, day: string, hour: number): AvailabilityGrid {
  const next = { ...current, [day]: [...(current[day] ?? [])] };
  if (next[day].includes(hour)) {
    next[day] = next[day].filter((item) => item !== hour);
  } else {
    next[day] = [...next[day], hour].sort((a, b) => a - b);
  }
  return next;
}

function applyAvailabilityPreset(type: "weekday_day" | "weekday_morning" | "all_day"): AvailabilityGrid {
  const grid = emptyAvailability();
  const selectedHours =
    type === "weekday_morning"
      ? [6, 7, 8, 9, 10, 11]
      : type === "weekday_day"
        ? [9, 10, 11, 12, 13, 14, 15, 16, 17]
        : hours;
  const selectedDays = type === "all_day" ? weekDays : weekDays.slice(0, 5);

  selectedDays.forEach((day) => {
    grid[day] = selectedHours;
  });

  return grid;
}

function patientNameById(patients: PatientOption[], id: string) {
  return patients.find((patient) => patient.id === id)?.name ?? "-";
}

function caregiverNameById(caregivers: Caregiver[], id: string) {
  return caregivers.find((caregiver) => caregiver.id === id)?.name ?? "-";
}

function getTimestamp(
  value: string
): number {
  const timestamp =
    new Date(value).getTime();

  return Number.isNaN(timestamp)
    ? 0
    : timestamp;
}

function CaregiverReviewsTab({
  caregiverId,
}: {
  caregiverId: string;
}) {
  const [
    data,
    setData,
  ] = useState<
    CaregiverReviewListResponse | null
  >(null);

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadReviews() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const result =
          await getAvailableCaregiverReviews(
            caregiverId
          );

        if (isMounted) {
          setData(result);
        }
      } catch (error) {
        console.error(error);

        if (isMounted) {
          setErrorMessage(
            "간병인 리뷰를 불러오지 못했습니다."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadReviews();

    return () => {
      isMounted = false;
    };
  }, [caregiverId]);

  return (
    <CaregiverReviewPanel
      data={data}
      isLoading={isLoading}
      errorMessage={
        errorMessage
      }
    />
  );
}