"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  acceptReceivedAssignment,
  canViewAssignmentSchedule,
  getAssignmentSchedule,
  getReceivedAssignments,
  rejectReceivedAssignment,
  requestAssignmentCompletion,
  startAcceptedAssignment,
  type AssignmentSchedule,
  type AssignmentStatus,
  type CaregiverAssignment,
} from "../_lib/caregiverApi";

type StatusFilter =
  | "ALL"
  | AssignmentStatus;

const statusLabel: Record<
  AssignmentStatus,
  string
> = {
  REQUESTED: "수락 대기",
  ACCEPTED: "수락 완료",
  REJECTED: "거절",
  ACTIVE: "돌봄 진행 중",
  CANCELLED: "취소",
  COMPLETED: "돌봄 완료",
};

const WEEKDAY_ORDER = [
  "월요일",
  "화요일",
  "수요일",
  "목요일",
  "금요일",
  "토요일",
  "일요일",
] as const;

export default function CaregiverRequestsPage() {
  const [assignments, setAssignments] =
    useState<CaregiverAssignment[]>([]);

  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("ALL");

  const [isLoading, setIsLoading] =
    useState(true);

  const [workingAssignmentId, setWorkingAssignmentId] =
    useState<string | null>(null);

  const [message, setMessage] =
    useState("");

  const [errorMessage, setErrorMessage] =
    useState("");

  const pendingCount = useMemo(
    () =>
      assignments.filter(
        (assignment) =>
          assignment.status === "REQUESTED"
      ).length,
    [assignments]
  );

  const acceptedCount = useMemo(
    () =>
      assignments.filter(
        (assignment) =>
          assignment.status === "ACCEPTED" ||
          assignment.status === "ACTIVE"
      ).length,
    [assignments]
  );

  const filteredAssignments = useMemo(() => {
    if (statusFilter === "ALL") {
      return assignments;
    }

    return assignments.filter(
      (assignment) =>
        assignment.status === statusFilter
    );
  }, [assignments, statusFilter]);

  const [
    selectedSchedule,
    setSelectedSchedule,
  ] = useState<AssignmentSchedule | null>(null);

  const [
    loadingScheduleAssignmentId,
    setLoadingScheduleAssignmentId,
  ] = useState<string | null>(null);

  const [
    scheduleErrorMessage,
    setScheduleErrorMessage,
  ] = useState("");

  async function loadAssignments() {
    try {
      setIsLoading(true);
      setErrorMessage("");

      const rows = await getReceivedAssignments();

      setAssignments(rows);
    } catch (error) {
      console.error(error);

      setErrorMessage(
        "받은 배정 요청을 불러오지 못했습니다. 로그인 상태와 백엔드 서버를 확인해 주세요."
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadAssignments();
  }, []);

  async function handleAssignmentResponse(
    assignment: CaregiverAssignment,
    action: "accept" | "reject"
  ) {
    if (assignment.status !== "REQUESTED") {
      return;
    }

    if (
      action === "reject" &&
      !window.confirm(
        `${assignment.patient_name ?? "해당 환자"}의 배정 요청을 거절하시겠습니까?`
      )
    ) {
      return;
    }

    try {
      setWorkingAssignmentId(assignment.id);
      setMessage("");
      setErrorMessage("");

      const updatedAssignment =
        await (action === "accept"
          ? acceptReceivedAssignment(assignment.id)
          : rejectReceivedAssignment(assignment.id));

      setAssignments((current) =>
        current.map((item) =>
          item.id === updatedAssignment.id
            ? updatedAssignment
            : item
        )
      );

      setMessage(
        action === "accept"
          ? `${updatedAssignment.patient_name ?? "환자"}의 배정 요청을 수락했습니다.`
          : `${updatedAssignment.patient_name ?? "환자"}의 배정 요청을 거절했습니다.`
      );
    } catch (error) {
      console.error(error);

      setErrorMessage(
        action === "accept"
          ? getRequestErrorMessage(
              error,
              "배정 요청을 수락하지 못했습니다."
            )
          : getRequestErrorMessage(
              error,
              "배정 요청을 거절하지 못했습니다."
            )
      );
    } finally {
      setWorkingAssignmentId(null);
    }
  }

  async function handleStartCare(
    assignment: CaregiverAssignment
  ) {
    if (
      assignment.status !==
      "ACCEPTED"
    ) {
      return;
    }

    const patientName =
      assignment.patient_name ??
      "해당 환자";

    const confirmed =
      window.confirm(
        `${patientName} 환자의 ` +
        "돌봄을 시작하시겠습니까?\n\n" +
        "돌봄을 시작하면 상태가 " +
        "'돌봄 진행 중'으로 변경되고 " +
        "돌봄 기록을 작성할 수 있습니다."
      );

    if (!confirmed) {
      return;
    }

    try {
      setWorkingAssignmentId(
        assignment.id
      );

      setMessage("");
      setErrorMessage("");

      const updatedAssignment =
        await startAcceptedAssignment(
          assignment.id
        );

      setAssignments(
        (current) =>
          current.map(
            (item) =>
              item.id ===
              updatedAssignment.id
                ? updatedAssignment
                : item
          )
      );

      setMessage(
        `${updatedAssignment.patient_name ?? "환자"}의 돌봄을 시작했습니다.`
      );

    } catch (error) {
      console.error(error);

      setErrorMessage(
        getRequestErrorMessage(
          error,
          "돌봄을 시작하지 못했습니다. 배정 기간과 현재 상태를 확인해 주세요."
        )
      );

    } finally {
      setWorkingAssignmentId(
        null
      );
    }
  }

  async function handleRequestCompletion(
    assignment: CaregiverAssignment
  ) {
    if (
      assignment.status !== "ACTIVE" ||
      assignment.caregiver_completion_requested_at
    ) {
      return;
    }

    if (
      getKoreaDateKey() <
      assignment.end_date
    ) {
      return;
    }

    const patientName =
      assignment.patient_name ??
      "해당 환자";

    const confirmed =
      window.confirm(
        `${patientName} 환자의 돌봄 완료를 요청하시겠습니까?\n\n` +
          "요청 후에는 돌봄 기록을 수정할 수 없으며, " +
          "보호자가 확인하고 리뷰를 작성하면 최종 완료됩니다."
      );

    if (!confirmed) {
      return;
    }

    try {
      setWorkingAssignmentId(
        assignment.id
      );
      setMessage("");
      setErrorMessage("");

      const updatedAssignment =
        await requestAssignmentCompletion(
          assignment.id
        );

      setAssignments((current) =>
        current.map((item) =>
          item.id ===
          updatedAssignment.id
            ? updatedAssignment
            : item
        )
      );

      setMessage(
        `${
          updatedAssignment.patient_name ??
          "환자"
        }의 돌봄 완료 확인을 보호자에게 요청했습니다.`
      );
    } catch (error) {
      console.error(error);

      setErrorMessage(
        getRequestErrorMessage(
          error,
          "돌봄 완료 요청을 처리하지 못했습니다."
        )
      );
    } finally {
      setWorkingAssignmentId(
        null
      );
    }
  }

  async function handleOpenSchedule(
    assignment: CaregiverAssignment
  ) {
    if (
      !canViewAssignmentSchedule(
        assignment.status
      )
    ) {
      return;
    }

    try {
      setLoadingScheduleAssignmentId(
        assignment.id
      );
      setScheduleErrorMessage("");
      setSelectedSchedule(null);

      const schedule =
        await getAssignmentSchedule(assignment.id);

      setSelectedSchedule(schedule);
    } catch (error) {
      console.error(error);

      setScheduleErrorMessage(
        "케어 계획을 불러오지 못했습니다. 최종 승인 상태와 배정 상태를 확인해 주세요."
      );
    } finally {
      setLoadingScheduleAssignmentId(null);
    }
  }

  return (
    <>
      <header className="mb-6 rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#b85c3d]">
              CareAdvisor 간병인
            </p>

            <h1 className="mt-2 text-3xl font-bold text-slate-900">
              받은 배정 요청
            </h1>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              보호자가 보낸 돌봄 요청을 확인하고
              수락할 수 있습니다. 진행 중인 돌봄은
              배정 종료일부터 완료 확인을 요청할 수
              있습니다.
            </p>
          </div>

          <Link
            href="/caregiver"
            className="w-fit rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
          >
            대시보드로 돌아가기
          </Link>
        </div>
      </header>

      <section className="mb-6 grid gap-4 sm:grid-cols-3">
        <SummaryCard
          label="전체 요청"
          value={assignments.length}
        />

        <SummaryCard
          label="수락 대기"
          value={pendingCount}
        />

        <SummaryCard
          label="수락·진행"
          value={acceptedCount}
        />
      </section>

      {message && (
        <section className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {message}
        </section>
      )}

      {errorMessage && (
        <section className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
          {errorMessage}
        </section>
      )}

      {scheduleErrorMessage && (
        <section className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
          {scheduleErrorMessage}
        </section>
      )}

      <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#ead7c8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              요청 목록
            </h2>

            <p className="mt-1 text-sm text-slate-400">
              배정 요청의 수락부터 돌봄 시작,
              완료 요청까지 현재 진행 상태를
              관리할 수 있습니다.
            </p>
          </div>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.target.value as StatusFilter
              )
            }
            aria-label="배정 요청 상태 필터"
            className="rounded-xl border border-[#ddcdbd] bg-white px-4 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-[#b85c3d]"
          >
            <option value="ALL">전체 상태</option>
            <option value="REQUESTED">
              수락 대기
            </option>
            <option value="ACCEPTED">
              수락 완료
            </option>
            <option value="REJECTED">거절</option>
            <option value="ACTIVE">
              돌봄 진행 중
            </option>
            <option value="CANCELLED">취소</option>
            <option value="COMPLETED">
              돌봄 완료
            </option>
          </select>
        </div>

        <div className="p-5">
          {isLoading ? (
            <p className="py-12 text-center font-semibold text-slate-500">
              받은 요청을 불러오는 중입니다.
            </p>
          ) : filteredAssignments.length === 0 ? (
            <p className="py-12 text-center font-semibold text-slate-400">
              표시할 배정 요청이 없습니다.
            </p>
          ) : (
            <div className="space-y-4">
              {filteredAssignments.map(
                (assignment) => {
                  const isWorking =
                    workingAssignmentId ===
                    assignment.id;

                  return (
                    <article
                      key={assignment.id}
                      className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-5"
                    >
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-xl font-bold text-slate-900">
                              {assignment.patient_name ??
                                "이름 미입력"}
                            </h3>

                            {assignment.patient_gender && (
                              <span className="text-sm text-slate-400">
                                {assignment.patient_gender}
                              </span>
                            )}

                            {assignment.status ===
                              "ACTIVE" &&
                            assignment.caregiver_completion_requested_at ? (
                              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-700">
                                완료 확인 대기
                              </span>
                            ) : (
                              <StatusBadge
                                status={
                                  assignment.status
                                }
                              />
                            )}
                          </div>

                          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                            <InfoRow
                              label="보호자"
                              value={
                                assignment.guardian_name ??
                                "-"
                              }
                            />

                            <InfoRow
                              label="요청 시급"
                              value={formatWon(
                                assignment.hourly_rate
                              )}
                            />

                            <InfoRow
                              label="요청 기간"
                              value={formatPeriod(
                                assignment.start_date,
                                assignment.end_date
                              )}
                            />

                            <InfoRow
                              label="요청 일시"
                              value={formatDateTime(
                                assignment.requested_at
                              )}
                            />
                          </dl>

                          <div className="mt-4 rounded-xl border border-[#ead7c8] bg-white px-4 py-3">
                            <p className="text-xs font-semibold text-slate-400">
                              보호자 전달 메모
                            </p>

                            <p className="mt-2 text-sm leading-6 text-slate-600">
                              {assignment.memo ||
                                "등록된 메모가 없습니다."}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap justify-end gap-2">
                          {canViewAssignmentSchedule(
                            assignment.status
                          ) && (
                            <button
                              type="button"
                              disabled={
                                loadingScheduleAssignmentId !==
                                  null ||
                                workingAssignmentId !== null
                              }
                              onClick={() =>
                                void handleOpenSchedule(
                                  assignment
                                )
                              }
                              className="whitespace-nowrap rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {loadingScheduleAssignmentId ===
                              assignment.id
                                ? "불러오는 중"
                                : "케어 스케줄"}
                            </button>
                          )}

                          {assignment.status ===
                            "REQUESTED" && (
                            <>
                              <button
                                type="button"
                                disabled={
                                  workingAssignmentId !==
                                    null ||
                                  loadingScheduleAssignmentId !==
                                    null
                                }
                                onClick={() =>
                                  void handleAssignmentResponse(
                                    assignment,
                                    "accept"
                                  )
                                }
                                className="w-24 whitespace-nowrap rounded-xl bg-[#b85c3d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {isWorking
                                  ? "처리 중"
                                  : "수락"}
                              </button>

                              <button
                                type="button"
                                disabled={
                                  workingAssignmentId !==
                                    null ||
                                  loadingScheduleAssignmentId !==
                                    null
                                }
                                onClick={() =>
                                  void handleAssignmentResponse(
                                    assignment,
                                    "reject"
                                  )
                                }
                                className="w-24 whitespace-nowrap rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {isWorking
                                  ? "처리 중"
                                  : "거절"}
                              </button>
                            </>
                          )}

                          {assignment.status ===
                            "ACCEPTED" && (
                            <button
                              type="button"
                              disabled={
                                workingAssignmentId !==
                                  null ||
                                loadingScheduleAssignmentId !==
                                  null ||
                                !isTodayWithinAssignment(
                                  assignment
                                )
                              }
                              title={
                                isTodayWithinAssignment(
                                  assignment
                                )
                                  ? "돌봄을 시작합니다."
                                  : "배정 시작일부터 종료일 사이에만 돌봄을 시작할 수 있습니다."
                              }
                              onClick={() =>
                                void handleStartCare(
                                  assignment
                                )
                              }
                              className="whitespace-nowrap rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                            >
                              {isWorking
                                ? "처리 중"
                                : isTodayWithinAssignment(
                                      assignment
                                    )
                                  ? "돌봄 시작"
                                  : getKoreaDateKey() <
                                      assignment.start_date
                                    ? "시작일 전"
                                    : "기간 종료"}
                            </button>
                          )}

                          {assignment.status ===
                            "ACTIVE" && (
                            <>
                              {assignment
                                .caregiver_completion_requested_at ? (
                                <button
                                  type="button"
                                  disabled
                                  className="whitespace-nowrap rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700 disabled:cursor-not-allowed"
                                >
                                  보호자 확인 대기
                                </button>
                              ) : (
                                <>
                                  <Link
                                    href={
                                      (
                                        "/caregiver/" +
                                        "care-records" +
                                        `?assignmentId=${encodeURIComponent(
                                          assignment.id
                                        )}` +
                                        `&patientId=${encodeURIComponent(
                                          assignment.patient_id
                                        )}` +
                                        `&careDate=${encodeURIComponent(
                                          getKoreaDateKey()
                                        )}`
                                      )
                                    }
                                    className="whitespace-nowrap rounded-xl bg-[#b85c3d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
                                  >
                                    돌봄 기록 작성
                                  </Link>

                                  <button
                                    type="button"
                                    disabled={
                                      workingAssignmentId !==
                                        null ||
                                      loadingScheduleAssignmentId !==
                                        null ||
                                      getKoreaDateKey() <
                                        assignment.end_date
                                    }
                                    title={
                                      getKoreaDateKey() >=
                                      assignment.end_date
                                        ? "보호자에게 돌봄 완료 확인을 요청합니다."
                                        : "배정 종료일 이후에 돌봄 완료를 요청할 수 있습니다."
                                    }
                                    onClick={() =>
                                      void handleRequestCompletion(
                                        assignment
                                      )
                                    }
                                    className="whitespace-nowrap rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                                  >
                                    {isWorking
                                      ? "처리 중"
                                      : getKoreaDateKey() >=
                                          assignment.end_date
                                        ? "돌봄 완료"
                                        : "종료일 전"}
                                  </button>
                                </>
                              )}
                            </>
                          )}

                          {!canViewAssignmentSchedule(
                            assignment.status
                          ) && (
                            <span className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-400">
                              처리 완료
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                }
              )}
            </div>
          )}
        </div>
      </section>
      {selectedSchedule && (
        <CareScheduleModal
          schedule={selectedSchedule}
          onClose={() =>
            setSelectedSchedule(null)
          }
        />
      )}
    </>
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

  const [
    openDayIndexes,
    setOpenDayIndexes,
  ] = useState<number[]>([]);

  const vipPlan =
    schedule.result.vipPlan;

  useEffect(() => {
    setOpenDayIndexes([]);
  }, [schedule.assignment_id]);

  function toggleDay(dayIndex: number) {
    setOpenDayIndexes((current) =>
      current.includes(dayIndex)
        ? current.filter(
            (index) =>
              index !== dayIndex
          )
        : [
            ...current,
            dayIndex,
          ]
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <section className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex flex-col gap-4 border-b border-[#ead7c8] pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#b85c3d]">
              최종 승인 케어 계획
            </p>

            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              {schedule.patient_name}
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              관리자 검토와 최종 승인이 완료된
              돌봄 계획입니다.
            </p>
          </div>

          <StatusBadge
            status={
              schedule.assignment_status
            }
          />
        </div>

        <dl className="mt-5 grid gap-4 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-5 text-sm sm:grid-cols-3">
          <InfoRow
            label="배정 기간"
            value={formatPeriod(
              schedule.start_date,
              schedule.end_date
            )}
          />

          <InfoRow
            label="최종 승인일"
            value={
              schedule.approved_at
                ? formatDateTime(
                    schedule.approved_at
                  )
                : "-"
            }
          />

          <InfoRow
            label="배정 상태"
            value={
              statusLabel[
                schedule.assignment_status
              ]
            }
          />
        </dl>

        {vipPlan && (
          <section className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-5">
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
          <div>
            <h3 className="text-xl font-bold text-slate-900">
              주간 돌봄 일정
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              요일을 선택하면 상세 돌봄 계획을
              확인할 수 있습니다.
            </p>
          </div>

          <div className="mt-4 grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {orderedWeeklySchedule.map(
              (
                daySchedule,
                dayIndex
              ) => {
                const isOpen =
                  openDayIndexes.includes(
                    dayIndex
                  );

                const panelId =
                  `care-schedule-${schedule.assignment_id}-${dayIndex}`;

                return (
                  <article
                    key={daySchedule.day}
                    className="overflow-hidden rounded-2xl border border-[#ead7c8] bg-white shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        toggleDay(dayIndex)
                      }
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      className="flex w-full items-center justify-between gap-3 bg-[#fffaf6] px-4 py-4 text-left transition hover:bg-[#fff1e8]"
                    >
                      <div>
                        <h4 className="text-lg font-bold text-slate-900">
                          {daySchedule.day}
                        </h4>

                        <p className="mt-1 text-xs text-slate-400">
                          일정{" "}
                          {
                            daySchedule
                              .tasks.length
                          }
                          개
                        </p>
                      </div>

                      <span
                        aria-hidden="true"
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#ead7c8] bg-white text-sm font-bold text-[#b85c3d] transition-transform ${
                          isOpen
                            ? "rotate-180"
                            : ""
                        }`}
                      >
                        ▼
                      </span>
                    </button>

                    {isOpen && (
                      <div
                        id={panelId}
                        className="border-t border-[#ead7c8]"
                      >
                        {daySchedule.tasks
                          .length === 0 ? (
                          <p className="p-5 text-sm text-slate-400">
                            등록된 일정이
                            없습니다.
                          </p>
                        ) : (
                          <div className="divide-y divide-[#f0e2d6]">
                            {daySchedule.tasks.map(
                              (
                                task,
                                taskIndex
                              ) => (
                                <div
                                  key={`${daySchedule.day}-${task.time ?? "time"}-${task.title ?? "task"}-${taskIndex}`}
                                  className="p-4"
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      {task.time && (
                                        <p className="font-bold text-slate-900">
                                          {
                                            task.time
                                          }
                                        </p>
                                      )}

                                      <div className="mt-2 flex flex-wrap items-center gap-2">
                                        {task.category && (
                                          <span className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-600">
                                            {
                                              task.category
                                            }
                                          </span>
                                        )}

                                        <span className="font-semibold text-slate-800">
                                          {task.title ||
                                            "돌봄 일정"}
                                        </span>
                                      </div>
                                    </div>

                                    {task.priority && (
                                      <span className="shrink-0 rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-600">
                                        {
                                          task.priority
                                        }
                                      </span>
                                    )}
                                  </div>

                                  {task.detail && (
                                    <p className="mt-3 text-sm leading-6 text-slate-500">
                                      {
                                        task.detail
                                      }
                                    </p>
                                  )}

                                  {task.reason && (
                                    <p className="mt-2 text-xs leading-5 text-slate-400">
                                      선정 이유:{" "}
                                      {
                                        task.reason
                                      }
                                    </p>
                                  )}
                                </div>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              }
            )}
          </div>
        </section>

        <div className="mt-6 flex justify-end border-t border-[#ead7c8] pt-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#ddcdbd] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
          >
            닫기
          </button>
        </div>
      </section>
    </div>
  );
}

function SummaryCard({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-2xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <p className="text-sm font-semibold text-slate-400">
        {label}
      </p>

      <p className="mt-3 text-3xl font-bold text-slate-900">
        {value}
      </p>
    </div>
  );
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <dt className="text-xs font-semibold text-slate-400">
        {label}
      </dt>

      <dd className="mt-1 font-semibold text-slate-700">
        {value}
      </dd>
    </div>
  );
}

function StatusBadge({
  status,
}: {
  status: AssignmentStatus;
}) {
  const className =
    status === "REQUESTED"
      ? "border-yellow-200 bg-yellow-50 text-yellow-700"
      : status === "ACCEPTED"
        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
        : status === "REJECTED"
          ? "border-red-200 bg-red-50 text-red-600"
          : status === "ACTIVE"
            ? "border-blue-200 bg-blue-50 text-blue-600"
            : status === "COMPLETED"
              ? "border-purple-200 bg-purple-50 text-purple-600"
              : "border-slate-200 bg-slate-50 text-slate-500";

  return (
    <span
      className={`rounded-lg border px-2 py-1 text-xs font-semibold ${className}`}
    >
      {statusLabel[status]}
    </span>
  );
}

function formatWon(
  value: string | number | null
): string {
  if (value === null) {
    return "-";
  }

  const numberValue = Number(value);

  if (!Number.isFinite(numberValue)) {
    return "-";
  }

  return `${numberValue.toLocaleString("ko-KR")}원`;
}

function formatPeriod(
  startDate: string | null,
  endDate: string | null
): string {
  if (!startDate && !endDate) {
    return "기간 미정";
  }

  if (startDate && !endDate) {
    return `${formatDate(startDate)}부터`;
  }

  if (!startDate && endDate) {
    return `${formatDate(endDate)}까지`;
  }

  return `${formatDate(startDate!)} ~ ${formatDate(
    endDate!
  )}`;
}

function formatDate(
  value: string
): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("ko-KR");
}

function formatDateTime(
  value: string
): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getKoreaDateKey() {
  const parts =
    new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone: "Asia/Seoul",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }
    ).formatToParts(
      new Date()
    );

  const values =
    Object.fromEntries(
      parts.map(
        (part) => [
          part.type,
          part.value,
        ]
      )
    );

  return (
    `${values.year}-` +
    `${values.month}-` +
    `${values.day}`
  );
}

function isTodayWithinAssignment(
  assignment: CaregiverAssignment
) {
  const today =
    getKoreaDateKey();

  return (
    assignment.start_date
    <= today &&
    today
    <= assignment.end_date
  );
}

function getRequestErrorMessage(
  error: unknown,
  fallback: string
) {
  if (
    !(error instanceof Error)
  ) {
    return fallback;
  }

  try {
    const parsed =
      JSON.parse(
        error.message
      ) as {
        detail?: unknown;
      };

    if (
      typeof parsed.detail ===
      "string"
    ) {
      return parsed.detail;
    }

  } catch {
    // JSON 형식이 아닌 오류는
    // 일반 오류 메시지를 사용합니다.
  }

  return (
    error.message.trim()
    || fallback
  );
}