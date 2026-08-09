"use client";

import { useMemo, useState, type ReactNode } from "react";

type InvoiceStatus = "초안" | "미결제" | "결제완료";
type InvoiceFilter = "전체" | "미결제" | "결제완료";
type WorkCategory = "주간" | "야간" | "휴일";

type AssignmentOption = {
  id: string;
  patientName: string;
  caregiverName: string;
  hourlyWage: number;
};

type InvoiceItem = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  minutes: number;
  category: WorkCategory;
  hourlyRate: number;
  amount: number;
  note: string;
};

type RatePolicy = {
  weekday: number;
  night: number;
  holiday: number;
};

type Invoice = {
  id: string;
  invoiceNumber: string;
  assignmentId: string;
  patientName: string;
  caregiverName: string;
  periodStart: string;
  periodEnd: string;
  issuedAt: string;
  status: InvoiceStatus;
  paidAt: string | null;
  items: InvoiceItem[];
  ratePolicy: RatePolicy;
};

const assignmentOptions: AssignmentOption[] = [
  {
    id: "assignment-jin-kwon",
    patientName: "진OO",
    caregiverName: "권수진",
    hourlyWage: 20170,
  },
  {
    id: "assignment-kim-seo",
    patientName: "김광수",
    caregiverName: "서영수",
    hourlyWage: 18992,
  },
  {
    id: "assignment-hwang-kwon",
    patientName: "황희수",
    caregiverName: "권수진",
    hourlyWage: 19345,
  },
];

const initialInvoices: Invoice[] = [
  {
    id: "invoice-draft-jin",
    invoiceNumber: "INV-1780847053899",
    assignmentId: "assignment-jin-kwon",
    patientName: "진OO",
    caregiverName: "권수진",
    periodStart: "2026-06-01",
    periodEnd: "2026-06-30",
    issuedAt: "2026-06-30",
    status: "초안",
    paidAt: null,
    items: [],
    ratePolicy: {
      weekday: 20170,
      night: 30255,
      holiday: 30255,
    },
  },
  {
    id: "invoice-paid-kim",
    invoiceNumber: "INV-202604-0002",
    assignmentId: "assignment-kim-seo",
    patientName: "김광수",
    caregiverName: "서영수",
    periodStart: "2026-03-30",
    periodEnd: "2026-04-28",
    issuedAt: "2026-04-28",
    status: "결제완료",
    paidAt: "2026-04-29 10:20",
    items: [
      {
        id: "kim-item-1",
        date: "2026-04-02",
        startTime: "09:00",
        endTime: "13:00",
        minutes: 240,
        category: "주간",
        hourlyRate: 18992,
        amount: 75968,
        note: "식사 보조 및 산책",
      },
      {
        id: "kim-item-2",
        date: "2026-04-09",
        startTime: "09:00",
        endTime: "13:00",
        minutes: 240,
        category: "주간",
        hourlyRate: 18992,
        amount: 75968,
        note: "일상생활 보조",
      },
      {
        id: "kim-item-3",
        date: "2026-04-16",
        startTime: "09:00",
        endTime: "13:00",
        minutes: 240,
        category: "주간",
        hourlyRate: 18992,
        amount: 75968,
        note: "인지 활동 및 운동 보조",
      },
      {
        id: "kim-item-adjustment",
        date: "2026-04-28",
        startTime: "00:00",
        endTime: "00:00",
        minutes: 4560,
        category: "주간",
        hourlyRate: 18992,
        amount: 1447392,
        note: "월간 누적 근무 정산",
      },
    ],
    ratePolicy: {
      weekday: 18992,
      night: 28488,
      holiday: 28488,
    },
  },
  {
    id: "invoice-paid-hwang",
    invoiceNumber: "INV-202604-0001",
    assignmentId: "assignment-hwang-kwon",
    patientName: "황희수",
    caregiverName: "권수진",
    periodStart: "2026-03-30",
    periodEnd: "2026-04-28",
    issuedAt: "2026-04-28",
    status: "결제완료",
    paidAt: "2026-04-29 09:45",
    items: [
      {
        id: "hwang-item-1",
        date: "2026-04-01",
        startTime: "07:00",
        endTime: "11:00",
        minutes: 240,
        category: "주간",
        hourlyRate: 19345,
        amount: 77380,
        note: "아침 식사 및 복약 알림",
      },
      {
        id: "hwang-item-2",
        date: "2026-04-08",
        startTime: "07:00",
        endTime: "11:00",
        minutes: 240,
        category: "주간",
        hourlyRate: 19345,
        amount: 77380,
        note: "위생 관리 및 운동 보조",
      },
      {
        id: "hwang-item-3",
        date: "2026-04-15",
        startTime: "07:00",
        endTime: "11:00",
        minutes: 240,
        category: "주간",
        hourlyRate: 19345,
        amount: 77380,
        note: "인지 활동 및 말벗",
      },
      {
        id: "hwang-item-adjustment",
        date: "2026-04-28",
        startTime: "00:00",
        endTime: "00:00",
        minutes: 6000,
        category: "주간",
        hourlyRate: 19345,
        amount: 1934500,
        note: "월간 누적 근무 정산",
      },
    ],
    ratePolicy: {
      weekday: 19345,
      night: 29018,
      holiday: 29018,
    },
  },
];

export default function GuardianBillingPage() {
  const [invoices, setInvoices] = useState<Invoice[]>(initialInvoices);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState("");
  const [periodStart, setPeriodStart] = useState("2026-07-01");
  const [periodEnd, setPeriodEnd] = useState("2026-07-31");
  const [showCreateError, setShowCreateError] = useState(false);
  const [filter, setFilter] = useState<InvoiceFilter>("전체");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [paymentTargetId, setPaymentTargetId] = useState("");
  const [costTargetId, setCostTargetId] = useState("");

  const selectedInvoice = invoices.find(
    (invoice) => invoice.id === selectedInvoiceId
  );
  const paymentTarget = invoices.find(
    (invoice) => invoice.id === paymentTargetId
  );
  const costTarget = invoices.find((invoice) => invoice.id === costTargetId);

  const summary = useMemo(() => {
    const totalAmount = invoices.reduce(
      (sum, invoice) => sum + getInvoiceTotal(invoice),
      0
    );
    const paidAmount = invoices
      .filter((invoice) => invoice.status === "결제완료")
      .reduce((sum, invoice) => sum + getInvoiceTotal(invoice), 0);
    const unpaidInvoices = invoices.filter(
      (invoice) => invoice.status !== "결제완료"
    );

    return {
      totalAmount,
      paidAmount,
      unpaidAmount: unpaidInvoices.reduce(
        (sum, invoice) => sum + getInvoiceTotal(invoice),
        0
      ),
      unpaidCount: unpaidInvoices.length,
    };
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    if (filter === "전체") return invoices;
    if (filter === "결제완료") {
      return invoices.filter((invoice) => invoice.status === "결제완료");
    }

    return invoices.filter((invoice) => invoice.status !== "결제완료");
  }, [filter, invoices]);

  const handleCreateInvoice = () => {
    const assignment = assignmentOptions.find(
      (item) => item.id === selectedAssignmentId
    );

    const isInvalid =
      !assignment ||
      !periodStart ||
      !periodEnd ||
      new Date(periodStart).getTime() > new Date(periodEnd).getTime();

    if (isInvalid || !assignment) {
      setShowCreateError(true);
      return;
    }

    const now = new Date();
    const newInvoice: Invoice = {
      id: `invoice-${now.getTime()}`,
      invoiceNumber: `INV-${now.getTime()}`,
      assignmentId: assignment.id,
      patientName: assignment.patientName,
      caregiverName: assignment.caregiverName,
      periodStart,
      periodEnd,
      issuedAt: formatDate(now),
      status: "초안",
      paidAt: null,
      items: [],
      ratePolicy: {
        weekday: assignment.hourlyWage,
        night: Math.round(assignment.hourlyWage * 1.5),
        holiday: Math.round(assignment.hourlyWage * 1.5),
      },
    };

    setInvoices((previous) => [newInvoice, ...previous]);
    setSelectedInvoiceId(newInvoice.id);
    setSelectedAssignmentId("");
    setShowCreateError(false);
  };

  const handlePaymentRequest = (invoiceId: string) => {
    const invoice = invoices.find((item) => item.id === invoiceId);
    if (!invoice || invoice.status === "결제완료") return;

    setPaymentTargetId(invoiceId);
  };

  const handleConfirmPayment = () => {
    if (!paymentTarget) return;

    setInvoices((previous) =>
      previous.map((invoice) =>
        invoice.id === paymentTarget.id
          ? {
              ...invoice,
              status: "결제완료",
              paidAt: formatDateTime(new Date()),
            }
          : invoice
      )
    );
    setPaymentTargetId("");
  };

  return (
    <>
      <PrintStyle />

      <header className="mb-4 rounded-3xl border border-[#ead7c8] bg-white px-5 py-5 shadow-sm sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-lg font-bold text-emerald-700">
            ₩
          </span>
          <div>
            <h1 className="text-2xl font-bold text-emerald-900">청구 관리</h1>
            <p className="mt-1 text-sm text-slate-400">
              총 청구서 {invoices.length}건 · 미수금 {summary.unpaidCount}건
            </p>
          </div>
        </div>
      </header>

      <section className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="총 청구액"
          value={`${formatWon(summary.totalAmount)}원`}
          valueClassName="text-slate-900"
        />
        <SummaryCard
          label="결제 완료"
          value={`${formatWon(summary.paidAmount)}원`}
          valueClassName="text-emerald-500"
        />
        <SummaryCard
          label="미결제"
          value={`${formatWon(summary.unpaidAmount)}원`}
          valueClassName="text-slate-400"
        />
        <SummaryCard
          label="미결제 건수"
          value={`${summary.unpaidCount}건`}
          valueClassName="text-red-500"
        />
      </section>

      <section className="mb-4 overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-3">
          <h2 className="font-bold text-slate-800">▤ 새 청구서 생성</h2>
        </div>

        <div className="p-4">
          <div className="grid gap-3 lg:grid-cols-[minmax(220px,0.8fr)_minmax(320px,1.1fr)_auto]">
            <div>
              <select
                value={selectedAssignmentId}
                onChange={(event) => {
                  setSelectedAssignmentId(event.target.value);
                  setShowCreateError(false);
                }}
                className={`w-full rounded-xl border bg-white px-4 py-3 text-sm outline-none transition focus:ring-2 ${
                  showCreateError && !selectedAssignmentId
                    ? "border-red-400 focus:border-red-400 focus:ring-red-100"
                    : "border-[#ddcdbd] focus:border-[#b85c3d] focus:ring-[#b85c3d]/20"
                }`}
              >
                <option value="">배정 선택</option>
                {assignmentOptions.map((assignment) => (
                  <option key={assignment.id} value={assignment.id}>
                    {assignment.patientName} ↔ {assignment.caregiverName} · 시급 {formatWon(assignment.hourlyWage)}원
                  </option>
                ))}
              </select>

              {showCreateError && !selectedAssignmentId && (
                <p className="mt-1 text-xs text-red-500">배정을 선택하세요.</p>
              )}
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-[#ddcdbd] bg-white px-3">
              <input
                type="date"
                value={periodStart}
                onChange={(event) => {
                  setPeriodStart(event.target.value);
                  setShowCreateError(false);
                }}
                className="min-w-0 bg-transparent py-3 text-sm outline-none"
              />
              <span className="text-slate-300">→</span>
              <input
                type="date"
                value={periodEnd}
                onChange={(event) => {
                  setPeriodEnd(event.target.value);
                  setShowCreateError(false);
                }}
                className="min-w-0 bg-transparent py-3 text-sm outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleCreateInvoice}
              className="whitespace-nowrap rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              ▤ 청구서 생성
            </button>
          </div>

          {showCreateError && periodStart && periodEnd && periodStart > periodEnd && (
            <p className="mt-2 text-xs text-red-500">
              종료일은 시작일보다 빠를 수 없습니다.
            </p>
          )}
        </div>
      </section>

      <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#ead7c8] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-slate-800">청구서 목록</h2>
            <span className="rounded-md border border-[#ead7c8] bg-[#fffaf6] px-2 py-0.5 text-xs font-semibold text-slate-600">
              {filteredInvoices.length}건
            </span>
          </div>

          <div className="inline-flex w-fit rounded-xl bg-[#f7f3eb] p-1">
            {(["전체", "미결제", "결제완료"] as InvoiceFilter[]).map(
              (option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setFilter(option)}
                  className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                    filter === option
                      ? "bg-white text-slate-800 shadow-sm"
                      : "text-slate-500 hover:text-[#b85c3d]"
                  }`}
                >
                  {option}
                </button>
              )
            )}
          </div>
        </div>

        <div className="overflow-x-auto p-4">
          <table className="w-full min-w-[1080px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">번호</th>
                <th className="px-4 py-3 font-semibold">환자 / 간병인</th>
                <th className="px-4 py-3 font-semibold">기간</th>
                <th className="px-4 py-3 font-semibold">항목 수</th>
                <th className="px-4 py-3 font-semibold">금액</th>
                <th className="px-4 py-3 font-semibold">상태</th>
                <th className="px-4 py-3 font-semibold">액션</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#f0e2d6]">
              {filteredInvoices.map((invoice) => (
                <tr
                  key={invoice.id}
                  tabIndex={0}
                  onClick={() => setSelectedInvoiceId(invoice.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      setSelectedInvoiceId(invoice.id);
                    }
                  }}
                  className="cursor-pointer bg-white transition hover:bg-[#fffaf6] focus:bg-[#fffaf6] focus:outline-none"
                >
                  <td className="px-4 py-4 font-medium text-slate-700">
                    <span className="block max-w-[150px] break-words">
                      {invoice.invoiceNumber}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <p className="font-bold text-slate-800">
                      {invoice.patientName}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      ← {invoice.caregiverName}
                    </p>
                  </td>
                  <td className="px-4 py-4 text-slate-600">
                    {formatShortDate(invoice.periodStart)} ~ {formatShortDate(invoice.periodEnd)}
                  </td>
                  <td className="px-4 py-4 text-slate-600">
                    {invoice.items.length}건
                  </td>
                  <td className="px-4 py-4 font-bold text-slate-800">
                    {formatWon(getInvoiceTotal(invoice))}원
                  </td>
                  <td className="px-4 py-4">
                    <InvoiceStatusBadge status={invoice.status} />
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedInvoiceId(invoice.id);
                        }}
                        className="whitespace-nowrap rounded-lg border border-[#ddcdbd] bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                      >
                        ◉ 상세
                      </button>

                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setCostTargetId(invoice.id);
                        }}
                        className="whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:border-emerald-300 hover:bg-emerald-100"
                      >
                        ₩ 비용 계산
                      </button>

                      {invoice.status !== "결제완료" && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            handlePaymentRequest(invoice.id);
                          }}
                          className="whitespace-nowrap rounded-lg bg-[#b85c3d] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#a64f34]"
                        >
                          ◉ 결제
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredInvoices.length === 0 && (
            <div className="py-14 text-center text-sm text-slate-400">
              조건에 해당하는 청구서가 없습니다.
            </div>
          )}
        </div>
      </section>

      {selectedInvoice && (
        <InvoiceDetailDrawer
          invoice={selectedInvoice}
          onClose={() => setSelectedInvoiceId("")}
          onOpenCost={() => setCostTargetId(selectedInvoice.id)}
          onRequestPayment={() => handlePaymentRequest(selectedInvoice.id)}
        />
      )}

      {costTarget && (
        <AssignmentCostDrawer
          invoice={costTarget}
          onClose={() => setCostTargetId("")}
        />
      )}

      {paymentTarget && (
        <PaymentConfirmPopover
          invoice={paymentTarget}
          onCancel={() => setPaymentTargetId("")}
          onConfirm={handleConfirmPayment}
        />
      )}
    </>
  );
}

function PrintStyle() {
  return (
    <style>{`
      @page {
        size: A4;
        margin: 12mm;
      }

      @media print {
        html,
        body {
          background: #ffffff !important;
        }

        body * {
          visibility: hidden !important;
        }

        #cost-print-area,
        #cost-print-area * {
          visibility: visible !important;
        }

        #cost-print-area {
          position: absolute !important;
          left: 0 !important;
          top: 0 !important;
          width: 100% !important;
          max-width: none !important;
          margin: 0 !important;
          padding: 0 !important;
          border: 0 !important;
          border-radius: 0 !important;
          box-shadow: none !important;
          background: #ffffff !important;
        }

        .print-hidden {
          display: none !important;
        }

        .cost-print-card {
          break-inside: avoid;
          page-break-inside: avoid;
        }
      }
    `}</style>
  );
}

function SummaryCard({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: string;
  valueClassName: string;
}) {
  return (
    <article className="rounded-2xl border border-[#ead7c8] bg-white px-5 py-4 shadow-sm">
      <p className="text-sm text-slate-400">{label}</p>
      <p className={`mt-2 text-xl font-bold ${valueClassName}`}>{value}</p>
    </article>
  );
}

function InvoiceDetailDrawer({
  invoice,
  onClose,
  onOpenCost,
  onRequestPayment,
}: {
  invoice: Invoice;
  onClose: () => void;
  onOpenCost: () => void;
  onRequestPayment: () => void;
}) {
  const totalMinutes = getInvoiceMinutes(invoice);
  const totalAmount = getInvoiceTotal(invoice);

  return (
    <div className="fixed inset-0 z-50 bg-black/45">
      <button
        type="button"
        aria-label="청구서 상세 닫기"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <aside className="absolute right-0 top-0 flex h-full w-full max-w-[660px] flex-col bg-white shadow-2xl">
        <header className="flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-[#ead7c8] px-5 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="text-xl text-slate-400 transition hover:text-slate-700"
              aria-label="닫기"
            >
              ×
            </button>
            <h2 className="truncate font-bold text-slate-800">
              ▤ 청구서 상세 — {invoice.invoiceNumber}
            </h2>
            <InvoiceStatusBadge status={invoice.status} />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenCost}
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
            >
              ₩ 비용
            </button>
            {invoice.status !== "결제완료" && (
              <button
                type="button"
                onClick={onRequestPayment}
                className="rounded-lg bg-[#b85c3d] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#a64f34]"
              >
                ◉ 결제 처리
              </button>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          <div className="flex items-start justify-between gap-5">
            <div>
              <h3 className="text-2xl font-black text-emerald-900">
                청구 상세
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                발행일: {invoice.issuedAt}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-400">번호</p>
              <p className="mt-1 break-all font-bold text-emerald-900">
                {invoice.invoiceNumber}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <InfoCard title="환자">
              <p className="font-bold text-slate-800">{invoice.patientName}</p>
            </InfoCard>
            <InfoCard title="간병인">
              <p className="font-bold text-slate-800">
                {invoice.caregiverName}
              </p>
            </InfoCard>
          </div>

          <section className="mt-4 grid grid-cols-2 gap-4 rounded-2xl border border-[#ead7c8] p-4 sm:grid-cols-4">
            <Metric label="서비스 시작" value={formatShortDate(invoice.periodStart)} />
            <Metric label="서비스 종료" value={formatShortDate(invoice.periodEnd)} />
            <Metric label="근무 건수" value={`${invoice.items.length}건`} accent="text-blue-500" />
            <Metric
              label="총 근무 시간"
              value={`${formatHours(totalMinutes)}시간`}
              accent="text-purple-500"
            />
          </section>

          <section className="mt-5">
            <h4 className="font-bold text-slate-800">▤ 일자별 내역</h4>
            {invoice.items.length === 0 ? (
              <div className="py-10 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-3xl text-slate-300">
                  ▤
                </div>
                <p className="mt-4 text-sm text-slate-400">
                  청구 항목이 없습니다.
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {invoice.items.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-[#ead7c8] p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-slate-800">{item.date}</p>
                          <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600">
                            {item.category}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-slate-500">
                          {item.startTime}~{item.endTime} · {formatMinutes(item.minutes)}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">{item.note}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-400">
                          시급 {formatWon(item.hourlyRate)}원
                        </p>
                        <p className="mt-1 font-bold text-slate-800">
                          {formatWon(item.amount)}원
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="mt-5 rounded-2xl border border-[#ead7c8] p-5">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-sm text-slate-500">
                  {invoice.status === "결제완료" ? "결제 완료" : "결제 대기"}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {invoice.items.length}건 · {formatHours(totalMinutes)}시간
                </p>
                {invoice.paidAt && (
                  <p className="mt-1 text-xs text-emerald-500">
                    처리일 {invoice.paidAt}
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-400">총 금액</p>
                <p className="mt-1 text-3xl font-black text-orange-500">
                  {formatWon(totalAmount)}
                  <span className="ml-1 text-base">원</span>
                </p>
              </div>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}

function AssignmentCostDrawer({
  invoice,
  onClose,
}: {
  invoice: Invoice;
  onClose: () => void;
}) {
  const recordedMinutes = getInvoiceMinutes(invoice);
  const recordedHours = recordedMinutes / 60;
  const baseRate = invoice.ratePolicy.weekday;
  const [dailyHours, setDailyHours] = useState(
    invoice.items.length > 0 ? "" : "4"
  );
  const [careDays, setCareDays] = useState(invoice.items.length > 0 ? "" : "20");
  const [nightHours, setNightHours] = useState("0");
  const [holidayHours, setHolidayHours] = useState("0");
  const [platformFeeRate, setPlatformFeeRate] = useState("0");

  const manualBaseHours = toNumber(dailyHours) * toNumber(careDays);
  const baseHours = invoice.items.length > 0 ? recordedHours : manualBaseHours;
  const baseAmount = Math.round(baseHours * baseRate);
  const nightExtraAmount = Math.round(toNumber(nightHours) * baseRate * 0.5);
  const holidayExtraAmount = Math.round(toNumber(holidayHours) * baseRate * 0.5);
  const subtotal = baseAmount + nightExtraAmount + holidayExtraAmount;
  const platformFee = Math.round(subtotal * (toNumber(platformFeeRate) / 100));
  const totalAmount = subtotal + platformFee;

  return (
    <div className="fixed inset-0 z-[60] bg-black/45">
      <button
        type="button"
        aria-label="비용 계산 닫기"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <aside className="absolute right-0 top-0 flex h-full w-full max-w-[720px] flex-col bg-white shadow-2xl">
        <header className="print-hidden flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-[#ead7c8] px-5 py-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#b85c3d]">
              환자-배정인 비용 계산
            </p>
            <h2 className="mt-1 truncate font-bold text-slate-800">
              {invoice.patientName} ↔ {invoice.caregiverName}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
            >
              ₩ 비용 PDF 출력
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-xl text-slate-400 transition hover:text-slate-700"
              aria-label="닫기"
            >
              ×
            </button>
          </div>
        </header>

        <div id="cost-print-area" className="flex-1 overflow-y-auto px-6 py-6">
          <section className="cost-print-card mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-bold tracking-[0.25em] text-slate-400">
                  CAREADVISOR
                </p>
                <h3 className="mt-3 text-2xl font-black text-slate-900">
                  환자-배정인 비용 계산 결과
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  시급과 돌봄 시간을 기준으로 산정한 예상 비용입니다.
                </p>
              </div>
              <div className="rounded-2xl bg-[#1f3b2d] px-5 py-4 text-right text-white">
                <p className="text-xs font-semibold text-white/70">
                  최종 예상 비용
                </p>
                <p className="mt-2 text-3xl font-black">
                  {formatWon(totalAmount)}원
                </p>
              </div>
            </div>
          </section>

          <section className="cost-print-card grid gap-3 sm:grid-cols-3">
            <MiniCard label="기본 시급" value={`${formatWon(baseRate)}원`} />
            <MiniCard
              label="계산 시간"
              value={`${formatHours(baseHours * 60)}시간`}
            />
            <MiniCard label="예상 비용" value={`${formatWon(totalAmount)}원`} />
          </section>

          <section className="cost-print-card mt-5 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-5">
            <h3 className="font-bold text-slate-800">계산 기준</h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              완료된 상세 항목이 있으면 기록된 근무 시간을 기준으로 계산하고,
              항목이 없는 초안 상태에서는 돌봄 일수와 1일 돌봄 시간을 직접
              입력해 예상 비용을 계산합니다. 야간과 휴일 추가 비용은 각각
              시급의 50% 가산분으로 계산합니다.
            </p>
          </section>

          <section className="print-hidden mt-5 grid gap-4 sm:grid-cols-2">
            <NumberInput
              label="돌봄 일수"
              value={careDays}
              onChange={setCareDays}
              suffix="일"
              disabled={invoice.items.length > 0}
            />
            <NumberInput
              label="1일 기본 돌봄 시간"
              value={dailyHours}
              onChange={setDailyHours}
              suffix="시간"
              disabled={invoice.items.length > 0}
            />
            <NumberInput
              label="야간 추가 시간"
              value={nightHours}
              onChange={setNightHours}
              suffix="시간"
            />
            <NumberInput
              label="휴일 추가 시간"
              value={holidayHours}
              onChange={setHolidayHours}
              suffix="시간"
            />
            <NumberInput
              label="플랫폼 수수료"
              value={platformFeeRate}
              onChange={setPlatformFeeRate}
              suffix="%"
            />
          </section>

          <section className="cost-print-card mt-6 overflow-hidden rounded-2xl border border-[#ead7c8]">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">항목</th>
                  <th className="px-4 py-3 font-semibold">계산식</th>
                  <th className="px-4 py-3 text-right font-semibold">금액</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0e2d6]">
                <CostRow
                  label="기본 돌봄 비용"
                  formula={`${formatWon(baseRate)}원 × ${formatNumber(baseHours)}시간`}
                  amount={baseAmount}
                />
                <CostRow
                  label="야간 추가 비용"
                  formula={`야간 ${formatNumber(toNumber(nightHours))}시간 × 시급 × 50%`}
                  amount={nightExtraAmount}
                />
                <CostRow
                  label="휴일 추가 비용"
                  formula={`휴일 ${formatNumber(toNumber(holidayHours))}시간 × 시급 × 50%`}
                  amount={holidayExtraAmount}
                />
                <CostRow
                  label="플랫폼 수수료"
                  formula={`소계 × ${formatNumber(toNumber(platformFeeRate))}%`}
                  amount={platformFee}
                />
              </tbody>
            </table>
          </section>

          <section className="cost-print-card mt-6 rounded-2xl border border-[#ead7c8] p-5">
            <TotalLine label="기본 비용" value={baseAmount} />
            <TotalLine
              label="추가 비용"
              value={nightExtraAmount + holidayExtraAmount}
            />
            <TotalLine label="플랫폼 수수료" value={platformFee} />
            <div className="mt-4 border-t border-[#ead7c8] pt-4">
              <TotalLine label="최종 예상 비용" value={totalAmount} strong />
            </div>
          </section>

          <section className="cost-print-card mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-5">
            <h3 className="font-bold text-blue-900">연동 기준</h3>
            <p className="mt-2 text-sm leading-6 text-blue-700">
              실제 적용 시에는 배정 ID, 환자 ID, 간병인 ID, 완료된 돌봄 기록의
              총 근무 시간을 백엔드에서 받아와 이 계산 화면에 자동 반영합니다.
            </p>
          </section>

          <footer className="cost-print-card mt-8 border-t border-[#ead7c8] pt-4 text-center text-xs text-slate-400">
            CareAdvisor · 환자-배정인 비용 계산 결과
          </footer>
        </div>
      </aside>
    </div>
  );
}

function PaymentConfirmPopover({
  invoice,
  onCancel,
  onConfirm,
}: {
  invoice: Invoice;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed right-4 top-20 z-[70] w-[calc(100%-2rem)] max-w-[320px] rounded-2xl border border-[#ead7c8] bg-white p-4 shadow-2xl sm:right-6">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-100 text-sm font-bold text-orange-600">
          !
        </span>
        <div>
          <h3 className="font-bold text-slate-800">결제 처리하시겠습니까?</h3>
          <p className="mt-1 text-sm text-slate-500">
            {formatWon(getInvoiceTotal(invoice))}원을 결제 완료로 표시합니다.
          </p>
        </div>
      </div>

      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-[#ddcdbd] bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:text-[#b85c3d]"
        >
          취소
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-lg bg-[#b85c3d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#a64f34]"
        >
          결제 확인
        </button>
      </div>
    </div>
  );
}

function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const styleMap: Record<InvoiceStatus, string> = {
    초안: "border-[#ddcdbd] bg-[#fffaf6] text-slate-600",
    미결제: "border-orange-200 bg-orange-50 text-orange-600",
    결제완료: "border-green-300 bg-green-50 text-green-600",
  };

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-md border px-2 py-1 text-xs font-semibold ${styleMap[status]}`}
    >
      {status}
    </span>
  );
}

function InfoCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#ead7c8] bg-white">
      <div className="border-b border-[#ead7c8] px-4 py-3">
        <h4 className="text-sm font-bold text-slate-700">♙ {title}</h4>
      </div>
      <div className="px-4 py-3">{children}</div>
    </section>
  );
}

function Metric({
  label,
  value,
  accent = "text-slate-800",
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div>
      <p className="text-xs text-slate-400">{label}</p>
      <p className={`mt-2 font-semibold ${accent}`}>{value}</p>
    </div>
  );
}

function MiniCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[#ead7c8] bg-white p-4">
      <p className="text-xs font-semibold text-slate-400">{label}</p>
      <p className="mt-2 text-lg font-bold text-slate-900">{value}</p>
    </div>
  );
}

function NumberInput({
  label,
  value,
  onChange,
  suffix,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  suffix: string;
  disabled?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-slate-400">{label}</span>
      <div className="mt-2 flex items-center rounded-xl border border-[#ddcdbd] bg-white px-4 focus-within:border-[#b85c3d] focus-within:ring-2 focus-within:ring-[#b85c3d]/20">
        <input
          type="number"
          min="0"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          placeholder={disabled ? "기록 시간 자동 적용" : "0"}
          className="min-w-0 flex-1 bg-transparent py-3 text-sm font-semibold text-slate-800 outline-none disabled:text-slate-300"
        />
        <span className="ml-2 text-xs font-semibold text-slate-400">
          {suffix}
        </span>
      </div>
    </label>
  );
}

function CostRow({
  label,
  formula,
  amount,
}: {
  label: string;
  formula: string;
  amount: number;
}) {
  return (
    <tr>
      <td className="px-4 py-4 font-semibold text-slate-800">{label}</td>
      <td className="px-4 py-4 text-slate-500">{formula}</td>
      <td className="px-4 py-4 text-right font-bold text-slate-900">
        {formatWon(amount)}원
      </td>
    </tr>
  );
}

function TotalLine({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: number;
  strong?: boolean;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-4 last:mb-0">
      <span
        className={
          strong
            ? "text-base font-black text-slate-900"
            : "text-sm font-semibold text-slate-500"
        }
      >
        {label}
      </span>
      <span
        className={
          strong
            ? "text-2xl font-black text-[#b85c3d]"
            : "text-sm font-bold text-slate-900"
        }
      >
        {formatWon(value)}원
      </span>
    </div>
  );
}

function getInvoiceTotal(invoice: Invoice) {
  return invoice.items.reduce((sum, item) => sum + item.amount, 0);
}

function getInvoiceMinutes(invoice: Invoice) {
  return invoice.items.reduce((sum, item) => sum + item.minutes, 0);
}

function toNumber(value: string) {
  const parsed = Number(value);
  if (Number.isNaN(parsed) || parsed < 0) {
    return 0;
  }

  return parsed;
}

function formatWon(value: number) {
  return Math.round(value).toLocaleString("ko-KR");
}

function formatNumber(value: number) {
  if (Number.isInteger(value)) {
    return value.toLocaleString("ko-KR");
  }

  return value.toFixed(1);
}

function formatShortDate(value: string) {
  const [, month, day] = value.split("-");
  return `${month}.${day}`;
}

function formatDate(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDateTime(date: Date) {
  const hour = `${date.getHours()}`.padStart(2, "0");
  const minute = `${date.getMinutes()}`.padStart(2, "0");
  return `${formatDate(date)} ${hour}:${minute}`;
}

function formatHours(minutes: number) {
  const hours = minutes / 60;
  if (Number.isInteger(hours)) {
    return `${hours}`;
  }

  return hours.toFixed(1);
}

function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours === 0) {
    return `${remainingMinutes}분`;
  }

  if (remainingMinutes === 0) {
    return `${hours}시간`;
  }

  return `${hours}시간 ${remainingMinutes}분`;
}
