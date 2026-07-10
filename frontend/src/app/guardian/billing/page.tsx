"use client";

import { useMemo, useState, type ReactNode } from "react";

type InvoiceStatus = "초안" | "미결제" | "결제완료";
type InvoiceFilter = "전체" | "미결제" | "결제완료";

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
  category: "주간" | "야간" | "주말";
  hourlyRate: number;
  amount: number;
  note: string;
};

type RatePolicy = {
  weekday: number;
  night: number;
  weekend: number;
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
      night: 25213,
      weekend: 30255,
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
      night: 23740,
      weekend: 28488,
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
      night: 24181,
      weekend: 29018,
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

  const selectedInvoice = invoices.find(
    (invoice) => invoice.id === selectedInvoiceId
  );

  const paymentTarget = invoices.find(
    (invoice) => invoice.id === paymentTargetId
  );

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
        night: Math.round(assignment.hourlyWage * 1.25),
        weekend: Math.round(assignment.hourlyWage * 1.5),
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
          <table className="w-full min-w-[980px] text-left text-sm">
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

        <div className="flex justify-end border-t border-[#ead7c8] px-5 py-4">
          <div className="flex items-center gap-3 text-sm text-slate-400">
            <button type="button" disabled className="disabled:opacity-30">
              ‹
            </button>
            <button
              type="button"
              className="h-8 w-8 rounded-lg border border-[#1f3b2d] bg-white font-bold text-[#1f3b2d]"
            >
              1
            </button>
            <button type="button" disabled className="disabled:opacity-30">
              ›
            </button>
          </div>
        </div>
      </section>

      {selectedInvoice && (
        <InvoiceDetailDrawer
          invoice={selectedInvoice}
          onClose={() => setSelectedInvoiceId("")}
          onRequestPayment={() => handlePaymentRequest(selectedInvoice.id)}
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
  onRequestPayment,
}: {
  invoice: Invoice;
  onClose: () => void;
  onRequestPayment: () => void;
}) {
  const totalMinutes = getInvoiceMinutes(invoice);
  const totalAmount = getInvoiceTotal(invoice);

  return (
    <div className="fixed inset-0 z-50 bg-black/45 print:static print:bg-white">
      <button
        type="button"
        aria-label="청구서 상세 닫기"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default print:hidden"
      />

      <aside className="absolute right-0 top-0 flex h-full w-full max-w-[660px] flex-col bg-white shadow-2xl print:static print:h-auto print:max-w-none print:shadow-none">
        <header className="flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-[#ead7c8] px-5 py-3 print:hidden">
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
              onClick={() => window.print()}
              className="rounded-lg border border-[#ddcdbd] bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:text-[#b85c3d]"
            >
              ▤ 인쇄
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

        <div className="flex-1 overflow-y-auto px-6 py-6 print:overflow-visible">
          <div className="flex items-start justify-between gap-5">
            <div>
              <h3 className="text-2xl font-black text-emerald-900">
                청구서 INVOICE
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                발행일: {invoice.issuedAt}
              </p>
            </div>

            <div className="text-right">
              <p className="text-xs text-slate-400">청구번호</p>
              <p className="mt-1 break-all font-bold text-emerald-900">
                {invoice.invoiceNumber}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <InfoCard title="환자 (청구 대상)">
              <p className="font-bold text-slate-800">{invoice.patientName}</p>
            </InfoCard>
            <InfoCard title="간병인 (수령인)">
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

          <section className="mt-4 overflow-hidden rounded-2xl border border-[#ead7c8]">
            <div className="border-b border-[#ead7c8] px-4 py-3">
              <h4 className="font-bold text-slate-800">▣ 시급 정책 · 금액 산출 근거</h4>
            </div>

            <div className="grid gap-4 p-4 sm:grid-cols-3">
              <RateBox
                label="주간 기본"
                value={invoice.ratePolicy.weekday}
                note="평일 · 06:00~22:00"
                accent="border-blue-500 text-blue-500"
              />
              <RateBox
                label="야간 할증"
                value={invoice.ratePolicy.night}
                note="야간 22:00~06:00"
                accent="border-purple-500 text-purple-500"
              />
              <RateBox
                label="주말 할증"
                value={invoice.ratePolicy.weekend}
                note="토요일 · 일요일"
                accent="border-orange-500 text-orange-500"
              />
            </div>

            <p className="px-4 pb-4 text-xs text-slate-500">
              ◥ 산출 공식: 금액 = 시간 × 적용 시급. 분 단위는 소수점 시간으로 환산합니다.
            </p>
          </section>

          <section className="mt-5">
            <h4 className="font-bold text-slate-800">▤ 일자별 상세 내역</h4>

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
                <p className="text-xs text-slate-400">총 청구액</p>
                <p className="mt-1 text-3xl font-black text-orange-500">
                  {formatWon(totalAmount)}
                  <span className="ml-1 text-base">원</span>
                </p>
              </div>
            </div>
          </section>

          <section className="mt-4 rounded-2xl bg-[#738178] p-5 text-white">
            <p className="font-bold">● 결제 안내</p>
            <p className="mt-2 text-sm leading-6 text-white/85">
              현재 화면은 프론트엔드 결제 처리 예시입니다. 실제 서비스에서는 결제 게이트웨이 승인 후 서버가 결제 상태와 처리 시각을 저장해야 합니다.
            </p>
          </section>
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

function RateBox({
  label,
  value,
  note,
  accent,
}: {
  label: string;
  value: number;
  note: string;
  accent: string;
}) {
  return (
    <div className={`border-l-2 pl-3 ${accent}`}>
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 text-xl font-bold">
        {formatWon(value)}
        <span className="ml-0.5 text-xs">원/시간</span>
      </p>
      <p className="mt-1 text-xs text-slate-400">{note}</p>
    </div>
  );
}

function getInvoiceTotal(invoice: Invoice) {
  return invoice.items.reduce((sum, item) => sum + item.amount, 0);
}

function getInvoiceMinutes(invoice: Invoice) {
  return invoice.items.reduce((sum, item) => sum + item.minutes, 0);
}

function formatWon(value: number) {
  return value.toLocaleString("ko-KR");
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
  return (minutes / 60).toFixed(2);
}

function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours === 0) return `${remainingMinutes}분`;
  if (remainingMinutes === 0) return `${hours}시간`;
  return `${hours}시간 ${remainingMinutes}분`;
}
