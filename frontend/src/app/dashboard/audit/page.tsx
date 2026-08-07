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
  risk_level: "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  requires_review: boolean;
  acknowledged_by_user_id: string | null;
  acknowledged_by_name: string | null;
  acknowledged_at: string | null;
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
type AuditRiskLevel = "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
type AuditReviewStatus = "" | "unacknowledged" | "acknowledged";

const PAGE_SIZE = 20;

const targetTypeLabels: Record<string, string> = {
  USER: "사용자",
  SURVEY_RESPONSE: "설문 응답",
  AI_REPORT: "AI 보고서",
  REPORT_REVISION: "검토본",
  FINAL_RESULT: "최종 결과",
  SYSTEM: "시스템",
  PATIENT: "환자",
  CAREGIVER_ASSIGNMENT: "간병인 배정",
  CARE_RECORD: "돌봄 기록",
  NOTIFICATION: "알림",
  AUDIT_LOG: "감사 로그",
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
  ADMIN_CREATED_USER: "관리자 사용자 생성",
  ADMIN_UPDATED_USER: "관리자 사용자 정보 수정",
  USER_ROLE_CHANGED: "사용자 역할 변경",
  USER_ACCOUNT_ENABLED: "사용자 계정 활성화",
  ADMIN_RESET_USER_PASSWORD: "관리자 비밀번호 재설정",
  USER_CHANGED_PASSWORD: "사용자 비밀번호 변경",
  PATIENT_DELETED: "환자 삭제",
  ADMIN_VIEWED_PATIENT_DETAIL: "관리자 환자 상세 조회",
  CAREGIVER_VIEWED_APPROVED_SCHEDULE: "간병인 승인 스케줄 조회",
  CAREGIVER_ASSIGNMENT_REQUESTED: "간병인 배정 요청",
  CAREGIVER_ASSIGNMENT_ACCEPTED: "간병인 배정 수락",
  CAREGIVER_ASSIGNMENT_STARTED: "간병인 배정 시작",
  CAREGIVER_ASSIGNMENT_REJECTED: "간병인 배정 거절",
  CAREGIVER_ASSIGNMENT_CANCELLED: "간병인 배정 취소",
  ADMIN_ACTIVATED_CAREGIVER_ASSIGNMENT: "관리자 배정 활성화",
  CARE_RECORD_CREATED: "돌봄 기록 생성",
  CARE_RECORD_UPDATED: "돌봄 기록 수정",
  CARE_CHECKLIST_UPDATED: "돌봄 체크리스트 수정",
  CARE_RECORD_RISK_DETECTED: "고위험 돌봄 기록 감지",
  NOTIFICATION_DELIVERY_FAILED: "알림 전송 실패",
  NOTIFICATION_RETRY_SUCCEEDED: "알림 재전송 성공",
  AUDIT_RISK_ACKNOWLEDGED: "위험 로그 확인",
  REPEATED_LOGIN_FAILURE_DETECTED: "반복 로그인 실패 감지",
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
  patient_id: "환자 ID",
  assignment_id: "배정 ID",
  care_record_id: "돌봄 기록 ID",
  notification_id: "알림 ID",
  risk_category: "위험 분류",
  role_before: "변경 전 역할",
  role_after: "변경 후 역할",
  failure_count: "실패 횟수",
};

const targetTypeOptions = Object.entries(targetTypeLabels).map(
  ([value, label]) => ({ value, label })
);

const actionOptions = Object.keys(actionLabels);

function buildAuditQuery({
  targetType,
  action,
  riskLevel,
  reviewStatus,
  sortBy,
  sortOrder,
  page,
  snapshotAt,
}: {
  targetType: string;
  action: string;
  riskLevel: string;
  reviewStatus: AuditReviewStatus;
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
  if (riskLevel) {
    query.set("risk_level", riskLevel);
  }
  if (reviewStatus) {
    query.set("requires_review", "true");
    query.set("acknowledged", String(reviewStatus === "acknowledged"));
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

function riskBadgeClass(riskLevel: AuditRiskLevel) {
  if (riskLevel === "CRITICAL") {
    return "border-red-300 bg-red-100 text-red-800";
  }
  if (riskLevel === "HIGH") {
    return "border-orange-300 bg-orange-50 text-orange-800";
  }
  if (riskLevel === "MEDIUM") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  if (riskLevel === "LOW") {
    return "border-sky-200 bg-sky-50 text-sky-700";
  }
  return "border-slate-200 bg-slate-50 text-slate-600";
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
  const [riskLevel, setRiskLevel] = useState("");
  const [reviewStatus, setReviewStatus] = useState<AuditReviewStatus>("");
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
      riskLevel,
      reviewStatus,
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
  }, [targetType, action, riskLevel, reviewStatus, sortBy, sortOrder, page]);

  async function acknowledgeRiskLog(auditLogId: string) {
    try {
      setErrorMessage("");
      const updated = await apiClient<AuditLog>(
        `/api/admin/audit-logs/${auditLogId}/acknowledge`,
        { method: "POST" }
      );
      setAuditLogs((current) =>
        current.map((item) => (item.id === updated.id ? updated : item))
      );
    } catch (error) {
      console.error(error);
      setErrorMessage("위험 로그 확인 처리에 실패했습니다.");
    }
  }

  function resetFilters() {
    snapshotAtRef.current = null;
    setTargetType("");
    setAction("");
    setRiskLevel("");
    setReviewStatus("");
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
            value={riskLevel}
            onChange={(event) => {
              snapshotAtRef.current = null;
              setRiskLevel(event.target.value);
              setPage(1);
            }}
            aria-label="위험도"
            className="min-w-[130px] rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-600 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
          >
            <option value="">전체 위험도</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
            <option value="INFO">INFO</option>
          </select>

          <select
            value={reviewStatus}
            onChange={(event) => {
              snapshotAtRef.current = null;
              setReviewStatus(event.target.value as AuditReviewStatus);
              setPage(1);
            }}
            aria-label="확인 상태"
            className="min-w-[150px] rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-600 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
          >
            <option value="">전체 확인 상태</option>
            <option value="unacknowledged">미확인 위험 로그</option>
            <option value="acknowledged">확인 완료 위험 로그</option>
          </select>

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
          <table className="w-full min-w-[1260px] table-fixed border-collapse text-left text-sm">
            <colgroup>
              <col className="w-[11%]" />
              <col className="w-[12%]" />
              <col className="w-[15%]" />
              <col className="w-[9%]" />
              <col className="w-[12%]" />
              <col className="w-[8%]" />
              <col className="w-[14%]" />
              <col className="w-[19%]" />
            </colgroup>
            <thead>
              <tr className="border-b border-[#ead7c8] bg-[#fbfaf8] text-slate-700">
                <th className="px-4 py-3 font-bold">시간</th>
                <th className="px-4 py-3 font-bold">사용자</th>
                <th className="px-4 py-3 font-bold">액션</th>
                <th className="px-4 py-3 font-bold">엔티티</th>
                <th className="px-4 py-3 font-bold">엔티티 ID</th>
                <th className="px-4 py-3 font-bold">IP</th>
                <th className="px-4 py-3 font-bold">위험도 / 확인</th>
                <th className="px-4 py-3 font-bold">변경 내역</th>
              </tr>
            </thead>

            <tbody>
              {isLoading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    감사 로그를 불러오는 중입니다.
                  </td>
                </tr>
              ) : auditLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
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
                    <td className="px-4 py-4 align-top text-xs">
                      <div className="flex flex-col items-start gap-2">
                        <span
                          className={`inline-flex rounded-md border px-2 py-1 font-semibold ${riskBadgeClass(
                            auditLog.risk_level
                          )}`}
                        >
                          {auditLog.risk_level}
                        </span>
                        {auditLog.requires_review && !auditLog.acknowledged_at && (
                          <button
                            type="button"
                            onClick={() => acknowledgeRiskLog(auditLog.id)}
                            className="rounded-md border border-[#c99a7f] bg-white px-2 py-1 font-semibold text-[#9a472f] transition hover:bg-[#fff4ed]"
                          >
                            확인
                          </button>
                        )}
                        {auditLog.acknowledged_at && (
                          <span
                            title={`${auditLog.acknowledged_by_name ?? "관리자"} · ${formatDateTime(
                              auditLog.acknowledged_at
                            )}`}
                            className="font-semibold text-emerald-700"
                          >
                            확인됨
                          </span>
                        )}
                      </div>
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
