"use client";

import { useEffect, useMemo, useState } from "react";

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
  requested_at: string;
  approved_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
};

type Caregiver = {
  id: string;
  name: string;
  phone: string | null;
  base_hourly_rate: string | null;
  status: string;
};

const statusOptions: { label: string; value: AssignmentStatus }[] = [
  { label: "요청됨", value: "REQUESTED" },
  { label: "수락됨", value: "ACCEPTED" },
  { label: "거절됨", value: "REJECTED" },
  { label: "진행중", value: "ACTIVE" },
  { label: "완료", value: "COMPLETED" },
  { label: "취소됨", value: "CANCELLED" },
];

const statusLabel: Record<AssignmentStatus, string> = {
  REQUESTED: "요청됨",
  ACCEPTED: "수락됨",
  REJECTED: "거절됨",
  ACTIVE: "진행중",
  COMPLETED: "완료",
  CANCELLED: "취소됨",
};

const genderLabel: Record<string, string> = {
  FEMALE: "여자",
  MALE: "남자",
  OTHER: "기타",
};

function buildAssignmentQuery(status: string) {
  const query = new URLSearchParams({ limit: "100" });
  if (status) {
    query.set("status", status);
  }
  return query.toString();
}

function formatMoney(value: string | null) {
  if (!value) {
    return "-";
  }

  const numberValue = Number(value);
  if (Number.isNaN(numberValue)) {
    return value;
  }

  return `${numberValue.toLocaleString("ko-KR")}원`;
}

function formatDate(value: string | null) {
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
  }).format(date);
}

export default function AdminAssignmentsPage() {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [caregivers, setCaregivers] = useState<Caregiver[]>([]);
  const [statusFilter, setStatusFilter] = useState<AssignmentStatus | "">("ACTIVE");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [editCaregiverId, setEditCaregiverId] = useState("");
  const [editStatus, setEditStatus] = useState<AssignmentStatus>("ACTIVE");
  const [editHourlyRate, setEditHourlyRate] = useState("");
  const [editStartDate, setEditStartDate] = useState("");
  const [editEndDate, setEditEndDate] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const activeCaregivers = useMemo(
    () => caregivers.filter((caregiver) => caregiver.status === "ACTIVE"),
    [caregivers]
  );

  async function loadAssignments(nextStatus = statusFilter) {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const query = buildAssignmentQuery(nextStatus);
      const result = await apiClient<Assignment[]>(`/api/admin/caregiver-assignments?${query}`);
      setAssignments(result);
    } catch (error) {
      console.error(error);
      setErrorMessage("배정 목록을 불러오지 못했습니다. 관리자 권한과 서버 상태를 확인해 주세요.");
    } finally {
      setIsLoading(false);
    }
  }

  async function loadCaregivers() {
    try {
      const result = await apiClient<Caregiver[]>("/api/admin/caregivers?limit=100&status=ACTIVE");
      setCaregivers(result);
    } catch (error) {
      console.error(error);
    }
  }

  useEffect(() => {
    void loadAssignments("ACTIVE");
    void loadCaregivers();
    // 최초 로딩만 수행하고 이후 필터 변경은 select handler에서 명시적으로 처리합니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeStatusFilter(value: AssignmentStatus | "") {
    setStatusFilter(value);
    void loadAssignments(value);
  }

  function openEditModal(assignment: Assignment) {
    setEditingAssignment(assignment);
    setEditCaregiverId(assignment.caregiver_id);
    setEditStatus(assignment.status);
    setEditHourlyRate(assignment.hourly_rate ?? "");
    setEditStartDate(assignment.start_date ?? "");
    setEditEndDate(assignment.end_date ?? "");
    setErrorMessage("");
  }

  function closeEditModal() {
    if (isSaving) {
      return;
    }
    setEditingAssignment(null);
  }

  async function saveAssignment() {
    if (!editingAssignment) {
      return;
    }

    try {
      setIsSaving(true);
      setErrorMessage("");
      await apiClient(`/api/admin/caregiver-assignments/${editingAssignment.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          caregiver_id: editCaregiverId,
          status: editStatus,
          hourly_rate: editHourlyRate || null,
          start_date: editStartDate || null,
          end_date: editEndDate || null,
        }),
      });
      setEditingAssignment(null);
      await loadAssignments(statusFilter);
    } catch (error) {
      console.error(error);
      setErrorMessage("배정 수정에 실패했습니다. 입력값과 상태를 확인해 주세요.");
    } finally {
      setIsSaving(false);
    }
  }

  async function cancelAssignment(assignment: Assignment) {
    const confirmed = window.confirm("이 배정을 강제 취소하시겠습니까?");
    if (!confirmed) {
      return;
    }

    try {
      setErrorMessage("");
      await apiClient(`/api/admin/caregiver-assignments/${assignment.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "CANCELLED" }),
      });
      await loadAssignments(statusFilter);
    } catch (error) {
      console.error(error);
      setErrorMessage("배정 취소에 실패했습니다. 상태를 확인해 주세요.");
    }
  }

  return (
    <>
      <header className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">배정 관리</h1>
      </header>

      <section className="rounded-lg border border-[#ead7c8] bg-white p-5 shadow-sm">
        <select
          value={statusFilter}
          onChange={(event) => changeStatusFilter(event.target.value as AssignmentStatus | "")}
          className="min-w-[160px] rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
        >
          <option value="">전체</option>
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </section>

      <section className="mt-4 overflow-hidden rounded-lg border border-[#ead7c8] bg-white shadow-sm">
        {errorMessage && (
          <div className="m-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
            {errorMessage}
          </div>
        )}

        <div>
          <table className="w-full table-fixed border-collapse text-left text-sm">
            <colgroup>
              <col className="w-[11%]" />
              <col className="w-[7%]" />
              <col className="w-[12%]" />
              <col className="w-[9%]" />
              <col className="w-[10%]" />
              <col className="w-[11%]" />
              <col className="w-[11%]" />
              <col className="w-[10%]" />
              <col className="w-[19%]" />
            </colgroup>
            <thead>
              <tr className="border-b border-[#ead7c8] bg-[#fbfaf8] text-slate-700">
                <th className="px-4 py-3 font-bold">환자</th>
                <th className="px-4 py-3 font-bold">성별</th>
                <th className="px-4 py-3 font-bold">간병인</th>
                <th className="px-4 py-3 font-bold">상태</th>
                <th className="px-4 py-3 font-bold">시급</th>
                <th className="px-4 py-3 font-bold">시작일</th>
                <th className="px-4 py-3 font-bold">종료일</th>
                <th className="px-4 py-3 font-bold">스케줄/청구</th>
                <th className="px-4 py-3 font-bold">관리</th>
              </tr>
            </thead>

            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                    배정 목록을 불러오는 중입니다.
                  </td>
                </tr>
              ) : assignments.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                    표시할 배정이 없습니다.
                  </td>
                </tr>
              ) : (
                assignments.map((assignment) => (
                  <tr
                    key={assignment.id}
                    className="border-b border-[#ead7c8] text-slate-700 last:border-b-0 hover:bg-[#fffaf6]"
                  >
                    <td className="px-4 py-4 font-semibold text-slate-900">
                      {assignment.patient_name ?? "-"}
                    </td>
                    <td className="px-4 py-4">
                      {assignment.patient_gender
                        ? genderLabel[assignment.patient_gender] ?? assignment.patient_gender
                        : "-"}
                    </td>
                    <td className="px-4 py-4">{assignment.caregiver_name ?? "-"}</td>
                    <td className="px-4 py-4">
                      <span
                        className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                          assignment.status === "CANCELLED" ||
                          assignment.status === "REJECTED"
                            ? "border-red-200 bg-red-50 text-red-700"
                            : assignment.status === "COMPLETED"
                              ? "border-slate-200 bg-slate-50 text-slate-700"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {statusLabel[assignment.status]}
                      </span>
                    </td>
                    <td className="px-4 py-4">{formatMoney(assignment.hourly_rate)}</td>
                    <td className="px-4 py-4">{formatDate(assignment.start_date)}</td>
                    <td className="px-4 py-4">{formatDate(assignment.end_date)}</td>
                    <td className="px-4 py-4">- / -</td>
                    <td className="px-4 py-4">
                      <div className="flex flex-nowrap gap-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(assignment)}
                          className="shrink-0 rounded-md border border-[#ddcdbd] bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          onClick={() => void cancelAssignment(assignment)}
                          disabled={assignment.status === "CANCELLED"}
                          className="shrink-0 rounded-md border border-[#ddcdbd] bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-red-300 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          강제 취소
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {editingAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4">
          <div className="w-full max-w-xl rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  배정 수정 - {editingAssignment.patient_name ?? "-"}
                </h2>
                <p className="mt-2 text-sm text-slate-600">환자</p>
                <p className="mt-2 text-sm text-slate-900">
                  {editingAssignment.patient_name ?? "-"} ·{" "}
                  {editingAssignment.patient_gender
                    ? genderLabel[editingAssignment.patient_gender] ??
                      editingAssignment.patient_gender
                    : "-"}
                </p>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                className="text-2xl leading-none text-slate-400 hover:text-slate-700"
                aria-label="닫기"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">* 케어기버</span>
                <select
                  value={editCaregiverId}
                  onChange={(event) => setEditCaregiverId(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
                >
                  {activeCaregivers.map((caregiver) => (
                    <option key={caregiver.id} value={caregiver.id}>
                      {caregiver.name}
                      {caregiver.phone ? ` (${caregiver.phone})` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-slate-700">* 상태</span>
                <select
                  value={editStatus}
                  onChange={(event) => setEditStatus(event.target.value as AssignmentStatus)}
                  className="mt-2 w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
                >
                  {statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-slate-700">* 시급 (원)</span>
                <input
                  value={editHourlyRate}
                  onChange={(event) => setEditHourlyRate(event.target.value)}
                  inputMode="numeric"
                  className="mt-2 w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-sm font-semibold text-slate-700">시작일</span>
                  <input
                    type="date"
                    value={editStartDate}
                    onChange={(event) => setEditStartDate(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-semibold text-slate-700">종료일</span>
                  <input
                    type="date"
                    value={editEndDate}
                    onChange={(event) => setEditEndDate(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
                  />
                </label>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeEditModal}
                disabled={isSaving}
                className="rounded-lg border border-[#ddcdbd] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-50"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => void saveAssignment()}
                disabled={isSaving || !editCaregiverId}
                className="rounded-lg bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:opacity-50"
              >
                저장
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
