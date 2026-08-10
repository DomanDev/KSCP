"use client";

import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import CompletedCareHistoryView from "@/components/caregiver/CompletedCareHistoryView";

import {
  getAdminCompletedCareHistory,
  type CompletedCareHistory,
} from "@/lib/completedCareHistoryApi";

import { apiClient } from "@/lib/apiClient";


type AssignmentStatus =
  | "REQUESTED"
  | "ACCEPTED"
  | "REJECTED"
  | "ACTIVE"
  | "CANCELLED"
  | "COMPLETED";


type Assignment = {
  id: string;

  patient_id: string;
  report_revision_id: string | null;
  guardian_id: string;
  caregiver_id: string;

  patient_name: string | null;
  patient_gender: string | null;
  guardian_name: string | null;
  caregiver_name: string | null;

  hourly_rate: string | null;
  start_date: string | null;
  end_date: string | null;

  status: AssignmentStatus;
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

type ScheduleTask = {
  time?: string;
  category?: string;
  title?: string;
  detail?: string;
  reason?: string;
  priority?: string;
};

type DaySchedule = {
  day?: string;
  tasks?: ScheduleTask[];
};

type AssignmentSchedule = {
  assignment_id: string;
  patient_id: string;
  patient_name: string;
  report_revision_id: string;
  assignment_status: AssignmentStatus;
  start_date: string | null;
  end_date: string | null;
  result: {
    weeklySchedule?: DaySchedule[];
    vipPlan?: {
      title?: string;
      subtitle?: string;
    };
  };
  approved_at: string | null;
};

type AssignmentFilterStatus =
  | AssignmentStatus
  | "COMPLETION_PENDING";
  
const statusOptions: {
  label: string;
  value:
    AssignmentFilterStatus;
}[] = [
  {
    label: "요청됨",
    value: "REQUESTED",
  },
  {
    label: "수락됨",
    value: "ACCEPTED",
  },
  {
    label: "거절됨",
    value: "REJECTED",
  },
  {
    label: "진행중",
    value: "ACTIVE",
  },
  {
    label: "취소됨",
    value: "CANCELLED",
  },
  {
    label: "완료",
    value: "COMPLETED",
  },
  {
    label: "완료 확인 대기",
    value: "COMPLETION_PENDING",
  }
];

function isAssignmentFilterStatus(
  value: string | null
): value is AssignmentFilterStatus {
  return statusOptions.some(
    (option) =>
      option.value === value
  );
}

const statusLabel: Record<
  AssignmentStatus,
  string
> = {
  REQUESTED: "요청됨",
  ACCEPTED: "수락됨",
  REJECTED: "거절됨",
  ACTIVE: "진행중",
  CANCELLED: "취소됨",
  COMPLETED: "완료",
};


const genderLabel: Record<string, string> = {
  FEMALE: "여",
  MALE: "남",
  OTHER: "기타",
};


const cancellableStatuses =
  new Set<AssignmentStatus>([
    "REQUESTED",
    "ACCEPTED",
    "ACTIVE",
  ]);

const WEEKDAY_ORDER = [
  "월요일",
  "화요일",
  "수요일",
  "목요일",
  "금요일",
  "토요일",
  "일요일",
];


export default function AdminAssignmentsPage() {
  const [
    assignments,
    setAssignments,
  ] = useState<Assignment[]>([]);

  const [
    selectedAssignment,
    setSelectedAssignment,
  ] = useState<Assignment | null>(null);

  const [
    selectedSchedule,
    setSelectedSchedule,
  ] = useState<AssignmentSchedule | null>(null);

  const [
    isScheduleLoading,
    setIsScheduleLoading,
  ] = useState(false);

  const [
    scheduleError,
    setScheduleError,
  ] = useState("");

  const [
    statusFilter,
    setStatusFilter,
  ] = useState<
    AssignmentFilterStatus | ""
  >("");

  const [
    patientSearch,
    setPatientSearch,
  ] = useState("");

  const [
    guardianSearch,
    setGuardianSearch,
  ] = useState("");

  const [
    caregiverSearch,
    setCaregiverSearch,
  ] = useState("");

  const [
    periodStartFilter,
    setPeriodStartFilter,
  ] = useState("");

  const [
    periodEndFilter,
    setPeriodEndFilter,
  ] = useState("");

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    processingAssignmentId,
    setProcessingAssignmentId,
  ] = useState<string | null>(null);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState("");

  const [
    successMessage,
    setSuccessMessage,
  ] = useState("");

  const [
    selectedCompletedHistory,
    setSelectedCompletedHistory,
  ] = useState<
    CompletedCareHistory | null
  >(null);

  const [
    isCompletedHistoryLoading,
    setIsCompletedHistoryLoading,
  ] = useState(false);

  const [
    completedHistoryError,
    setCompletedHistoryError,
  ] = useState("");


  const periodFilterError =
    periodStartFilter &&
    periodEndFilter &&
    periodEndFilter <
      periodStartFilter
      ? "검색 종료일은 검색 시작일과 같거나 이후여야 합니다."
      : "";

  const filteredAssignments =
    useMemo(() => {
      if (periodFilterError) {
        return [];
      }

      const normalizedPatientSearch =
        normalizeSearchText(
          patientSearch
        );

      const normalizedGuardianSearch =
        normalizeSearchText(
          guardianSearch
        );

      const normalizedCaregiverSearch =
        normalizeSearchText(
          caregiverSearch
        );

      return [...assignments]
        .filter((assignment) => {
          if (
            statusFilter ===
              "COMPLETION_PENDING" &&
            !isCompletionPending(
              assignment
            )
          ) {
            return false;
          }

          if (
            statusFilter &&
            statusFilter !==
              "COMPLETION_PENDING" &&
            assignment.status !==
              statusFilter
          ) {
            return false;
          }

          if (
            normalizedPatientSearch &&
            !normalizeSearchText(
              assignment.patient_name
            ).includes(
              normalizedPatientSearch
            )
          ) {
            return false;
          }

          if (
            normalizedGuardianSearch &&
            !normalizeSearchText(
              assignment.guardian_name
            ).includes(
              normalizedGuardianSearch
            )
          ) {
            return false;
          }

          if (
            normalizedCaregiverSearch &&
            !normalizeSearchText(
              assignment.caregiver_name
            ).includes(
              normalizedCaregiverSearch
            )
          ) {
            return false;
          }

          return assignmentMatchesPeriodFilter(
            assignment.start_date,
            assignment.end_date,
            periodStartFilter,
            periodEndFilter
          );
        })
        .sort((first, second) =>
          second.created_at.localeCompare(
            first.created_at
          )
        );
    }, [
      assignments,
      statusFilter,
      patientSearch,
      guardianSearch,
      caregiverSearch,
      periodStartFilter,
      periodEndFilter,
      periodFilterError,
    ]);


  async function loadAssignments() {
    try {
      setIsLoading(true);
      setErrorMessage("");

      const result =
        await apiClient<
          Assignment[]
        >(
          "/api/admin/caregiver-assignments?limit=100"
        );

      setAssignments(result);

    } catch (error) {
      console.error(error);

      setErrorMessage(
        "배정 목록을 불러오지 못했습니다. 관리자 권한과 서버 상태를 확인해 주세요."
      );

    } finally {
      setIsLoading(false);
    }
  }


  useEffect(() => {
    const statusParam =
      new URLSearchParams(
        window.location.search
      ).get("status");

    if (
      isAssignmentFilterStatus(
        statusParam
      )
    ) {
      setStatusFilter(
        statusParam
      );
    }

    void loadAssignments();
  }, []);

  function handleStatusFilterChange(
    nextStatus:
      | AssignmentFilterStatus
      | ""
  ) {
    setStatusFilter(nextStatus);

    const url = new URL(
      window.location.href
    );

    if (nextStatus) {
      url.searchParams.set(
        "status",
        nextStatus
      );
    } else {
      url.searchParams.delete(
        "status"
      );
    }

    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`
    );
  }

  function resetFilters() {
    setStatusFilter("");
    setPatientSearch("");
    setGuardianSearch("");
    setCaregiverSearch("");
    setPeriodStartFilter("");
    setPeriodEndFilter("");

    const url = new URL(
      window.location.href
    );

    url.searchParams.delete(
      "status"
    );

    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`
    );
  }

  function openDetailModal(
    assignment: Assignment
  ) {
    setSelectedAssignment(
      assignment
    );

    setErrorMessage("");
    setScheduleError("");
    setCompletedHistoryError("");
  }

  function closeDetailModal() {
    if (
      processingAssignmentId ||
      isScheduleLoading ||
      isCompletedHistoryLoading
    ) {
      return;
    }

    setSelectedAssignment(null);
    setScheduleError("");
    setCompletedHistoryError("");
  }

  async function openScheduleModal(
    assignment: Assignment
  ) {
    if (!assignment.report_revision_id) {
      return;
    }

    try {
      setIsScheduleLoading(true);
      setScheduleError("");

      const schedule =
        await apiClient<AssignmentSchedule>(
          `/api/admin/caregiver-assignments/${assignment.id}/schedule`
        );

      setSelectedSchedule(schedule);

    } catch (error) {
      console.error(error);

      setScheduleError(
        "최종 승인된 케어 스케줄을 불러오지 못했습니다."
      );

    } finally {
      setIsScheduleLoading(false);
    }
  }

  async function openCompletedHistory(
    assignment: Assignment
  ) {
    if (
      assignment.status !==
      "COMPLETED"
    ) {
      return;
    }

    try {
      setIsCompletedHistoryLoading(
        true
      );
      setCompletedHistoryError("");

      const result =
        await getAdminCompletedCareHistory(
          assignment.id
        );

      setSelectedCompletedHistory(
        result
      );
    } catch (error) {
      console.error(error);

      setCompletedHistoryError(
        "완료된 돌봄 이력을 불러오지 못했습니다."
      );
    } finally {
      setIsCompletedHistoryLoading(
        false
      );
    }
  }

  async function cancelAssignment(
    assignment: Assignment
  ) {
    if (
      !isCancellableAssignment(
        assignment
      )
    ) {
      return;
    }

    const patientName =
      assignment.patient_name ??
      "해당 환자";

    const caregiverName =
      assignment.caregiver_name ??
      "해당 간병인";

    const completionPending =
      isCompletionPending(
        assignment
      );

    const confirmed =
      window.confirm(
        completionPending
          ? (
              `${patientName} 환자와 ${caregiverName} 간병인의 ` +
              "돌봄은 현재 보호자의 완료 확인을 기다리고 있습니다.\n\n" +
              "긴급 강제 취소하면 돌봄 완료 및 리뷰 작성 절차가 종료됩니다.\n" +
              "관리자 긴급 강제 취소를 진행하시겠습니까?\n\n" +
              "취소 후에는 기존 상태로 되돌릴 수 없습니다."
            )
          : (
              `${patientName} 환자와 ${caregiverName} 간병인의 ` +
              "배정을 강제 취소하시겠습니까?\n\n" +
              "취소 후에는 기존 배정 상태로 되돌릴 수 없습니다."
            )
      );

    if (!confirmed) {
      return;
    }

    try {
      setProcessingAssignmentId(
        assignment.id
      );
      setErrorMessage("");
      setSuccessMessage("");

      await apiClient(
        `/api/admin/caregiver-assignments/${assignment.id}/cancel`,
        {
          method: "PATCH",
        }
      );

      setSelectedAssignment(null);

      setSuccessMessage(
        "배정이 강제 취소되었습니다."
      );

      await loadAssignments();

    } catch (error) {
      console.error(error);

      setErrorMessage(
        "배정 취소에 실패했습니다. 현재 배정 상태를 다시 확인해 주세요."
      );

    } finally {
      setProcessingAssignmentId(
        null
      );
    }
  }

  return (
    <>
      <header className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">
          배정 관리
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          보호자와 간병인이 합의한
          배정 내용을 조회하고, 운영상
          필요한 경우에만 강제 취소할
          수 있습니다.
        </p>
      </header>

      <section className="rounded-lg border border-[#ead7c8] bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7">
          <FilterField label="&nbsp;&nbsp;상태">
            <select
              value={statusFilter}
              onChange={(event) => {
                const nextStatus =
                  event.target.value as
                    | AssignmentFilterStatus
                    | "";

                handleStatusFilterChange(
                  nextStatus
                );
              }}
              className="w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            >
              <option value="">
                전체
              </option>

              {statusOptions.map(
                (option) => (
                  <option
                    key={
                      option.value
                    }
                    value={
                      option.value
                    }
                  >
                    {option.label}
                  </option>
                )
              )}
            </select>
          </FilterField>

          <FilterField label="&nbsp;&nbsp;환자명">
            <input
              type="search"
              value={patientSearch}
              onChange={(event) =>
                setPatientSearch(
                  event.target.value
                )
              }
              placeholder="환자 이름 검색"
              className="w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            />
          </FilterField>

          <FilterField label="&nbsp;&nbsp;보호자명">
            <input
              type="search"
              value={guardianSearch}
              onChange={(event) =>
                setGuardianSearch(
                  event.target.value
                )
              }
              placeholder="보호자 이름 검색"
              className="w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            />
          </FilterField>

          <FilterField label="&nbsp;&nbsp;간병인명">
            <input
              type="search"
              value={caregiverSearch}
              onChange={(event) =>
                setCaregiverSearch(
                  event.target.value
                )
              }
              placeholder="간병인 이름 검색"
              className="w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            />
          </FilterField>

          <FilterField label="&nbsp;&nbsp;시작일">
            <input
              type="date"
              value={periodStartFilter}
              max={
                periodEndFilter ||
                undefined
              }
              onChange={(event) =>
                setPeriodStartFilter(
                  event.target.value
                )
              }
              className="w-full min-w-0 rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            />
          </FilterField>

          <FilterField label="&nbsp;&nbsp;종료일">
            <input
              type="date"
              value={periodEndFilter}
              min={
                periodStartFilter ||
                undefined
              }
              onChange={(event) =>
                setPeriodEndFilter(
                  event.target.value
                )
              }
              className="w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            />
          </FilterField>

          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[42px] w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
          >
            초기화
          </button>
        </div>

        {periodFilterError && (
          <p className="mt-3 text-sm font-semibold text-red-600">
            {periodFilterError}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#f0e2d6] pt-4">
          <p className="text-sm text-slate-500">
            검색 결과{" "}
            <strong className="text-slate-800">
              {
                filteredAssignments.length
              }
            </strong>
            건
          </p>

          {(periodStartFilter ||
            periodEndFilter) && (
            <p className="text-xs text-slate-400">
              {getPeriodFilterDescription(
                periodStartFilter,
                periodEndFilter
              )}
            </p>
          )}
        </div>
      </section>

      {errorMessage && (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {successMessage}
        </div>
      )}

      <section className="mt-4 overflow-hidden rounded-lg border border-[#ead7c8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] table-auto border-collapse text-left text-sm 2xl:min-w-[1180px]">
            <thead>
              <tr className="border-b border-[#ead7c8] bg-[#fbfaf8] text-slate-700">
                <th className="px-4 py-3 font-bold">
                  환자
                </th>

                <th className="hidden px-4 py-3 font-bold 2xl:table-cell">
                  성별
                </th>

                <th className="hidden px-4 py-3 font-bold 2xl:table-cell">
                  보호자
                </th>

                <th className="px-4 py-3 font-bold">
                  간병인
                </th>

                <th className="px-4 py-3 font-bold">
                  상태
                </th>

                <th className="px-4 py-3 font-bold">
                  시급
                </th>

                <th className="px-4 py-3 font-bold">
                  배정 기간
                </th>

                <th className="hidden px-4 py-3 font-bold xl:table-cell">
                  완료일
                </th>

                <th className="hidden px-4 py-3 font-bold 2xl:table-cell">
                  전달 메모
                </th>

                <th className="sticky right-0 z-10 bg-[#fbfaf8] px-4 py-3 text-right font-bold">
                  관리
                </th>
              </tr>
            </thead>

            <tbody>
              {isLoading ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    배정 목록을
                    불러오는 중입니다.
                  </td>
                </tr>
              ) : filteredAssignments
                  .length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    검색 조건에 맞는
                    배정이 없습니다.
                  </td>
                </tr>
              ) : (
                filteredAssignments.map(
                  (assignment) => {
                    const isProcessing =
                      processingAssignmentId
                      === assignment.id;

                    return (
                      <tr
                        key={
                          assignment.id
                        }
                        className="group border-b border-[#ead7c8] text-slate-700 last:border-b-0 hover:bg-[#fffaf6]"
                      >
                        <td className="px-4 py-4 font-semibold text-slate-900">
                          {assignment.patient_name ??
                            "-"}
                        </td>

                        <td className="hidden px-4 py-4 2xl:table-cell">
                          {formatGender(
                            assignment.patient_gender
                          )}
                        </td>

                        <td className="hidden px-4 py-4 2xl:table-cell">
                          {assignment.guardian_name ??
                            "-"}
                        </td>

                        <td className="px-4 py-4">
                          {assignment.caregiver_name ??
                            "-"}
                        </td>

                        <td className="px-4 py-4">
                          <AdminAssignmentStatusBadge
                            assignment={assignment}
                          />
                        </td>

                        <td className="px-4 py-4 font-semibold">
                          {formatMoney(
                            assignment.hourly_rate
                          )}
                        </td>

                        <td className="whitespace-nowrap px-4 py-4">
                          {formatAssignmentPeriod(
                            assignment.start_date,
                            assignment.end_date
                          )}
                        </td>
                        <td className="hidden whitespace-nowrap px-4 py-4 text-slate-500 xl:table-cell">
                          {assignment.completed_at
                            ? formatDateTime(
                                assignment.completed_at
                              )
                            : isCompletionPending(
                                assignment
                              )
                              ? "보호자 확인 대기"
                              : "-"}
                        </td>

                        <td
                          title={
                            assignment.memo ??
                            undefined
                          }
                          className="hidden max-w-48 truncate px-4 py-4 text-slate-500 2xl:table-cell"
                        >
                          {assignment.memo ||
                            "-"}
                        </td>

                        <td className="sticky right-0 z-10 bg-white px-4 py-4 group-hover:bg-[#fffaf6]">
                          <div className="flex flex-wrap justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                openDetailModal(
                                  assignment
                                )
                              }
                              disabled={
                                processingAssignmentId
                                !== null
                              }
                              className="shrink-0 rounded-md border border-[#ddcdbd] bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              상세
                            </button>

                            {isCancellableAssignment(
                              assignment
                            ) && (
                              <button
                                type="button"
                                onClick={() =>
                                  void cancelAssignment(
                                    assignment
                                  )
                                }
                                disabled={
                                  processingAssignmentId
                                  !== null
                                }
                                className="shrink-0 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-semibold text-red-600 transition hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {isProcessing
                                  ? "처리 중..."
                                  : isCompletionPending(
                                      assignment
                                    )
                                    ? "긴급 강제 취소"
                                    : "강제 취소"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  }
                )
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedAssignment && (
        <AssignmentDetailModal
          assignment={
            selectedAssignment
          }
          isProcessing={
            processingAssignmentId
            === selectedAssignment.id
          }
          onClose={
            closeDetailModal
          }
          onCancel={() =>
            void cancelAssignment(
              selectedAssignment
            )
          }
          onViewSchedule={() =>
            void openScheduleModal(
              selectedAssignment
            )
          }
          isScheduleLoading={
            isScheduleLoading
          }
          scheduleError={
            scheduleError
          }
          onViewCompletedHistory={() =>
            void openCompletedHistory(
              selectedAssignment
            )
          }
          isCompletedHistoryLoading={
            isCompletedHistoryLoading
          }
          completedHistoryError={
            completedHistoryError
          }
        />
      )}

      {selectedSchedule && (
        <CareScheduleModal
          schedule={selectedSchedule}
          onClose={() =>
            setSelectedSchedule(null)
          }
        />
      )}

      {selectedCompletedHistory && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          role="presentation"
        >
          <button
            type="button"
            aria-label="완료된 돌봄 이력 닫기"
            onClick={() =>
              setSelectedCompletedHistory(
                null
              )
            }
            className="absolute inset-0 h-full w-full cursor-default"
          />

          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="completed-care-history-title"
            className="relative z-10 max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl bg-[#fbfaf8] p-5 shadow-2xl"
          >
            <header className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#b85c3d]">
                  관리자 조회
                </p>

                <h2
                  id="completed-care-history-title"
                  className="mt-1 text-xl font-bold text-slate-900"
                >
                  완료된 돌봄 이력
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  완료된 배정의 돌봄 기록과
                  보호자 리뷰를 읽기 전용으로
                  확인합니다.
                </p>
              </div>

              <button
                type="button"
                aria-label="닫기"
                onClick={() =>
                  setSelectedCompletedHistory(
                    null
                  )
                }
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl text-slate-400 transition hover:bg-white hover:text-slate-700"
              >
                ×
              </button>
            </header>

            <CompletedCareHistoryView
              history={
                selectedCompletedHistory
              }
            />
          </section>
        </div>
      )}
    </>
  );
}


function FilterField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-2 block text-xs font-semibold text-slate-600">
        {label}
      </span>

      {children}
    </label>
  );
}


function AssignmentDetailModal({
  assignment,
  isProcessing,
  onClose,
  onCancel,
  onViewSchedule,
  isScheduleLoading,
  scheduleError,
  onViewCompletedHistory,
  isCompletedHistoryLoading,
  completedHistoryError,
}: {
  assignment: Assignment;
  isProcessing: boolean;

  onClose: () => void;
  onCancel: () => void;

  onViewSchedule: () => void;
  isScheduleLoading: boolean;
  scheduleError: string;

  onViewCompletedHistory:
    () => void;

  isCompletedHistoryLoading:
    boolean;

  completedHistoryError:
    string;
}) {
  const canCancel =
    isCancellableAssignment(
      assignment
    );

  const isBusy =
    isProcessing ||
    isScheduleLoading ||
    isCompletedHistoryLoading;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="presentation"
    >
      <button
        type="button"
        aria-label="배정 상세 팝업 닫기"
        onClick={onClose}
        className="absolute inset-0 z-0 h-full w-full cursor-default"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="assignment-detail-title"
        className="relative z-10 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#ead7c8] px-6 py-5">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2
                id="assignment-detail-title"
                className="text-xl font-bold text-slate-900"
              >
                배정 상세
              </h2>

              <AdminAssignmentStatusBadge
                assignment={assignment}
              />
            </div>

            <p className="mt-2 text-sm text-slate-500">
              보호자와 간병인이
              합의한 배정 계약
              내용입니다.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="닫기"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-2xl leading-none text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            ×
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800">
            관리자는 보호자와
            간병인이 합의한 간병인,
            시급, 배정 기간 및 전달
            메모를 임의로 수정하지
            않습니다. <br/>변경이
            필요하면 기존 배정을
            취소한 뒤 보호자가 새로운
            조건으로 다시 요청해야
            합니다.
          </div>

          {isCompletionPending(
            assignment
          ) && (
            <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800">
              간병인이 돌봄 완료를
              요청했으며 현재 보호자의
              최종 확인과 리뷰 작성을
              기다리고 있습니다.
              관리자는 이 상태를 직접
              완료 처리하지 않습니다.
            </div>
          )}

          <section className="rounded-xl border border-[#ead7c8]">
            <div className="border-b border-[#ead7c8] px-5 py-4">
              <h3 className="font-bold text-slate-800">
                계약 정보
              </h3>
            </div>

            <div className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2">
              <DetailItem
                label="환자"
                value={
                  assignment.patient_name ??
                  "-"
                }
              />

              <DetailItem
                label="성별"
                value={formatGender(
                  assignment.patient_gender
                )}
              />

              <DetailItem
                label="보호자"
                value={
                  assignment.guardian_name ??
                  "-"
                }
              />

              <DetailItem
                label="간병인"
                value={
                  assignment.caregiver_name ??
                  "-"
                }
              />

              <DetailItem
                label="요청 시급"
                value={formatMoney(
                  assignment.hourly_rate
                )}
              />

              <DetailItem
                label="배정 기간"
                value={formatAssignmentPeriod(
                  assignment.start_date,
                  assignment.end_date
                )}
              />

              <DetailItem
                label="케어 스케줄"
                value={
                  assignment.report_revision_id
                    ? "연결됨"
                    : "연결되지 않음"
                }
              />

              {assignment.report_revision_id && (
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={onViewSchedule}
                    disabled={
                      isProcessing ||
                      isScheduleLoading
                    }
                    className="rounded-lg border border-[#ddcdbd] bg-white px-4 py-2 text-sm font-semibold text-[#1f3b2d] transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isScheduleLoading
                      ? "불러오는 중..."
                      : "케어 스케줄 상세 보기"}
                  </button>
                </div>
              )}

              <DetailItem
                label="현재 상태"
                value={
                  getAdminAssignmentStatusLabel(
                    assignment
                  )
                }
              />

              <div className="sm:col-span-2">
                <DetailItem
                  label="전달 메모"
                  value={
                    assignment.memo ||
                    "등록된 전달 메모가 없습니다."
                  }
                  multiline
                />
              </div>
            </div>
          </section>

          {scheduleError && (
            <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
              {scheduleError}
            </p>
          )}

          {completedHistoryError && (
            <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
              {completedHistoryError}
            </p>
          )}

          <section className="mt-5 rounded-xl border border-[#ead7c8]">
            <div className="border-b border-[#ead7c8] px-5 py-4">
              <h3 className="font-bold text-slate-800">
                처리 이력
              </h3>
            </div>

            <div className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2 lg:grid-cols-3">
              <DetailItem
                label="생성 일시"
                value={formatDateTime(
                  assignment.created_at
                )}
              />
              <DetailItem
                label="요청 일시"
                value={formatDateTime(
                  assignment.requested_at
                )}
              />
              <DetailItem
                label="최근 변경 일시"
                value={formatDateTime(
                  assignment.updated_at
                )}
              />
              <DetailItem
                label="수락 일시"
                value={formatDateTime(
                  assignment.approved_at
                )}
              />
              <DetailItem
                label="취소 일시"
                value={formatDateTime(
                  assignment.cancelled_at
                )}
              />  
              <DetailItem
                label="간병인 완료 요청"
                value={formatDateTime(
                  assignment
                    .caregiver_completion_requested_at
                )}
              />

              <DetailItem
                label="보호자 완료 확정"
                value={formatDateTime(
                  assignment.completed_at
                )}
              />         
            </div>
          </section>
        </div>

        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-[#ead7c8] bg-[#fbfaf8] px-6 py-4">
          <div>
            {!canCancel && (
              <p className="text-xs text-slate-400">
                현재 상태에서는 관리자가
                취소할 수 없습니다.
              </p>
            )}
          </div>

          <div className="flex gap-2">
            {assignment.status ===
              "COMPLETED" && (
              <button
                type="button"
                onClick={
                  onViewCompletedHistory
                }
                disabled={isBusy}
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isCompletedHistoryLoading
                  ? "불러오는 중..."
                  : "완료 이력 · 리뷰 보기"}
              </button>
            )}

            {canCancel && (
              <button
                type="button"
                onClick={onCancel}
                disabled={isProcessing}
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 transition hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isProcessing
                  ? "처리 중..."
                  : "강제 취소"}
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="rounded-lg bg-[#1f3b2d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#162c21] disabled:cursor-not-allowed disabled:opacity-50"
            >
              닫기
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}

function CareScheduleModal({
  schedule,
  onClose,
}: {
  schedule: AssignmentSchedule;
  onClose: () => void;
}) {
  const weeklySchedule =
    Array.isArray(
      schedule.result.weeklySchedule
    )
      ? schedule.result.weeklySchedule
      : [];

  const orderedWeeklySchedule =
    WEEKDAY_ORDER.map((day) => {
      const matchingSchedule =
        weeklySchedule.find(
          (daySchedule) =>
            daySchedule.day === day
        );

      return {
        day,
        tasks: Array.isArray(
          matchingSchedule?.tasks
        )
          ? matchingSchedule.tasks
          : [],
      };
    });

  const vipPlan = schedule.result.vipPlan;
  const [openDays, setOpenDays] = useState<Set<string>>(
    () => {
      const firstDayWithTasks =
        orderedWeeklySchedule.find(
          (daySchedule) =>
            daySchedule.tasks.length > 0
        );

      return new Set(
        firstDayWithTasks
          ? [firstDayWithTasks.day]
          : []
      );
    }
  );

  function toggleDay(day: string) {
    setOpenDays((currentDays) => {
      const nextDays = new Set(currentDays);

      if (nextDays.has(day)) {
        nextDays.delete(day);
      } else {
        nextDays.add(day);
      }

      return nextDays;
    });
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
      role="presentation"
    >
      <button
        type="button"
        aria-label="케어 스케줄 팝업 닫기"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="care-schedule-title"
        className="relative z-10 flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#ead7c8] px-6 py-5">
          <div>
            <p className="text-sm font-semibold text-[#b85c3d]">
              최종 승인 케어 계획
            </p>
            <h2
              id="care-schedule-title"
              className="mt-2 text-2xl font-bold text-slate-900"
            >
              {schedule.patient_name}
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              관리자 검토와 최종 승인이 완료된
              일정만 표시합니다.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-2xl leading-none text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            ×
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <dl className="grid gap-4 rounded-xl border border-[#ead7c8] bg-[#fffaf6] p-5 sm:grid-cols-3">
            <DetailItem
              label="배정 기간"
              value={formatAssignmentPeriod(
                schedule.start_date,
                schedule.end_date
              )}
            />
            <DetailItem
              label="최종 승인일"
              value={formatDateTime(
                schedule.approved_at
              )}
            />
            <DetailItem
              label="배정 상태"
              value={
                statusLabel[
                  schedule.assignment_status
                ]
              }
            />
          </dl>

          {vipPlan && (
            <section className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-5">
              <p className="text-xs font-semibold text-blue-500">
                핵심 돌봄 계획
              </p>
              <h3 className="mt-2 text-lg font-bold text-blue-900">
                {vipPlan.title ||
                  "최종 승인 돌봄 계획"}
              </h3>
              {vipPlan.subtitle && (
                <p className="mt-2 text-sm leading-6 text-blue-700">
                  {vipPlan.subtitle}
                </p>
              )}
            </section>
          )}

          <section className="mt-6">
            <h3 className="text-xl font-bold text-slate-900">
              주간 돌봄 일정
            </h3>

            {weeklySchedule.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 px-5 py-10 text-center text-sm text-slate-400">
                표시할 주간 일정이 없습니다.
              </p>
            ) : (
              <div className="mt-4 grid items-start gap-4 md:grid-cols-2">
                {orderedWeeklySchedule.map(
                  (daySchedule) => {
                    const isOpen = openDays.has(
                      daySchedule.day
                    );

                    return (
                    <article
                      key={daySchedule.day}
                      className="overflow-hidden rounded-xl border border-[#ead7c8]"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() =>
                          toggleDay(daySchedule.day)
                        }
                        className="flex w-full items-center justify-between gap-3 bg-[#fffaf6] px-4 py-3 text-left transition hover:bg-[#f8eee6]"
                      >
                        <h4 className="font-bold text-slate-900">
                          {daySchedule.day}
                        </h4>
                        <span className="flex items-center gap-3">
                          <span className="text-xs text-slate-400">
                            일정{" "}
                            {daySchedule.tasks.length}개
                          </span>
                          <span
                            aria-hidden="true"
                            className="flex h-6 w-6 items-center justify-center rounded-full border border-[#ddcdbd] bg-white text-sm font-bold text-slate-600"
                          >
                            {isOpen ? "−" : "+"}
                          </span>
                        </span>
                      </button>

                      {isOpen &&
                        (daySchedule.tasks.length === 0 ? (
                          <p className="border-t border-[#ead7c8] p-4 text-sm text-slate-400">
                            등록된 일정이 없습니다.
                          </p>
                        ) : (
                          <div className="divide-y divide-[#f0e2d6] border-t border-[#ead7c8]">
                            {daySchedule.tasks.map(
                              (task, taskIndex) => (
                                <div
                                  key={`${daySchedule.day}-${task.time ?? "time"}-${task.title ?? "task"}-${taskIndex}`}
                                  className="p-4"
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    {task.time && (
                                      <span className="font-bold text-slate-900">
                                        {task.time}
                                      </span>
                                    )}
                                    {task.category && (
                                      <span className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-600">
                                        {task.category}
                                      </span>
                                    )}
                                    <span className="font-semibold text-slate-800">
                                      {task.title ||
                                        "돌봄 일정"}
                                    </span>
                                    {task.priority && (
                                      <span className="ml-auto text-xs font-semibold text-[#b85c3d]">
                                        {task.priority}
                                      </span>
                                    )}
                                  </div>
                                  {task.detail && (
                                    <p className="mt-3 text-sm leading-6 text-slate-500">
                                      {task.detail}
                                    </p>
                                  )}
                                  {task.reason && (
                                    <p className="mt-2 text-xs leading-5 text-slate-400">
                                      선정 이유: {task.reason}
                                    </p>
                                  )}
                                </div>
                              )
                            )}
                          </div>
                        ))}
                    </article>
                    );
                  }
                )}
              </div>
            )}
          </section>
        </div>

        <footer className="flex shrink-0 justify-end border-t border-[#ead7c8] bg-[#fbfaf8] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#1f3b2d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#162c21]"
          >
            닫기
          </button>
        </footer>
      </section>
    </div>
  );
}


function DetailItem({
  label,
  value,
  multiline = false,
}: {
  label: string;
  value: string;
  multiline?: boolean;
}) {
  return (
    <div>
      <p className="text-xs font-semibold text-slate-400">
        {label}
      </p>

      <p
        className={`mt-2 text-sm font-semibold text-slate-800 ${
          multiline
            ? "whitespace-pre-wrap leading-6"
            : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}


function AssignmentStatusBadge({
  status,
}: {
  status: AssignmentStatus;
}) {
  const style =
    status === "CANCELLED" ||
    status === "REJECTED"
      ? "border-red-200 bg-red-50 text-red-700"
      : status === "COMPLETED"
        ? "border-slate-200 bg-slate-50 text-slate-700"
        : status === "REQUESTED"
          ? "border-amber-200 bg-amber-50 text-amber-700"
          : "border-emerald-200 bg-emerald-50 text-emerald-700";

  return (
    <span
      className={`inline-flex rounded-md border px-2 py-1 text-xs font-semibold ${style}`}
    >
      {statusLabel[status]}
    </span>
  );
}


function isCancellableAssignment(
  assignment: Assignment
) {
  return cancellableStatuses.has(
    assignment.status
  );
}


function normalizeSearchText(
  value: string | null | undefined
) {
  return (
    value
      ?.trim()
      .toLocaleLowerCase("ko-KR") ??
    ""
  );
}


function assignmentMatchesPeriodFilter(
  assignmentStart: string | null,
  assignmentEnd: string | null,
  filterStart: string,
  filterEnd: string
) {
  if (!filterStart && !filterEnd) {
    return true;
  }

  if (!assignmentStart || !assignmentEnd) {
    return false;
  }

  const startsOnOrAfterFilter =
    !filterStart ||
    assignmentStart >= filterStart;

  const endsOnOrBeforeFilter =
    !filterEnd ||
    assignmentEnd <= filterEnd;

  return (
    startsOnOrAfterFilter &&
    endsOnOrBeforeFilter
  );
}


function formatMoney(
  value: string | null
) {
  if (!value) {
    return "-";
  }

  const numberValue = Number(value);

  if (
    !Number.isFinite(numberValue)
  ) {
    return value;
  }

  return `${numberValue.toLocaleString(
    "ko-KR"
  )}원`;
}


function formatGender(
  value: string | null
) {
  if (!value) {
    return "-";
  }

  return genderLabel[value] ?? value;
}


function formatAssignmentPeriod(
  startDate: string | null,
  endDate: string | null
) {
  if (!startDate || !endDate) {
    return "기간 미등록";
  }

  return `${formatDateOnly(
    startDate
  )} ~ ${formatDateOnly(endDate)}`;
}


function formatDateOnly(
  value: string | null
) {
  if (!value) {
    return "-";
  }

  const [
    year,
    month,
    day,
  ] = value.split("-");

  if (!year || !month || !day) {
    return value;
  }

  return `${year}.${month}.${day}`;
}


function formatDateTime(
  value: string | null
) {
  if (!value) {
    return "-";
  }

  const parsedDate = new Date(value);

  if (
    Number.isNaN(
      parsedDate.getTime()
    )
  ) {
    return value;
  }

  return new Intl.DateTimeFormat(
    "ko-KR",
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }
  ).format(parsedDate);
}

function getPeriodFilterDescription(
  filterStart: string,
  filterEnd: string
) {
  if (filterStart && filterEnd) {
    return `${formatDateOnly(
      filterStart
    )}부터 ${formatDateOnly(
      filterEnd
    )}까지의 범위 안에 전체 배정 기간이 포함되는 결과를 검색합니다.`;
  }

  if (filterStart) {
    return `${formatDateOnly(
      filterStart
    )} 이후에 시작하는 배정을 검색합니다.`;
  }

  if (filterEnd) {
    return `${formatDateOnly(
      filterEnd
    )} 이전에 종료하는 배정을 검색합니다.`;
  }

  return "";
}

function isCompletionPending(
  assignment: Assignment
) {
  return (
    assignment.status === "ACTIVE" &&
    Boolean(
      assignment
        .caregiver_completion_requested_at
    )
  );
}

function getAdminAssignmentStatusLabel(
  assignment: Assignment
) {
  if (
    isCompletionPending(
      assignment
    )
  ) {
    return "완료 확인 대기";
  }

  return statusLabel[
    assignment.status
  ];
}

function AdminAssignmentStatusBadge({
  assignment,
}: {
  assignment: Assignment;
}) {
  if (
    isCompletionPending(
      assignment
    )
  ) {
    return (
      <span className="inline-flex rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700">
        완료 확인 대기
      </span>
    );
  }

  return (
    <AssignmentStatusBadge
      status={assignment.status}
    />
  );
}


