"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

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

  hourly_rate: string | number | null;
  start_date: string | null;
  end_date: string | null;
  status: AssignmentStatus;
  memo: string | null;

  requested_by: string | null;
  approved_by: string | null;
  cancelled_by: string | null;

  requested_at: string;
  approved_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
};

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

export default function CoordinatorRequestsPage() {
  const [assignments, setAssignments] =
    useState<Assignment[]>([]);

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

  async function loadAssignments() {
    try {
      setIsLoading(true);
      setErrorMessage("");

      const rows = await apiClient<Assignment[]>(
        "/api/caregivers/assignments/received?limit=100"
      );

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
    assignment: Assignment,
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
        await apiClient<Assignment>(
          `/api/caregivers/assignments/${assignment.id}/${action}`,
          {
            method: "PATCH",
          }
        );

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
          ? "배정 요청을 수락하지 못했습니다. 이미 처리된 요청인지 확인해 주세요."
          : "배정 요청을 거절하지 못했습니다. 이미 처리된 요청인지 확인해 주세요."
      );
    } finally {
      setWorkingAssignmentId(null);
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
              수락하거나 거절할 수 있습니다.
            </p>
          </div>

          <Link
            href="/coordinator"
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

      <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#ead7c8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              요청 목록
            </h2>

            <p className="mt-1 text-sm text-slate-400">
              수락 대기 중인 요청만 수락 또는
              거절할 수 있습니다.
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

                            <StatusBadge
                              status={
                                assignment.status
                              }
                            />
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

                        <div className="flex shrink-0 gap-2">
                          {assignment.status ===
                          "REQUESTED" ? (
                            <>
                              <button
                                type="button"
                                disabled={
                                  workingAssignmentId !==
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

                              <button
                                type="button"
                                disabled={
                                  workingAssignmentId !==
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
                            </>
                          ) : (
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
    </>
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