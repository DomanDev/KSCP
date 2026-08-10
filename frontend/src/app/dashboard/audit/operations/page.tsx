"use client";

import { useEffect, useRef, useState } from "react";

import { LogViewTabs } from "../_components/LogViewTabs";
import { apiClient } from "@/lib/apiClient";

type OperationalEvent = {
  id: string;
  event_type: string;
  category: string;
  severity: "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "OPEN" | "ACKNOWLEDGED" | "RESOLVED";
  target_type: string;
  target_id: string;
  target_user_id: string | null;
  occurrence_count: number;
  first_occurred_at: string;
  last_occurred_at: string;
  acknowledged_by_user_id: string | null;
  acknowledged_at: string | null;
  resolved_by_user_id: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
};

type OperationalEventOccurrence = {
  id: string;
  operational_event_id: string;
  occurrence_type: string;
  actor_user_id: string | null;
  actor_role: string | null;
  request_id: string | null;
  safe_failure_category: string | null;
  status_before: string | null;
  status_after: string | null;
  metadata: Record<string, unknown> | null;
  occurred_at: string;
};

type EventListResponse = {
  items: OperationalEvent[];
  total: number;
  skip: number;
  limit: number;
  snapshot_at: string;
};

type OccurrenceListResponse = {
  items: OperationalEventOccurrence[];
  total: number;
  skip: number;
  limit: number;
};

const PAGE_SIZE = 20;
const periodOptions = [
  { value: "", label: "전체 기간" },
  { value: "7", label: "최근 7일" },
  { value: "30", label: "최근 30일" },
  { value: "90", label: "최근 90일" },
] as const;

type PeriodDays = (typeof periodOptions)[number]["value"];

const eventTypeLabels: Record<string, string> = {
  AI_GENERATION_FAILED: "AI 생성 실패",
  NOTIFICATION_DELIVERY_FAILED: "알림 전송 실패",
  CARE_RECORD_RISK_DETECTED: "고위험 돌봄 기록 감지",
};

const categoryLabels: Record<string, string> = {
  AI: "AI",
  NOTIFICATION: "알림",
  CARE: "돌봄",
};

const statusLabels: Record<string, string> = {
  OPEN: "미확인",
  ACKNOWLEDGED: "확인됨",
  RESOLVED: "해결됨",
};

const targetTypeLabels: Record<string, string> = {
  SURVEY_RESPONSE: "설문 응답",
  AI_REPORT: "AI 보고서",
  NOTIFICATION: "알림",
  CARE_RECORD: "돌봄 기록",
};

const occurrenceTypeLabels: Record<string, string> = {
  EVENT_OCCURRED: "이벤트 발생",
  EVENT_ACKNOWLEDGED: "관리자 확인",
  EVENT_RESOLVED: "이벤트 해결",
  RETRY_SUCCEEDED: "재시도 성공",
};

const failureCategoryLabels: Record<string, string> = {
  provider_timeout: "Provider 시간 초과",
  provider_unavailable: "Provider 사용 불가",
  content_filtered: "콘텐츠 필터 중단",
  output_truncated: "출력 길이 초과",
  schema_validation_failed: "응답 형식 검증 실패",
  recipient_missing: "수신자 정보 없음",
  delivery_rejected: "전송 거부",
  care_risk_detected: "돌봄 위험 감지",
  unknown_failure: "분류되지 않은 실패",
};

function isOperationalSeverity(
  value: string | null
): value is OperationalEvent["severity"] {
  return (
    value === "INFO" ||
    value === "LOW" ||
    value === "MEDIUM" ||
    value === "HIGH" ||
    value === "CRITICAL"
  );
}

function isOperationalStatus(
  value: string | null
): value is OperationalEvent["status"] {
  return (
    value === "OPEN" ||
    value === "ACKNOWLEDGED" ||
    value === "RESOLVED"
  );
}

function formatDateTime(value: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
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
  if (!value) return "-";
  return value.length > 18 ? `${value.slice(0, 18)}...` : value;
}

function severityClass(severity: OperationalEvent["severity"]) {
  if (severity === "CRITICAL") return "border-red-300 bg-red-100 text-red-800";
  if (severity === "HIGH") return "border-orange-300 bg-orange-50 text-orange-800";
  if (severity === "MEDIUM") return "border-amber-200 bg-amber-50 text-amber-800";
  if (severity === "LOW") return "border-sky-200 bg-sky-50 text-sky-700";
  return "border-slate-200 bg-slate-50 text-slate-600";
}

function statusClass(status: OperationalEvent["status"]) {
  if (status === "OPEN") return "border-red-200 bg-red-50 text-red-700";
  if (status === "ACKNOWLEDGED") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-emerald-200 bg-emerald-50 text-emerald-700";
}

function metadataSummary(metadata: Record<string, unknown> | null) {
  if (!metadata) return "-";
  const entries = Object.entries(metadata)
    .filter(([, value]) => ["string", "number", "boolean"].includes(typeof value))
    .map(([key, value]) => `${key}: ${String(value)}`);
  return entries.length ? entries.join(", ") : "-";
}

export default function AdminOperationalEventsPage() {
  const [events, setEvents] = useState<OperationalEvent[]>([]);
  const [category, setCategory] = useState("");
  const [severity, setSeverity] = useState("");
  const [status, setStatus] = useState("OPEN");
  const [eventType, setEventType] = useState("");
  const [periodDays, setPeriodDays] = useState<PeriodDays>("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<OperationalEvent | null>(null);
  const [occurrences, setOccurrences] = useState<OperationalEventOccurrence[]>([]);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [transitioningId, setTransitioningId] = useState<string | null>(null);
  const [hasAppliedUrlFilters,setHasAppliedUrlFilters] = useState(false);
  const snapshotAtRef = useRef<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  useEffect(() => {
    const params =
      new URLSearchParams(
        window.location.search
      );

    const severityParam =
      params.get("severity");

    const statusParam =
      params.get("status");

    if (
      isOperationalSeverity(
        severityParam
      )
    ) {
      setSeverity(
        severityParam
      );
    }

    if (
      isOperationalStatus(
        statusParam
      )
    ) {
      setStatus(
        statusParam
      );
    }

    setHasAppliedUrlFilters(
      true
    );
  }, []);

  useEffect(() => {
    if (!hasAppliedUrlFilters) {
      return;
    }

    let isCancelled = false;
    const query = new URLSearchParams({
      skip: String((page - 1) * PAGE_SIZE),
      limit: String(PAGE_SIZE),
      sort_by: "last_occurred_at",
      sort_order: sortOrder,
    });
    if (category) query.set("category", category);
    if (severity) query.set("severity", severity);
    if (status) query.set("status", status);
    if (eventType) query.set("event_type", eventType);
    if (periodDays) {
      const occurredFrom = new Date();
      occurredFrom.setDate(occurredFrom.getDate() - Number(periodDays));
      query.set("occurred_from", occurredFrom.toISOString());
    }
    if (snapshotAtRef.current) query.set("occurred_to", snapshotAtRef.current);

    const timer = window.setTimeout(async () => {
      try {
        setIsLoading(true);
        setErrorMessage("");
        const result = await apiClient<EventListResponse>(
          `/api/admin/operational-events?${query.toString()}`
        );
        if (!isCancelled) {
          snapshotAtRef.current = result.snapshot_at;
          setEvents(result.items);
          setTotal(result.total);
        }
      } catch (error) {
        console.error(error);
        if (!isCancelled) {
          setEvents([]);
          setTotal(0);
          setErrorMessage("운영 로그를 불러오지 못했습니다. 관리자 권한과 서버 상태를 확인해 주세요.");
        }
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    }, 200);

    return () => {
      isCancelled = true;
      window.clearTimeout(timer);
    };
  }, [category, severity, status, eventType, periodDays, sortOrder, page, hasAppliedUrlFilters,]);

  function updateUrlFilter(
    key: "severity" | "status",
    value: string
  ) {
    const url = new URL(
      window.location.href
    );

    if (value) {
      url.searchParams.set(
        key,
        value
      );
    } else {
      url.searchParams.delete(
        key
      );
    }

    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`
    );
  }

  function resetFilters() {
    snapshotAtRef.current = null;

    setCategory("");
    setSeverity("");
    setStatus("OPEN");
    setEventType("");
    setPeriodDays("");
    setSortOrder("desc");
    setPage(1);

    const url = new URL(
      window.location.href
    );

    url.searchParams.delete(
      "severity"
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

  async function openDetail(eventId: string) {
    try {
      setIsDetailLoading(true);
      setErrorMessage("");
      const [event, history] = await Promise.all([
        apiClient<OperationalEvent>(`/api/admin/operational-events/${eventId}`),
        apiClient<OccurrenceListResponse>(
          `/api/admin/operational-events/${eventId}/occurrences?limit=100`
        ),
      ]);
      setSelectedEvent(event);
      setOccurrences(history.items);
    } catch (error) {
      console.error(error);
      setErrorMessage("운영 로그 상세 이력을 불러오지 못했습니다.");
    } finally {
      setIsDetailLoading(false);
    }
  }

  async function transitionEvent(
    eventId: string,
    action: "acknowledge" | "resolve"
  ) {
    try {
      setTransitioningId(eventId);
      setErrorMessage("");
      const updated = await apiClient<OperationalEvent>(
        `/api/admin/operational-events/${eventId}/${action}`,
        { method: "POST" }
      );
      setEvents((current) =>
        current.map((item) => (item.id === updated.id ? updated : item))
      );
      if (selectedEvent?.id === updated.id) {
        await openDetail(updated.id);
      }
    } catch (error) {
      console.error(error);
      setErrorMessage(
        action === "acknowledge"
          ? "운영 로그 확인 처리에 실패했습니다."
          : "운영 로그 해결 처리에 실패했습니다."
      );
    } finally {
      setTransitioningId(null);
    }
  }

  const eventActions = (event: OperationalEvent) => (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => void openDetail(event.id)}
        disabled={isDetailLoading}
        className="rounded-md border border-[#ddcdbd] bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:opacity-50"
      >
        상세
      </button>
      {event.status === "OPEN" && (
        <button
          type="button"
          onClick={() => void transitionEvent(event.id, "acknowledge")}
          disabled={transitioningId === event.id}
          className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
        >
          확인
        </button>
      )}
      {event.status !== "RESOLVED" && (
        <button
          type="button"
          onClick={() => void transitionEvent(event.id, "resolve")}
          disabled={transitioningId === event.id}
          className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
        >
          해결
        </button>
      )}
    </div>
  );

  return (
    <>
      <header className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">감사·운영</h1>
        <LogViewTabs />
      </header>

      <section className="rounded-lg border border-[#ead7c8] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap gap-3">
          <label className="relative min-w-[140px] flex-1 sm:flex-none">
            <span className="pointer-events-none absolute left-3 top-1.5 text-[10px] text-slate-400">분류</span>
            <select
            value={category}
            onChange={(e) => {
              const nextSeverity =
                e.target.value;

              snapshotAtRef.current =
                null;

              setSeverity(
                nextSeverity
              );

              updateUrlFilter(
                "severity",
                nextSeverity
              );

              setPage(1);
            }}
            aria-label="운영 로그 분류"
            className="w-full rounded-lg border border-[#ddcdbd] bg-white px-3 pb-1.5 pt-5 text-sm text-slate-700"
          >
            <option value="">전체</option>
            <option value="AI">AI</option>
            <option value="NOTIFICATION">알림</option>
            <option value="CARE">돌봄</option>
          </select>
          </label>
          <label className="relative min-w-[190px] flex-[2] sm:flex-none">
            <span className="pointer-events-none absolute left-3 top-1.5 text-[10px] text-slate-400">로그 유형</span>
            <select
            value={eventType}
            onChange={(e) => { snapshotAtRef.current = null; setEventType(e.target.value); setPage(1); }}
            aria-label="로그 유형"
            className="w-full rounded-lg border border-[#ddcdbd] bg-white px-3 pb-1.5 pt-5 text-sm text-slate-700"
          >
            <option value="">전체</option>
            {Object.entries(eventTypeLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          </label>
          <label className="relative min-w-[140px] flex-1 sm:flex-none">
            <span className="pointer-events-none absolute left-3 top-1.5 text-[10px] text-slate-400">심각도</span>
            <select
            value={severity}
            onChange={(e) => { snapshotAtRef.current = null; setSeverity(e.target.value); setPage(1); }}
            aria-label="심각도"
            className="w-full rounded-lg border border-[#ddcdbd] bg-white px-3 pb-1.5 pt-5 text-sm text-slate-700"
          >
            <option value="">전체</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
            <option value="INFO">INFO</option>
          </select>
          </label>
          <label className="relative min-w-[140px] flex-1 sm:flex-none">
            <span className="pointer-events-none absolute left-3 top-1.5 text-[10px] text-slate-400">상태</span>
            <select
            value={status}
            onChange={(e) => {
              const nextStatus =
                e.target.value;

              snapshotAtRef.current =
                null;

              setStatus(
                nextStatus
              );

              updateUrlFilter(
                "status",
                nextStatus
              );

              setPage(1);
            }}
            aria-label="처리 상태"
            className="w-full rounded-lg border border-[#ddcdbd] bg-white px-3 pb-1.5 pt-5 text-sm text-slate-700"
          >
            <option value="">전체</option>
            <option value="OPEN">미확인</option>
            <option value="ACKNOWLEDGED">확인됨</option>
            <option value="RESOLVED">해결됨</option>
          </select>
          </label>
          <label className="relative min-w-[130px] flex-1 sm:flex-none">
            <span className="pointer-events-none absolute left-3 top-1.5 text-[10px] text-slate-400">순서</span>
            <select
            value={sortOrder}
            onChange={(e) => { snapshotAtRef.current = null; setSortOrder(e.target.value as "asc" | "desc"); setPage(1); }}
            aria-label="시간 정렬"
            className="w-full rounded-lg border border-[#ddcdbd] bg-white px-3 pb-1.5 pt-5 text-sm text-slate-700"
          >
            <option value="desc">최신순</option>
            <option value="asc">오래된순</option>
          </select>
          </label>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-[#ddcdbd] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-[#b85c3d] hover:text-[#b85c3d]"
          >
            초기화
          </button>
        </div>
        <div className="mt-4 flex flex-col gap-3 border-t border-[#ead7c8] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600">
            미확인 로그를 기본 표시합니다. 해결된 로그와 이전 발생 이력은 상태 필터와 상세 화면에서 계속 조회할 수 있습니다.
          </p>
          <div className="flex w-full overflow-hidden rounded-lg border border-[#ddcdbd] sm:w-auto" aria-label="조회 기간">
            {periodOptions.map((option) => (
              <button
                key={option.value || "all"}
                type="button"
                onClick={() => {
                  snapshotAtRef.current = null;
                  setPeriodDays(option.value);
                  setPage(1);
                }}
                aria-pressed={periodDays === option.value}
                className={`min-w-0 flex-1 px-3 py-2 text-xs font-semibold transition sm:flex-none ${
                  periodDays === option.value
                    ? "bg-[#b85c3d] text-white"
                    : "bg-white text-slate-600 hover:bg-[#f8f1eb]"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {errorMessage && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {errorMessage}
        </div>
      )}

      <section className="mt-4 overflow-hidden rounded-lg border border-[#ead7c8] bg-white shadow-sm">
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full min-w-[1080px] border-collapse text-left text-sm">
            <thead className="border-b border-[#ead7c8] bg-[#fbfaf8] text-slate-700">
              <tr>
                <th className="px-4 py-3">최근 발생</th>
                <th className="px-4 py-3">로그 유형</th>
                <th className="px-4 py-3">심각도</th>
                <th className="px-4 py-3">상태</th>
                <th className="px-4 py-3">대상</th>
                <th className="px-4 py-3">발생 횟수</th>
                <th className="px-4 py-3">관리</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">운영 로그를 불러오는 중입니다.</td></tr>
              ) : events.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">표시할 운영 로그가 없습니다.</td></tr>
              ) : events.map((event) => (
                <tr key={event.id} className="border-b border-[#ead7c8] text-slate-700 last:border-0 hover:bg-[#fffaf6]">
                  <td className="px-4 py-4">{formatDateTime(event.last_occurred_at)}</td>
                  <td className="px-4 py-4"><div className="font-semibold text-slate-900">{eventTypeLabels[event.event_type] ?? event.event_type}</div><div className="mt-1 text-xs text-slate-500">{categoryLabels[event.category] ?? event.category}</div></td>
                  <td className="px-4 py-4"><span className={`inline-flex rounded-md border px-2 py-1 text-xs font-bold ${severityClass(event.severity)}`}>{event.severity}</span></td>
                  <td className="px-4 py-4"><span className={`inline-flex rounded-md border px-2 py-1 text-xs font-bold ${statusClass(event.status)}`}>{statusLabels[event.status] ?? event.status}</span></td>
                  <td className="px-4 py-4"><div>{targetTypeLabels[event.target_type] ?? event.target_type}</div><div className="mt-1 text-xs text-slate-500" title={event.target_id}>{shortId(event.target_id)}</div></td>
                  <td className="px-4 py-4 font-semibold">{event.occurrence_count}회</td>
                  <td className="px-4 py-4">{eventActions(event)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-[#ead7c8] lg:hidden">
          {isLoading ? (
            <p className="px-4 py-12 text-center text-sm text-slate-500">운영 로그를 불러오는 중입니다.</p>
          ) : events.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-slate-500">표시할 운영 로그가 없습니다.</p>
          ) : events.map((event) => (
            <article key={event.id} className="space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><h2 className="font-bold text-slate-900">{eventTypeLabels[event.event_type] ?? event.event_type}</h2><p className="mt-1 text-xs text-slate-500">{formatDateTime(event.last_occurred_at)}</p></div>
                <div className="flex gap-2"><span className={`rounded-md border px-2 py-1 text-xs font-bold ${severityClass(event.severity)}`}>{event.severity}</span><span className={`rounded-md border px-2 py-1 text-xs font-bold ${statusClass(event.status)}`}>{statusLabels[event.status]}</span></div>
              </div>
              <p className="text-sm text-slate-600">{targetTypeLabels[event.target_type] ?? event.target_type} · 누적 {event.occurrence_count}회</p>
              {eventActions(event)}
            </article>
          ))}
        </div>

        <footer className="flex flex-col gap-3 border-t border-[#ead7c8] px-4 py-3 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <span>전체 {total}건 · {page}/{totalPages} 페이지</span>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPage((v) => Math.max(1, v - 1))} disabled={page <= 1 || isLoading} className="rounded-md border border-[#ddcdbd] px-3 py-2 font-semibold disabled:opacity-40">이전</button>
            <button type="button" onClick={() => setPage((v) => Math.min(totalPages, v + 1))} disabled={page >= totalPages || isLoading} className="rounded-md border border-[#ddcdbd] px-3 py-2 font-semibold disabled:opacity-40">다음</button>
          </div>
        </footer>
      </section>

      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelectedEvent(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="operational-event-title" className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg bg-white shadow-2xl">
            <header className="flex items-start justify-between gap-4 border-b border-[#ead7c8] px-5 py-4">
              <div><p className="text-xs font-bold text-[#b85c3d]">{categoryLabels[selectedEvent.category] ?? selectedEvent.category}</p><h2 id="operational-event-title" className="mt-1 text-xl font-bold text-slate-900">{eventTypeLabels[selectedEvent.event_type] ?? selectedEvent.event_type}</h2></div>
              <button type="button" onClick={() => setSelectedEvent(null)} aria-label="상세 닫기" className="flex h-9 w-9 items-center justify-center rounded-md text-xl text-slate-500 hover:bg-slate-100">×</button>
            </header>
            <div className="overflow-y-auto p-5">
              <dl className="grid gap-3 rounded-lg border border-[#ead7c8] bg-[#fbfaf8] p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div><dt className="text-slate-500">심각도</dt><dd className="mt-1 font-bold">{selectedEvent.severity}</dd></div>
                <div><dt className="text-slate-500">상태</dt><dd className="mt-1 font-bold">{statusLabels[selectedEvent.status]}</dd></div>
                <div><dt className="text-slate-500">최초 발생</dt><dd className="mt-1 font-semibold">{formatDateTime(selectedEvent.first_occurred_at)}</dd></div>
                <div><dt className="text-slate-500">누적 발생</dt><dd className="mt-1 font-bold">{selectedEvent.occurrence_count}회</dd></div>
                <div className="sm:col-span-2"><dt className="text-slate-500">대상</dt><dd className="mt-1 font-semibold">{targetTypeLabels[selectedEvent.target_type] ?? selectedEvent.target_type} · {selectedEvent.target_id}</dd></div>
                <div><dt className="text-slate-500">확인 시각</dt><dd className="mt-1 font-semibold">{formatDateTime(selectedEvent.acknowledged_at)}</dd></div>
                <div><dt className="text-slate-500">해결 시각</dt><dd className="mt-1 font-semibold">{formatDateTime(selectedEvent.resolved_at)}</dd></div>
              </dl>

              <div className="mt-5 flex items-center justify-between gap-3"><h3 className="text-base font-bold text-slate-900">발생 및 처리 이력</h3>{eventActions(selectedEvent)}</div>
              <ol className="mt-3 space-y-3">
                {occurrences.map((occurrence) => (
                  <li key={occurrence.id} className="border-l-2 border-[#d9bda9] pl-4">
                    <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold text-slate-900">{occurrenceTypeLabels[occurrence.occurrence_type] ?? occurrence.occurrence_type}</span><time className="text-xs text-slate-500">{formatDateTime(occurrence.occurred_at)}</time></div>
                    <p className="mt-1 text-sm text-slate-600">{occurrence.status_before ?? "-"} → {occurrence.status_after ?? "-"}{occurrence.safe_failure_category ? ` · ${failureCategoryLabels[occurrence.safe_failure_category] ?? occurrence.safe_failure_category}` : ""}</p>
                    <p className="mt-1 break-words text-xs text-slate-500">{metadataSummary(occurrence.metadata)}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
