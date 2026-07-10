"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { apiClient } from "@/lib/apiClient";

type InvoiceStatus = "DRAFT" | "SENT" | "PAID" | "OVERDUE" | "DISPUTED" | "CANCELLED";

type Assignment = {
  id: string;
  patient_name: string | null;
  caregiver_name: string | null;
  hourly_rate: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
};

type InvoiceSummary = {
  id: string;
  invoice_number: string;
  caregiver_assignment_id: string;
  patient_id: string;
  guardian_id: string;
  caregiver_id: string;
  patient_name: string | null;
  caregiver_name: string | null;
  period_start: string;
  period_end: string;
  total_amount: string;
  platform_fee_amount: string;
  caregiver_payout_amount: string;
  status: InvoiceStatus;
  issued_at: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
};

type InvoiceDetail = InvoiceSummary & {
  guardian_name: string | null;
  platform_fee_rate: string;
  daily_summaries: { day: string; hours: string; amount: string }[];
  service_summaries: { service: string; hours: string }[];
  line_items: {
    service_date: string;
    weekday: string;
    work_time: string;
    hours: string;
    rate_type: string;
    hourly_rate: string;
    services: string[];
    amount: string;
  }[];
};

type InvoiceListResponse = {
  summary: {
    paid_amount: string;
    sent_amount: string;
    overdue_amount: string;
    draft_amount: string;
  };
  items: InvoiceSummary[];
};

const statusOptions: { label: string; value: InvoiceStatus }[] = [
  { label: "초안", value: "DRAFT" },
  { label: "발송됨", value: "SENT" },
  { label: "지불완료", value: "PAID" },
  { label: "연체", value: "OVERDUE" },
  { label: "분쟁", value: "DISPUTED" },
  { label: "취소됨", value: "CANCELLED" },
];

const statusLabel: Record<InvoiceStatus, string> = {
  DRAFT: "초안",
  SENT: "발송됨",
  PAID: "지불완료",
  OVERDUE: "연체",
  DISPUTED: "분쟁",
  CANCELLED: "취소됨",
};

const statusClass: Record<InvoiceStatus, string> = {
  DRAFT: "border-amber-200 bg-amber-50 text-amber-700",
  SENT: "border-sky-200 bg-sky-50 text-sky-700",
  PAID: "border-emerald-200 bg-emerald-50 text-emerald-700",
  OVERDUE: "border-red-200 bg-red-50 text-red-700",
  DISPUTED: "border-purple-200 bg-purple-50 text-purple-700",
  CANCELLED: "border-slate-200 bg-slate-50 text-slate-600",
};

function buildInvoiceQuery(search: string, status: string) {
  const query = new URLSearchParams({ limit: "100" });
  if (search.trim()) {
    query.set("search", search.trim());
  }
  if (status) {
    query.set("status", status);
  }
  return query.toString();
}

function formatWon(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") {
    return "0원";
  }

  const amount = Number(value);
  if (Number.isNaN(amount)) {
    return `${value}원`;
  }

  return `${amount.toLocaleString("ko-KR")}원`;
}

function formatDate(value: string | null) {
  if (!value) {
    return "-";
  }
  return value.replaceAll("-", ".");
}

function formatPeriod(start: string, end: string) {
  return `${formatDate(start)} ~ ${formatDate(end)}`;
}

function defaultPeriod() {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return {
    start: first.toISOString().slice(0, 10),
    end: last.toISOString().slice(0, 10),
  };
}

export default function AdminBillingPage() {
  const initialPeriod = useMemo(() => defaultPeriod(), []);
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [summary, setSummary] = useState<InvoiceListResponse["summary"]>({
    paid_amount: "0.00",
    sent_amount: "0.00",
    overdue_amount: "0.00",
    draft_amount: "0.00",
  });
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedAssignmentId, setSelectedAssignmentId] = useState("");
  const [periodStart, setPeriodStart] = useState(initialPeriod.start);
  const [periodEnd, setPeriodEnd] = useState(initialPeriod.end);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const assignmentOptions = useMemo(
    () => assignments.filter((assignment) => assignment.status !== "CANCELLED"),
    [assignments]
  );

  async function loadInvoices(nextSearch = search, nextStatus = statusFilter) {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const query = buildInvoiceQuery(nextSearch, nextStatus);
      const result = await apiClient<InvoiceListResponse>(`/api/admin/invoices?${query}`);
      setInvoices(result.items);
      setSummary(result.summary);
    } catch (error) {
      console.error(error);
      setErrorMessage("청구서 목록을 불러오지 못했습니다. 관리자 권한과 서버 상태를 확인해 주세요.");
    } finally {
      setIsLoading(false);
    }
  }

  async function loadAssignments() {
    try {
      const result = await apiClient<Assignment[]>("/api/admin/caregiver-assignments?limit=100");
      setAssignments(result);
    } catch (error) {
      console.error(error);
    }
  }

  useEffect(() => {
    void loadInvoices("", "");
    void loadAssignments();
    // 최초 로딩만 수행하고 필터 변경은 각 handler에서 명시적으로 처리합니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeStatusFilter(value: string) {
    setStatusFilter(value);
    void loadInvoices(search, value);
  }

  async function createInvoice() {
    if (!selectedAssignmentId) {
      setErrorMessage("청구서를 생성할 배정을 선택해 주세요.");
      return;
    }

    try {
      setIsCreating(true);
      setErrorMessage("");
      const created = await apiClient<InvoiceDetail>("/api/admin/invoices", {
        method: "POST",
        body: JSON.stringify({
          caregiver_assignment_id: selectedAssignmentId,
          period_start: periodStart,
          period_end: periodEnd,
        }),
      });
      setSelectedInvoice(created);
      setSelectedAssignmentId("");
      await loadInvoices(search, statusFilter);
    } catch (error) {
      console.error(error);
      setErrorMessage("청구서 생성에 실패했습니다. 기간 중복 또는 배정 상태를 확인해 주세요.");
    } finally {
      setIsCreating(false);
    }
  }

  async function updateInvoiceStatus(invoice: InvoiceSummary, nextStatus: InvoiceStatus) {
    try {
      setErrorMessage("");
      const updated = await apiClient<InvoiceDetail>(`/api/admin/invoices/${invoice.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setInvoices((previous) =>
        previous.map((item) => (item.id === invoice.id ? { ...item, ...updated } : item))
      );
      if (selectedInvoice?.id === invoice.id) {
        setSelectedInvoice(updated);
      }
      await loadInvoices(search, statusFilter);
    } catch (error) {
      console.error(error);
      setErrorMessage("청구서 상태 변경에 실패했습니다.");
    }
  }

  async function openInvoiceDetail(invoiceId: string) {
    try {
      setErrorMessage("");
      const detail = await apiClient<InvoiceDetail>(`/api/admin/invoices/${invoiceId}`);
      setSelectedInvoice(detail);
    } catch (error) {
      console.error(error);
      setErrorMessage("청구서 상세 정보를 불러오지 못했습니다.");
    }
  }

  return (
    <>
      <header className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">청구서 관리</h1>
      </header>

      <section className="grid gap-4 lg:grid-cols-4">
        <SummaryCard label="지불 완료" amount={summary.paid_amount} />
        <SummaryCard label="발송됨" amount={summary.sent_amount} />
        <SummaryCard label="연체" amount={summary.overdue_amount} accent="text-red-600" />
        <SummaryCard label="초안" amount={summary.draft_amount} />
      </section>

      <section className="mt-4 rounded-lg border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-900">청구서 생성</h2>
        </div>
        <div className="flex flex-col gap-3 p-5 xl:flex-row xl:items-center">
          <select
            value={selectedAssignmentId}
            onChange={(event) => setSelectedAssignmentId(event.target.value)}
            className="min-w-[280px] rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
          >
            <option value="">배정 선택</option>
            {assignmentOptions.map((assignment) => (
              <option key={assignment.id} value={assignment.id}>
                {assignment.patient_name ?? "환자"} / {assignment.caregiver_name ?? "간병인"}
                {assignment.hourly_rate ? ` · ${formatWon(assignment.hourly_rate)}` : ""}
              </option>
            ))}
          </select>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="date"
              value={periodStart}
              onChange={(event) => setPeriodStart(event.target.value)}
              className="rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            />
            <span className="text-center text-slate-400">→</span>
            <input
              type="date"
              value={periodEnd}
              onChange={(event) => setPeriodEnd(event.target.value)}
              className="rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            />
          </div>

          <button
            type="button"
            onClick={() => void createInvoice()}
            disabled={isCreating}
            className="rounded-lg bg-[#b85c3d] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:opacity-50"
          >
            청구서 생성
          </button>
        </div>
      </section>

      <section className="mt-4 rounded-lg border border-[#ead7c8] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <input
            value={search}
            onChange={(event) => {
              const nextSearch = event.target.value;
              setSearch(nextSearch);
              void loadInvoices(nextSearch, statusFilter);
            }}
            placeholder="청구번호 / 환자명"
            className="w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15 lg:max-w-xs"
          />
          <select
            value={statusFilter}
            onChange={(event) => changeStatusFilter(event.target.value)}
            className="min-w-[160px] rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-600 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
          >
            <option value="">상태</option>
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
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
            <col className="w-[17%]" />
            <col className="w-[12%]" />
            <col className="w-[12%]" />
            <col className="w-[17%]" />
            <col className="w-[12%]" />
            <col className="w-[13%]" />
            <col className="w-[10%]" />
            <col className="w-[7%]" />
          </colgroup>
          <thead>
            <tr className="border-b border-[#ead7c8] bg-[#fbfaf8] text-slate-700">
              <th className="px-4 py-3 font-bold">청구번호</th>
              <th className="px-4 py-3 font-bold">환자</th>
              <th className="px-4 py-3 font-bold">간병인</th>
              <th className="px-4 py-3 font-bold">기간</th>
              <th className="px-4 py-3 text-right font-bold">금액</th>
              <th className="px-4 py-3 font-bold">상태</th>
              <th className="px-4 py-3 font-bold">지불일</th>
              <th className="px-4 py-3 font-bold">상세</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                  청구서 목록을 불러오는 중입니다.
                </td>
              </tr>
            ) : invoices.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                  표시할 청구서가 없습니다.
                </td>
              </tr>
            ) : (
              invoices.map((invoice) => (
                <tr
                  key={invoice.id}
                  className="border-b border-[#ead7c8] text-slate-700 last:border-b-0 hover:bg-[#fffaf6]"
                >
                  <td className="px-4 py-4 font-semibold text-slate-900">
                    {invoice.invoice_number}
                  </td>
                  <td className="px-4 py-4">{invoice.patient_name ?? "-"}</td>
                  <td className="px-4 py-4">{invoice.caregiver_name ?? "-"}</td>
                  <td className="px-4 py-4">
                    {formatPeriod(invoice.period_start, invoice.period_end)}
                  </td>
                  <td className="px-4 py-4 text-right font-semibold">
                    {formatWon(invoice.total_amount)}
                  </td>
                  <td className="px-4 py-4">
                    <select
                      value={invoice.status}
                      onChange={(event) =>
                        void updateInvoiceStatus(invoice, event.target.value as InvoiceStatus)
                      }
                      className={`rounded-md border px-2 py-1 text-xs font-semibold outline-none ${statusClass[invoice.status]}`}
                    >
                      {statusOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-4">{formatDate(invoice.paid_at)}</td>
                  <td className="px-4 py-4">
                    <button
                      type="button"
                      onClick={() => void openInvoiceDetail(invoice.id)}
                      className="rounded-md border border-[#ddcdbd] bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                    >
                      보기
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {selectedInvoice && (
        <InvoiceDrawer invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
      )}
    </>
  );
}

function SummaryCard({
  label,
  amount,
  accent = "text-slate-900",
}: {
  label: string;
  amount: string;
  accent?: string;
}) {
  return (
    <div className="rounded-lg border border-[#ead7c8] bg-white p-6 shadow-sm">
      <p className="text-sm font-semibold text-slate-400">{label}</p>
      <p className={`mt-4 text-2xl font-semibold ${accent}`}>{formatWon(amount)}</p>
    </div>
  );
}

function InvoiceDrawer({ invoice, onClose }: { invoice: InvoiceDetail; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/45">
      <aside className="fixed right-0 top-0 h-full w-full max-w-[780px] overflow-y-auto bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center gap-4 border-b border-[#ead7c8] bg-white px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="text-2xl leading-none text-slate-400 hover:text-slate-700"
            aria-label="닫기"
          >
            ×
          </button>
          <h2 className="text-lg font-bold text-slate-900">{invoice.invoice_number}</h2>
        </div>

        <div className="space-y-6 p-6">
          <table className="w-full border-collapse text-sm">
            <tbody>
              <DetailRow label="환자" value={invoice.patient_name ?? "-"} />
              <DetailRow label="간병인" value={invoice.caregiver_name ?? "-"} />
              <DetailRow label="기간" value={formatPeriod(invoice.period_start, invoice.period_end)} />
              <DetailRow label="청구 합계" value={formatWon(invoice.total_amount)} strong />
              <DetailRow
                label="회사 수수료 (10%)"
                value={`- ${formatWon(invoice.platform_fee_amount)}`}
                accent="text-red-600"
              />
              <DetailRow
                label="간병인 수령액"
                value={formatWon(invoice.caregiver_payout_amount)}
                accent="text-emerald-700"
                strong
              />
              <DetailRow
                label="상태"
                value={statusLabel[invoice.status]}
                badgeClass={statusClass[invoice.status]}
              />
            </tbody>
          </table>

          <div className="rounded-lg bg-[#718077] px-4 py-3 text-sm font-semibold text-white">
            청구 합계에서 10% 플랫폼 수수료를 차감한 금액이 간병인에게 지급됩니다.
          </div>

          <DetailSection title="요일별 합계">
            {invoice.daily_summaries.length === 0 ? (
              <EmptyState />
            ) : (
              <table className="w-full text-sm">
                <tbody>
                  {invoice.daily_summaries.map((item) => (
                    <tr key={item.day} className="border-b border-[#ead7c8] last:border-b-0">
                      <td className="py-3">{item.day}</td>
                      <td className="py-3">{item.hours}h</td>
                      <td className="py-3 text-right">{formatWon(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </DetailSection>

          <DetailSection title="서비스별 제공 시간">
            {invoice.service_summaries.length === 0 ? (
              <p className="text-sm text-slate-500">아직 연결된 방문/돌봄 기록이 없습니다.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {invoice.service_summaries.map((item) => (
                  <span
                    key={item.service}
                    className="rounded-md border border-[#ead7c8] bg-[#fffaf6] px-2 py-1 text-xs font-semibold text-slate-700"
                  >
                    {item.service} {item.hours}h
                  </span>
                ))}
              </div>
            )}
          </DetailSection>

          <DetailSection title="세부 내역">
            {invoice.line_items.length === 0 ? (
              <EmptyState />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-[720px] w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#ead7c8] text-slate-700">
                      <th className="py-3 text-left">날짜</th>
                      <th className="py-3 text-left">요일</th>
                      <th className="py-3 text-left">근무 시간</th>
                      <th className="py-3 text-left">시간</th>
                      <th className="py-3 text-left">구분</th>
                      <th className="py-3 text-right">금액</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.line_items.map((item) => (
                      <tr
                        key={`${item.service_date}-${item.work_time}`}
                        className="border-b border-[#ead7c8] last:border-b-0"
                      >
                        <td className="py-3">{formatDate(item.service_date)}</td>
                        <td className="py-3">{item.weekday}</td>
                        <td className="py-3">{item.work_time}</td>
                        <td className="py-3">{item.hours}h</td>
                        <td className="py-3">{item.rate_type}</td>
                        <td className="py-3 text-right">{formatWon(item.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DetailSection>
        </div>
      </aside>
    </div>
  );
}

function DetailRow({
  label,
  value,
  accent = "text-slate-900",
  strong = false,
  badgeClass,
}: {
  label: string;
  value: string;
  accent?: string;
  strong?: boolean;
  badgeClass?: string;
}) {
  return (
    <tr className="border border-[#ead7c8]">
      <th className="w-1/3 bg-[#fbfaf8] px-4 py-3 text-left font-medium text-slate-600">
        {label}
      </th>
      <td className={`px-4 py-3 ${accent} ${strong ? "font-bold" : ""}`}>
        {badgeClass ? (
          <span className={`rounded-md border px-2 py-1 text-xs font-semibold ${badgeClass}`}>
            {value}
          </span>
        ) : (
          value
        )}
      </td>
    </tr>
  );
}

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 flex items-center gap-3 text-base font-bold text-slate-900">
        <span className="h-px flex-1 bg-[#ead7c8]" />
        {title}
        <span className="h-px flex-1 bg-[#ead7c8]" />
      </h3>
      {children}
    </section>
  );
}

function EmptyState() {
  return (
    <div className="rounded-lg border border-dashed border-[#ead7c8] py-12 text-center text-sm text-slate-400">
      데이터 없음
    </div>
  );
}
