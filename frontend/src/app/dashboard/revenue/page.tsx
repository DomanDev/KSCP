"use client";

import { useEffect, useMemo, useState } from "react";

import { apiClient } from "@/lib/apiClient";

type InvoiceStatus = "DRAFT" | "SENT" | "PAID" | "OVERDUE" | "DISPUTED" | "CANCELLED";
type RevenueGranularity = "day" | "week" | "month";

type InvoiceSummary = {
  id: string;
  invoice_number: string;
  patient_name: string | null;
  caregiver_name: string | null;
  period_start: string;
  period_end: string;
  total_amount: string;
  platform_fee_amount: string;
  caregiver_payout_amount: string;
  status: InvoiceStatus;
  paid_at: string | null;
};

type RevenueResponse = {
  period_start: string | null;
  period_end: string | null;
  granularity: RevenueGranularity;
  summary: {
    total_billed_amount: string;
    paid_amount: string;
    platform_fee_amount: string;
    confirmed_platform_fee_amount: string;
    unconfirmed_platform_fee_amount: string;
    overdue_platform_fee_amount: string;
    caregiver_payout_amount: string;
    sent_amount: string;
    overdue_amount: string;
    draft_amount: string;
    disputed_amount: string;
  };
  status_breakdown: {
    status: InvoiceStatus;
    amount: string;
    count: number;
  }[];
  monthly_breakdown: {
    month: string;
    total_billed_amount: string;
    paid_amount: string;
    platform_fee_amount: string;
    caregiver_payout_amount: string;
    invoice_count: number;
  }[];
  trend: {
    period: string;
    total_billed_amount: string;
    paid_amount: string;
    platform_fee_amount: string;
  }[];
  caregiver_contributions: {
    caregiver_id: string;
    caregiver_name: string | null;
    total_billed_amount: string;
    paid_amount: string;
    platform_fee_amount: string;
  }[];
  invoice_fee_details: InvoiceSummary[];
  recent_invoices: InvoiceSummary[];
};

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

const granularityLabel: Record<RevenueGranularity, string> = {
  day: "일별",
  week: "주별",
  month: "월별",
};

function defaultPeriod() {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return {
    start: first.toISOString().slice(0, 10),
    end: last.toISOString().slice(0, 10),
  };
}

function buildRevenueQuery(periodStart: string, periodEnd: string, granularity: RevenueGranularity) {
  const query = new URLSearchParams();
  if (periodStart) {
    query.set("period_start", periodStart);
  }
  if (periodEnd) {
    query.set("period_end", periodEnd);
  }
  query.set("granularity", granularity);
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

function formatShortWon(value: number) {
  if (value >= 10000) {
    return `${Math.round(value / 10000).toLocaleString("ko-KR")}만`;
  }
  return `${Math.round(value).toLocaleString("ko-KR")}`;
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

function includesText(value: string | null | undefined, keyword: string) {
  return (value ?? "").toLowerCase().includes(keyword.toLowerCase());
}

export default function AdminRevenuePage() {
  const initialPeriod = useMemo(() => defaultPeriod(), []);
  const [periodStart, setPeriodStart] = useState(initialPeriod.start);
  const [periodEnd, setPeriodEnd] = useState(initialPeriod.end);
  const [granularity, setGranularity] = useState<RevenueGranularity>("month");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [paidOnly, setPaidOnly] = useState(false);
  const [revenue, setRevenue] = useState<RevenueResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  async function loadRevenue(
    nextStart = periodStart,
    nextEnd = periodEnd,
    nextGranularity = granularity,
  ) {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const query = buildRevenueQuery(nextStart, nextEnd, nextGranularity);
      const result = await apiClient<RevenueResponse>(`/api/admin/revenue?${query}`);
      setRevenue(result);
    } catch (error) {
      console.error(error);
      setErrorMessage("매출 집계를 불러오지 못했습니다. 기간과 서버 상태를 확인해 주세요.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadRevenue(initialPeriod.start, initialPeriod.end, "month");
    // 최초 로딩만 자동 실행하고, 기간/단위 변경은 사용자가 명시적으로 조회합니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const summary = revenue?.summary;
  const trend = revenue?.trend ?? [];
  const caregiverContributions = revenue?.caregiver_contributions ?? [];

  const filteredInvoiceFeeDetails = useMemo(() => {
    const invoiceFeeDetails = revenue?.invoice_fee_details ?? [];
    const keyword = invoiceSearch.trim();
    return invoiceFeeDetails.filter((invoice) => {
      if (paidOnly && invoice.status !== "PAID") {
        return false;
      }
      if (!keyword) {
        return true;
      }
      return (
        includesText(invoice.invoice_number, keyword) ||
        includesText(invoice.patient_name, keyword) ||
        includesText(invoice.caregiver_name, keyword)
      );
    });
  }, [revenue?.invoice_fee_details, invoiceSearch, paidOnly]);

  function changeGranularity(nextGranularity: RevenueGranularity) {
    setGranularity(nextGranularity);
    void loadRevenue(periodStart, periodEnd, nextGranularity);
  }

  return (
    <>
      <header className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">회사 매출 (수수료 10%)</h1>
        <div className="mt-4 rounded-xl border border-[#64746a] bg-[#748179] px-4 py-3 text-sm font-medium text-white">
          회사 매출은 각 청구서 금액의 10% 수수료로 산정되며, 나머지 90%는 간병인에게 지급됩니다.
        </div>
      </header>

      {errorMessage && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
          {errorMessage}
        </div>
      )}

      <section className="grid gap-4 xl:grid-cols-4">
        <SummaryCard
          label="지불 완료 수수료 (확정 매출)"
          amount={summary?.confirmed_platform_fee_amount}
          helper={`청구 ${formatWon(summary?.paid_amount)}`}
          accent="text-[#269418]"
        />
        <SummaryCard
          label="발송·초안 수수료 (미확정)"
          amount={summary?.unconfirmed_platform_fee_amount}
          helper={`청구 ${formatWon(Number(summary?.sent_amount ?? 0) + Number(summary?.draft_amount ?? 0))}`}
        />
        <SummaryCard
          label="연체 수수료"
          amount={summary?.overdue_platform_fee_amount}
          helper={`청구 ${formatWon(summary?.overdue_amount)}`}
          accent="text-red-600"
        />
        <SummaryCard
          label="간병인 지급 총액 (지불 완료 기준)"
          amount={summary?.caregiver_payout_amount}
          helper={`총 청구 ${formatWon(summary?.total_billed_amount)}`}
        />
      </section>

      <section className="mt-5 overflow-hidden rounded-xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#ead7c8] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <h2 className="font-bold text-slate-900">{granularityLabel[granularity]} 매출 추이</h2>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="date"
              value={periodStart}
              onChange={(event) => setPeriodStart(event.target.value)}
              className="rounded-lg border border-[#ddcdbd] bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            />
            <span className="text-center text-slate-400">→</span>
            <input
              type="date"
              value={periodEnd}
              onChange={(event) => setPeriodEnd(event.target.value)}
              className="rounded-lg border border-[#ddcdbd] bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            />
            <button
              type="button"
              onClick={() => void loadRevenue()}
              className="rounded-lg bg-[#b85c3d] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#a64f34]"
            >
              조회
            </button>
            <div className="flex rounded-lg bg-[#f0ebe4] p-1">
              {(["day", "week", "month"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => changeGranularity(item)}
                  className={`rounded-md px-3 py-1.5 text-sm font-semibold transition ${
                    granularity === item
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {granularityLabel[item]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-5">
          <RevenueTrendChart points={trend} isLoading={isLoading} />
          <TrendTable points={trend} granularity={granularity} isLoading={isLoading} />
        </div>
      </section>

      <section className="mt-5 overflow-hidden rounded-xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-900">간병인별 수수료 기여</h2>
        </div>
        <table className="w-full table-fixed border-collapse text-left text-sm">
          <colgroup>
            <col className="w-[28%]" />
            <col className="w-[24%]" />
            <col className="w-[24%]" />
            <col className="w-[24%]" />
          </colgroup>
          <thead>
            <tr className="border-b border-[#ead7c8] bg-[#fbfaf8] text-slate-700">
              <th className="px-4 py-3">간병인</th>
              <th className="px-4 py-3 text-right">총 청구</th>
              <th className="px-4 py-3 text-right">지불 완료</th>
              <th className="bg-slate-50 px-4 py-3 text-right">수수료 10%</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <TableMessage colSpan={4} message="간병인별 매출을 불러오는 중입니다." />
            ) : caregiverContributions.length === 0 ? (
              <TableMessage colSpan={4} message="표시할 간병인별 수수료 내역이 없습니다." />
            ) : (
              caregiverContributions.map((item) => (
                <tr key={item.caregiver_id} className="border-b border-[#ead7c8] last:border-b-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {item.caregiver_name ?? "-"}
                  </td>
                  <td className="px-4 py-3 text-right">{formatWon(item.total_billed_amount)}</td>
                  <td className="px-4 py-3 text-right">{formatWon(item.paid_amount)}</td>
                  <td className="bg-slate-50 px-4 py-3 text-right font-bold text-[#269418]">
                    {formatWon(item.platform_fee_amount)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      <section className="mt-5 overflow-hidden rounded-xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-900">청구서별 수수료 내역</h2>
          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <input
              type="search"
              value={invoiceSearch}
              onChange={(event) => setInvoiceSearch(event.target.value)}
              placeholder="청구번호 / 환자 / 간병인"
              className="w-full max-w-sm rounded-lg border border-[#ddcdbd] bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            />
            <div className="flex rounded-lg bg-[#f0ebe4] p-1">
              <button
                type="button"
                onClick={() => setPaidOnly(false)}
                className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
                  !paidOnly ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
              >
                전체
              </button>
              <button
                type="button"
                onClick={() => setPaidOnly(true)}
                className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
                  paidOnly ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
              >
                지불 완료만
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-[1180px] w-full table-fixed border-collapse text-left text-sm">
            <colgroup>
              <col className="w-[15%]" />
              <col className="w-[11%]" />
              <col className="w-[11%]" />
              <col className="w-[18%]" />
              <col className="w-[13%]" />
              <col className="w-[13%]" />
              <col className="w-[13%]" />
              <col className="w-[8%]" />
              <col className="w-[10%]" />
            </colgroup>
            <thead>
              <tr className="border-b border-[#ead7c8] bg-[#fbfaf8] text-slate-700">
                <th className="px-4 py-3">청구번호</th>
                <th className="px-4 py-3">환자</th>
                <th className="px-4 py-3">간병인</th>
                <th className="px-4 py-3">기간</th>
                <th className="px-4 py-3 text-right">청구 합계</th>
                <th className="px-4 py-3 text-right">수수료 10%</th>
                <th className="px-4 py-3 text-right">간병인 수령</th>
                <th className="px-4 py-3">상태</th>
                <th className="px-4 py-3">지불일</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableMessage colSpan={9} message="청구서별 수수료 내역을 불러오는 중입니다." />
              ) : filteredInvoiceFeeDetails.length === 0 ? (
                <TableMessage colSpan={9} message="표시할 청구서별 수수료 내역이 없습니다." />
              ) : (
                filteredInvoiceFeeDetails.map((invoice) => (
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
                    <td className="px-4 py-4 text-right">{formatWon(invoice.total_amount)}</td>
                    <td className="px-4 py-4 text-right font-semibold text-red-500">
                      - {formatWon(invoice.platform_fee_amount)}
                    </td>
                    <td className="px-4 py-4 text-right font-bold text-[#269418]">
                      {formatWon(invoice.caregiver_payout_amount)}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`rounded-md border px-2 py-1 text-xs font-semibold ${statusClass[invoice.status]}`}
                      >
                        {statusLabel[invoice.status]}
                      </span>
                    </td>
                    <td className="px-4 py-4">{formatDate(invoice.paid_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function SummaryCard({
  label,
  amount,
  helper,
  accent = "text-slate-900",
}: {
  label: string;
  amount: string | number | undefined;
  helper?: string;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-[#ead7c8] bg-white p-6 shadow-sm">
      <p className="text-sm font-semibold text-slate-400">{label}</p>
      <p className={`mt-4 text-2xl font-semibold ${accent}`}>{formatWon(amount)}</p>
      {helper && <p className="mt-2 text-xs text-slate-400">{helper}</p>}
    </div>
  );
}

function RevenueTrendChart({
  points,
  isLoading,
}: {
  points: RevenueResponse["trend"];
  isLoading: boolean;
}) {
  if (isLoading) {
    return <div className="py-16 text-center text-sm text-slate-500">매출 추이를 불러오는 중입니다.</div>;
  }
  if (points.length === 0) {
    return <div className="py-16 text-center text-sm text-slate-500">표시할 매출 추이 데이터가 없습니다.</div>;
  }

  const width = 1000;
  const height = 260;
  const padding = { top: 24, right: 28, bottom: 42, left: 62 };
  const values = points.flatMap((point) => [
    Number(point.total_billed_amount),
    Number(point.paid_amount),
    Number(point.platform_fee_amount),
  ]);
  const maxValue = Math.max(...values, 1);
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  function getX(index: number) {
    if (points.length === 1) {
      return padding.left + innerWidth / 2;
    }
    return padding.left + (index * innerWidth) / (points.length - 1);
  }

  function getY(value: string) {
    return padding.top + innerHeight - (Number(value) / maxValue) * innerHeight;
  }

  function polylineFor(key: "total_billed_amount" | "paid_amount" | "platform_fee_amount") {
    return points.map((point, index) => `${getX(index)},${getY(point[key])}`).join(" ");
  }

  const gridValues = [1, 0.75, 0.5, 0.25, 0];

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="min-w-[720px] w-full">
        {gridValues.map((ratio) => {
          const y = padding.top + innerHeight * (1 - ratio);
          return (
            <g key={ratio}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={y}
                y2={y}
                stroke="#ded6cd"
                strokeDasharray="4 4"
              />
              <text x={8} y={y + 4} className="fill-slate-500 text-xs">
                {formatShortWon(maxValue * ratio)}
              </text>
            </g>
          );
        })}
        <polyline
          points={polylineFor("total_billed_amount")}
          fill="none"
          stroke="#2475ff"
          strokeWidth="2.5"
        />
        <polyline
          points={polylineFor("platform_fee_amount")}
          fill="none"
          stroke="#2ebd10"
          strokeWidth="2.5"
        />
        <polyline
          points={polylineFor("paid_amount")}
          fill="none"
          stroke="#ffa300"
          strokeWidth="2.5"
        />
        {points.map((point, index) => {
          const x = getX(index);
          return (
            <g key={point.period}>
              <circle cx={x} cy={getY(point.total_billed_amount)} r="4" fill="white" stroke="#2475ff" strokeWidth="2" />
              <circle cx={x} cy={getY(point.platform_fee_amount)} r="4" fill="white" stroke="#2ebd10" strokeWidth="2" />
              <circle cx={x} cy={getY(point.paid_amount)} r="4" fill="white" stroke="#ffa300" strokeWidth="2" />
              <text x={x} y={height - 14} textAnchor="middle" className="fill-slate-500 text-xs">
                {point.period}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex justify-center gap-4 text-xs font-semibold">
        <Legend color="#2475ff" label="총 청구" />
        <Legend color="#2ebd10" label="수수료 10%" />
        <Legend color="#ffa300" label="지불 완료" />
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      <span style={{ color }}>{label}</span>
    </span>
  );
}

function TrendTable({
  points,
  granularity,
  isLoading,
}: {
  points: RevenueResponse["trend"];
  granularity: RevenueGranularity;
  isLoading: boolean;
}) {
  return (
    <div className="mt-6 overflow-hidden rounded-lg border border-[#ead7c8]">
      <table className="w-full table-fixed text-left text-sm">
        <thead>
          <tr className="border-b border-[#ead7c8] bg-[#fbfaf8] text-slate-700">
            <th className="px-4 py-3">{granularityLabel[granularity].replace("별", "")}</th>
            <th className="px-4 py-3 text-right">총 청구</th>
            <th className="px-4 py-3 text-right">지불 완료</th>
            <th className="bg-slate-50 px-4 py-3 text-right">수수료 10%</th>
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            <TableMessage colSpan={4} message="매출 추이 표를 불러오는 중입니다." />
          ) : points.length === 0 ? (
            <TableMessage colSpan={4} message="표시할 매출 추이 표가 없습니다." />
          ) : (
            points.map((point) => (
              <tr key={point.period} className="border-b border-[#ead7c8] last:border-b-0">
                <td className="px-4 py-3 font-semibold text-slate-900">{point.period}</td>
                <td className="px-4 py-3 text-right">{formatWon(point.total_billed_amount)}</td>
                <td className="px-4 py-3 text-right">{formatWon(point.paid_amount)}</td>
                <td className="bg-slate-50 px-4 py-3 text-right font-bold text-[#269418]">
                  {formatWon(point.platform_fee_amount)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function TableMessage({ colSpan, message }: { colSpan: number; message: string }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center text-slate-500">
        {message}
      </td>
    </tr>
  );
}
