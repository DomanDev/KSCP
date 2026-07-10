"use client";

import { useEffect, useMemo, useState } from "react";

import { apiClient } from "@/lib/apiClient";

type AuditLog = {
  id: string;
  actor_user_id: string | null;
  actor_name: string | null;
  actor_role: string;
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

const targetTypeOptions = [
  { label: "User", value: "USER" },
  { label: "SurveyResponse", value: "SURVEY_RESPONSE" },
  { label: "AIReport", value: "AI_REPORT" },
  { label: "ReportRevision", value: "REPORT_REVISION" },
  { label: "FinalResult", value: "FINAL_RESULT" },
  { label: "System", value: "SYSTEM" },
];

const actionOptions = [
  "USER_REGISTERED",
  "USER_LOGGED_IN",
  "USER_LOGIN_FAILED",
  "SURVEY_RESPONSE_SUBMITTED",
  "ADMIN_CREATED_AI_REPORT",
  "ADMIN_TRIGGERED_AI_GENERATION",
  "ADMIN_VIEWED_AI_REPORT",
  "ADMIN_CREATED_REPORT_REVISION",
  "ADMIN_UPDATED_REPORT_REVISION",
  "ADMIN_APPROVED_REPORT_REVISION",
  "USER_VIEWED_FINAL_RESULT",
  "ADMIN_VIEWED_AUDIT_LOG",
  "AI_GENERATION_FAILED",
  "USER_ACCOUNT_DISABLED",
];

function buildAuditQuery({
  targetType,
  action,
}: {
  targetType: string;
  action: string;
}) {
  const query = new URLSearchParams({ limit: "100" });

  if (targetType) {
    query.set("target_type", targetType);
  }
  if (action.trim()) {
    query.set("action", action.trim());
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
  if (role === "USER") {
    return "border-blue-200 bg-blue-50 text-blue-700";
  }
  return "border-slate-200 bg-slate-50 text-slate-700";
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

function summarizeMetadata(metadata: Record<string, unknown> | null) {
  if (!metadata || Object.keys(metadata).length === 0) {
    return "-";
  }

  const safeEntries = Object.entries(metadata)
    .filter(([, value]) => value === null || ["string", "number", "boolean"].includes(typeof value))
    .slice(0, 4)
    .map(([key, value]) => `${key}: ${String(value)}`);

  return safeEntries.length > 0 ? safeEntries.join(", ") : "-";
}

export default function AdminAuditPage() {
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [targetType, setTargetType] = useState("");
  const [action, setAction] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const query = useMemo(
    () => buildAuditQuery({ targetType, action }),
    [targetType, action]
  );

  async function loadAuditLogs(nextQuery = query) {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const result = await apiClient<AuditLog[]>(`/api/admin/audit-logs?${nextQuery}`);
      setAuditLogs(result);
    } catch (error) {
      console.error(error);
      setErrorMessage("감사 로그를 불러오지 못했습니다. 관리자 권한과 서버 상태를 확인해 주세요.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAuditLogs(query);
    }, 250);

    return () => window.clearTimeout(timer);
    // 필터 변경 시 서버 필터를 다시 적용합니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    <>
      <header className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">감사 로그</h1>
      </header>

      <section className="rounded-lg border border-[#ead7c8] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <select
            value={targetType}
            onChange={(event) => setTargetType(event.target.value)}
            className="min-w-[180px] rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-600 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
          >
            <option value="">엔티티 타입</option>
            {targetTypeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <input
            value={action}
            onChange={(event) => setAction(event.target.value)}
            list="audit-action-options"
            placeholder="액션 (예: ADMIN_VIEWED_AI_REPORT)"
            className="w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15 lg:max-w-sm"
          />
          <datalist id="audit-action-options">
            {actionOptions.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>

          <button
            type="button"
            onClick={() => {
              setTargetType("");
              setAction("");
            }}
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

        <table className="w-full table-fixed border-collapse text-left text-sm">
          <colgroup>
            <col className="w-[11%]" />
            <col className="w-[12%]" />
            <col className="w-[17%]" />
            <col className="w-[11%]" />
            <col className="w-[14%]" />
            <col className="w-[9%]" />
            <col className="w-[26%]" />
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
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  감사 로그를 불러오는 중입니다.
                </td>
              </tr>
            ) : auditLogs.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  표시할 감사 로그가 없습니다.
                </td>
              </tr>
            ) : (
              auditLogs.map((auditLog) => (
                <tr
                  key={auditLog.id}
                  className="border-b border-[#ead7c8] text-slate-700 last:border-b-0 hover:bg-[#fffaf6]"
                >
                  <td className="px-4 py-4 align-top">{formatDateTime(auditLog.created_at)}</td>
                  <td className="px-4 py-4 align-top">
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900">
                        {auditLog.actor_name ?? "-"}
                      </div>
                      <span
                        className={`inline-flex rounded-md border px-2 py-1 text-xs font-semibold ${roleBadgeClass(
                          auditLog.actor_role
                        )}`}
                      >
                        {auditLog.actor_role}
                      </span>
                      <div className="text-xs text-slate-500">{shortId(auditLog.actor_user_id)}</div>
                      {auditLog.target_user_name && auditLog.target_user_name !== auditLog.actor_name && (
                        <div className="text-xs text-slate-500">
                          대상: {auditLog.target_user_name}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-4 align-top">
                    <span
                      className={`inline-flex max-w-full rounded-md border px-2 py-1 text-xs font-semibold ${actionBadgeClass(
                        auditLog.action
                      )}`}
                    >
                      <span className="truncate">{auditLog.action}</span>
                    </span>
                  </td>
                  <td className="px-4 py-4 align-top">{auditLog.target_type}</td>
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
      </section>
    </>
  );
}
