"use client";

import { useEffect, useRef, useState } from "react";

import { apiClient } from "@/lib/apiClient";

type AuditLog = {
  id: string;
  actor_user_id: string | null;
  actor_name: string | null;
  actor_role: string;
  actor_account_role: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  target_user_id: string | null;
  target_user_name: string | null;
  request_id: string | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

type AuditLogListResponse = {
  items: AuditLog[];
  total: number;
  skip: number;
  limit: number;
  snapshot_at: string;
};

type AuditSortBy = "created_at" | "action" | "actor_role" | "target_type";
type AuditSortOrder = "asc" | "desc";

const PAGE_SIZE = 20;

const targetTypeLabels: Record<string, string> = {
  USER: "사용자",
  SURVEY_RESPONSE: "설문 응답",
  AI_REPORT: "AI 보고서",
  REPORT_REVISION: "검토본",
  FINAL_RESULT: "최종 결과",
  SYSTEM: "시스템",
};

const actionLabels: Record<string, string> = {
  USER_REGISTERED: "사용자 가입",
  USER_LOGGED_IN: "사용자 로그인",
  USER_LOGIN_FAILED: "로그인 실패",
  SURVEY_RESPONSE_SUBMITTED: "설문 응답 제출",
  ADMIN_CREATED_AI_REPORT: "AI 보고서 생성",
  ADMIN_TRIGGERED_AI_GENERATION: "AI 생성 실행",
  ADMIN_VIEWED_AI_REPORT: "AI 보고서 조회",
  ADMIN_CREATED_REPORT_REVISION: "검토본 생성",
  ADMIN_UPDATED_REPORT_REVISION: "검토본 수정",
  ADMIN_APPROVED_REPORT_REVISION: "검토본 최종 승인",
  USER_VIEWED_FINAL_RESULT: "최종 결과 조회",
  ADMIN_VIEWED_AUDIT_LOG: "감사 로그 조회",
  AI_GENERATION_FAILED: "AI 생성 실패",
  ADMIN_VIEWED_SURVEY_RESPONSE: "설문 응답 조회",
  USER_ACCOUNT_DISABLED: "사용자 계정 비활성화",
  USER_REQUESTED_AI_REPORT: "AI 보고서 생성 요청",
  ADMIN_DELETED_AI_REQUEST: "AI 생성 요청 삭제",
};

const roleLabels: Record<string, string> = {
  ADMIN: "관리자",
  GUARDIAN: "보호자",
  CAREGIVER: "간병인",
  USER: "사용자",
  SYSTEM: "시스템",
};

const metadataKeyLabels: Record<string, string> = {
  endpoint: "기능",
  success: "성공 여부",
  count: "건수",
  status_before: "이전 상태",
  status_after: "변경 상태",
  safe_failure_category: "실패 분류",
  ai_report_id: "AI 보고서 ID",
  survey_response_id: "설문 응답 ID",
  report_revision_id: "검토본 ID",
  result_id: "결과 ID",
};

const targetTypeOptions = Object.entries(targetTypeLabels).map(
  ([value, label]) => ({ value, label })
);

const actionOptions = Object.keys(actionLabels);

function buildAuditQuery({
  targetType,
  action,
  sortBy,
  sortOrder,
  page,
  snapshotAt,
}: {
  targetType: string;
  action: string;
  sortBy: AuditSortBy;
  sortOrder: AuditSortOrder;
  page: number;
  snapshotAt: string | null;
}) {
  const query = new URLSearchParams({
    skip: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
    sort_by: sortBy,
    sort_order: sortOrder,
  });

  if (targetType) {
    query.set("target_type", targetType);
  }
  if (action.trim()) {
    query.set("action", action.trim());
  }
  if (snapshotAt) {
    query.set("created_to", snapshotAt);
  }

  return query.toString();
}

function formatDateTime(value: string) {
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
    second: "2-digit",
  }).format(date);
}

function shortId(value: string | null) {
  if (!value) {
    return "-";
  }

  return value.length > 18 ? `${value.slice(0, 18)}...` : value;
}

function roleBadgeClass(role: string) {
  if (role === "ADMIN") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  if (role === "GUARDIAN" || role === "USER") {
    return "border-blue-200 bg-blue-50 text-blue-700";
  }
  if (role === "CAREGIVER") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  return "border-slate-200 bg-slate-50 text-slate-700";
}

function actorDisplayRole(auditLog: AuditLog) {
  return auditLog.actor_account_role ?? auditLog.actor_role;
}

function actorDisplayName(auditLog: AuditLog) {
  if (auditLog.actor_name) {
    return auditLog.actor_name;
  }
  return auditLog.actor_role === "SYSTEM" ? "시스템" : "알 수 없음";
}

function actionBadgeClass(action: string) {
  if (action.includes("FAILED") || action.includes("DISABLED")) {
    return "border-red-200 bg-red-50 text-red-700";
  }
  if (action.includes("APPROVED") || action.includes("SENT")) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (action.includes("VIEWED")) {
    return "border-sky-200 bg-sky-50 text-sky-700";
  }
  return "border-blue-200 bg-blue-50 text-blue-700";
}

function formatMetadataValue(value: unknown) {
  if (typeof value === "boolean") {
    return value ? "성공" : "실패";
  }
  return String(value);
}

function summarizeMetadata(metadata: Record<string, unknown> | null) {
  if (!metadata || Object.keys(metadata).length === 0) {
    return "-";
  }

  const safeEntries = Object.entries(metadata)
    .filter(
      ([, value]) =>
        value === null ||
        ["string", "number", "boolean"].includes(typeof value)
    )
    .slice(0, 4)
    .map(([key, value]) => {
      const label = metadataKeyLabels[key] ?? key;
      return `${label}: ${formatMetadataValue(value)}`;
    });

  return safeEntries.length > 0 ? safeEntries.join(", ") : "-";
}

export default function AdminAuditPage() {
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [targetType, setTargetType] = useState("");
  const [action, setAction] = useState("");
  const [sortBy, setSortBy] = useState<AuditSortBy>("created_at");
  const [sortOrder, setSortOrder] = useState<AuditSortOrder>("desc");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const snapshotAtRef = useRef<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  useEffect(() => {
    let isCancelled = false;
    const query = buildAuditQuery({
      targetType,
      action,
      sortBy,
      sortOrder,
      page,
      snapshotAt: snapshotAtRef.current,
    });

    const timer = window.setTimeout(async () => {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const result = await apiClient<AuditLogListResponse>(
          `/api/admin/audit-logs?${query}`
        );

        if (isCancelled) {
          return;
        }

        snapshotAtRef.current = result.snapshot_at;
        setTotal(result.total);
        setAuditLogs(result.items);
      } catch (error) {
        console.error(error);
        if (!isCancelled) {
          setAuditLogs([]);
          setTotal(0);
          setErrorMessage(
            "감사 로그를 불러오지 못했습니다. 관리자 권한과 서버 상태를 확인해 주세요."
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }, 250);

    return () => {
      isCancelled = true;
      window.clearTimeout(timer);
    };
  }, [targetType, action, sortBy, sortOrder, page]);

  function resetFilters() {
    snapshotAtRef.current = null;
    setTargetType("");
    setAction("");
    setSortBy("created_at");
    setSortOrder("desc");
    setPage(1);
  }

  return (
    <>
      <header className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">감사 로그</h1>
      </header>

      <section className="rounded-lg border border-[#ead7c8] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <select
            value={targetType}
            onChange={(event) => {
              snapshotAtRef.current = null;
              setTargetType(event.target.value);
              setPage(1);
            }}
            className="min-w-[180px] rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-600 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
          >
            <option value="">전체 엔티티</option>
            {targetTypeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <input
            value={action}
            onChange={(event) => {
              snapshotAtRef.current = null;
              setAction(event.target.value);
              setPage(1);
            }}
            list="audit-action-options"
            placeholder="액션 선택 또는 입력"
            className="w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15 lg:max-w-sm"
          />
          <datalist id="audit-action-options">
            {actionOptions.map((option) => (
              <option
                key={option}
                value={option}
                label={actionLabels[option]}
              />
            ))}
          </datalist>

          <select
            value={sortBy}
            onChange={(event) => {
              snapshotAtRef.current = null;
              setSortBy(event.target.value as AuditSortBy);
              setPage(1);
            }}
            aria-label="정렬 기준"
            className="min-w-[150px] rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-600 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
          >
            <option value="created_at">시간</option>
            <option value="action">액션</option>
            <option value="actor_role">사용자 역할</option>
            <option value="target_type">엔티티</option>
          </select>

          <select
            value={sortOrder}
            onChange={(event) => {
              snapshotAtRef.current = null;
              setSortOrder(event.target.value as AuditSortOrder);
              setPage(1);
            }}
            aria-label="정렬 방향"
            className="min-w-[130px] rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-600 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
          >
            <option value="desc">내림차순</option>
            <option value="asc">오름차순</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-[#ddcdbd] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
          >
            초기화
          </button>
        </div>
      </section>

      <section className="mt-4 overflow-hidden rounded-lg border border-[#ead7c8] bg-white shadow-sm">
        {errorMessage && (
          <div className="m-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
            {errorMessage}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] table-fixed border-collapse text-left text-sm">
            <colgroup>
              <col className="w-[12%]" />
              <col className="w-[13%]" />
              <col className="w-[17%]" />
              <col className="w-[11%]" />
              <col className="w-[14%]" />
              <col className="w-[9%]" />
              <col className="w-[24%]" />
            </colgroup>
            <thead>
              <tr className="border-b border-[#ead7c8] bg-[#fbfaf8] text-slate-700">
                <th className="px-4 py-3 font-bold">시간</th>
                <th className="px-4 py-3 font-bold">사용자</th>
                <th className="px-4 py-3 font-bold">액션</th>
                <th className="px-4 py-3 font-bold">엔티티</th>
                <th className="px-4 py-3 font-bold">엔티티 ID</th>
                <th className="px-4 py-3 font-bold">IP</th>
                <th className="px-4 py-3 font-bold">변경 내역</th>
              </tr>
            </thead>

            <tbody>
              {isLoading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    감사 로그를 불러오는 중입니다.
                  </td>
                </tr>
              ) : auditLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    표시할 감사 로그가 없습니다.
                  </td>
                </tr>
              ) : (
                auditLogs.map((auditLog) => (
                  <tr
                    key={auditLog.id}
                    className="border-b border-[#ead7c8] text-slate-700 last:border-b-0 hover:bg-[#fffaf6]"
                  >
                    <td className="px-4 py-4 align-top">
                      {formatDateTime(auditLog.created_at)}
                    </td>
                    <td className="px-4 py-4 align-top">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1 font-semibold text-slate-900">
                          <span>{actorDisplayName(auditLog)}</span>
                          <span className="text-slate-400">/</span>
                          <span
                            title={`감사 역할: ${auditLog.actor_role}`}
                            className={`inline-flex rounded-md border px-2 py-1 text-xs font-semibold ${roleBadgeClass(
                              actorDisplayRole(auditLog)
                            )}`}
                          >
                            {roleLabels[actorDisplayRole(auditLog)] ??
                              actorDisplayRole(auditLog)}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500">
                          {shortId(auditLog.actor_user_id)}
                        </div>
                        {auditLog.target_user_name &&
                          auditLog.target_user_name !==
                            auditLog.actor_name && (
                            <div className="text-xs text-slate-500">
                              대상: {auditLog.target_user_name}
                            </div>
                          )}
                      </div>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <span
                        title={auditLog.action}
                        className={`inline-flex max-w-full rounded-md border px-2 py-1 text-xs font-semibold ${actionBadgeClass(
                          auditLog.action
                        )}`}
                      >
                        <span className="truncate">
                          {actionLabels[auditLog.action] ??
                            auditLog.action}
                        </span>
                      </span>
                    </td>
                    <td
                      title={auditLog.target_type}
                      className="px-4 py-4 align-top"
                    >
                      {targetTypeLabels[auditLog.target_type] ??
                        auditLog.target_type}
                    </td>
                    <td className="px-4 py-4 align-top text-xs text-slate-600">
                      {shortId(auditLog.target_id)}
                    </td>
                    <td className="break-words px-4 py-4 align-top text-xs">
                      {auditLog.ip_address ?? "-"}
                    </td>
                    <td className="break-words px-4 py-4 align-top text-xs text-slate-600">
                      {summarizeMetadata(auditLog.metadata)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-center gap-3 border-t border-[#ead7c8] px-5 py-4">
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={page === 1 || isLoading}
            aria-label="이전 페이지"
            className="flex h-9 w-9 items-center justify-center rounded-md border border-[#ddcdbd] bg-white text-lg text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-40"
          >
            ‹
          </button>
          <span className="min-w-24 text-center text-sm font-semibold text-slate-700">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((current) => current + 1)}
            disabled={page >= totalPages || isLoading}
            aria-label="다음 페이지"
            className="flex h-9 w-9 items-center justify-center rounded-md border border-[#ddcdbd] bg-white text-lg text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-40"
          >
            ›
          </button>
          <span className="ml-2 text-xs text-slate-500">
            전체 {total.toLocaleString("ko-KR")}건
          </span>
        </div>
      </section>
    </>
  );
}
