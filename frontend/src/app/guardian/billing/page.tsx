"use client";

import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiClient } from "@/lib/apiClient";

type AssignmentStatusFilter =
  | "전체"
  | "진행중"
  | "완료"
  | "요청/대기";

type BillingCostPreviewRow = {
  id: string;
  assignment_id: string;
  patient_id: string;
  caregiver_id: string;
  patient_name: string;
  caregiver_name: string;
  hourly_rate: string | number | null;
  start_date: string;
  end_date: string;
  status: string;
  memo: string | null;
  care_record_count: number;
  recorded_minutes: number | null;
  night_minutes: number;
  holiday_minutes: number;
  needs_manual_hours: boolean;
  created_at: string;
  updated_at: string;
};

type CostCalculation = {
  baseHours: number;
  baseAmount: number;
  nightExtraAmount: number;
  holidayExtraAmount: number;
  platformFee: number;
  totalAmount: number;
};

const statusLabelMap: Record<string, string> = {
  REQUESTED: "요청됨",
  ACCEPTED: "수락됨",
  REJECTED: "거절됨",
  ACTIVE: "진행중",
  CANCELLED: "취소됨",
  COMPLETED: "완료",
};

const statusClassMap: Record<string, string> = {
  요청됨: "border-amber-200 bg-amber-50 text-amber-700",
  수락됨: "border-blue-200 bg-blue-50 text-blue-700",
  진행중: "border-emerald-200 bg-emerald-50 text-emerald-700",
  완료: "border-slate-200 bg-slate-50 text-slate-500",
  거절됨: "border-red-200 bg-red-50 text-red-600",
  취소됨: "border-slate-200 bg-slate-50 text-slate-500",
};

export default function GuardianBillingPage() {
  const [rows, setRows] = useState<BillingCostPreviewRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [filter, setFilter] = useState<AssignmentStatusFilter>("전체");
  const [selectedRowId, setSelectedRowId] = useState("");
  const [costTargetId, setCostTargetId] = useState("");
  const [paymentTargetId, setPaymentTargetId] = useState("");

  const selectedRow = rows.find((row) => row.id === selectedRowId);
  const costTarget = rows.find((row) => row.id === costTargetId);
  const paymentTarget = rows.find((row) => row.id === paymentTargetId);

  async function loadBillingRows() {
    try {
      setIsLoading(true);
      setErrorMessage("");

      const result = await apiClient<BillingCostPreviewRow[]>(
        "/api/guardian/billing/cost-previews"
      );

      setRows(result);
    } catch (error) {
      console.error("[GUARDIAN_BILLING_COST_PREVIEW_LOAD_FAILED]", error);
      setRows([]);
      setErrorMessage(
        "비용 계산 데이터를 불러오지 못했습니다. 로그인 상태와 백엔드 실행 상태를 확인하세요."
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadBillingRows();
  }, []);

  const filteredRows = useMemo(() => {
    if (filter === "전체") return rows;

    if (filter === "진행중") {
      return rows.filter((row) =>
        ["ACTIVE", "ACCEPTED"].includes(row.status)
      );
    }

    if (filter === "완료") {
      return rows.filter((row) => row.status === "COMPLETED");
    }

    return rows.filter((row) =>
      ["REQUESTED", "REJECTED", "CANCELLED"].includes(row.status)
    );
  }, [filter, rows]);

  const summary = useMemo(() => {
    const recordCount = rows.reduce(
      (sum, row) => sum + row.care_record_count,
      0
    );

    const configuredRateCount = rows.filter(
      (row) => getHourlyRate(row) > 0
    ).length;

    const completedAssignmentCount = rows.filter(
      (row) => row.status === "COMPLETED"
    ).length;

    return {
      assignmentCount: rows.length,
      recordCount,
      configuredRateCount,
      completedAssignmentCount,
    };
  }, [rows]);

  return (
    <>
      <style>{`
        @page {
          size: A4;
          margin: 12mm;
        }

        @media print {
          html,
          body {
            background: #ffffff !important;
            height: auto !important;
            overflow: visible !important;
          }

          body * {
            visibility: hidden !important;
          }

          #cost-print-area,
          #cost-print-area * {
            visibility: visible !important;
          }

          .cost-print-overlay {
            position: static !important;
            inset: auto !important;
            width: auto !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
            background: #ffffff !important;
          }

          .cost-print-drawer {
            position: static !important;
            width: 100% !important;
            max-width: none !important;
            height: auto !important;
            overflow: visible !important;
            box-shadow: none !important;
            background: #ffffff !important;
          }

          #cost-print-area {
            position: static !important;
            width: 100% !important;
            max-width: none !important;
            height: auto !important;
            overflow: visible !important;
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

      <header className="mb-4 rounded-3xl border border-[#ead7c8] bg-white px-5 py-5 shadow-sm sm:px-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-lg font-bold text-emerald-700">
              ₩
            </span>
            <div>
              <h1 className="text-2xl font-bold text-emerald-900">
                청구 관리
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                배정된 환자와 간병인의 시급 기반 비용을 계산합니다.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadBillingRows()}
            className="w-fit rounded-xl border border-[#ddcdbd] bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
          >
            데이터 새로고침
          </button>
        </div>
      </header>

      <section className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="배정 건수"
          value={`${summary.assignmentCount}건`}
          valueClassName="text-slate-900"
        />
        <SummaryCard
          label="돌봄 기록"
          value={`${summary.recordCount}건`}
          valueClassName="text-blue-500"
        />
        <SummaryCard
          label="시급 설정"
          value={`${summary.configuredRateCount}건`}
          valueClassName="text-emerald-500"
        />
        <SummaryCard
          label="완료 배정"
          value={`${summary.completedAssignmentCount}건`}
          valueClassName="text-slate-500"
        />
      </section>

      <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#ead7c8] px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-slate-800">비용 계산 대상</h2>
            <span className="rounded-md border border-[#ead7c8] bg-[#fffaf6] px-2 py-0.5 text-xs font-semibold text-slate-600">
              {filteredRows.length}건
            </span>
          </div>

          <div className="inline-flex w-fit rounded-xl bg-[#f7f3eb] p-1">
            {(["전체", "진행중", "완료", "요청/대기"] as AssignmentStatusFilter[]).map(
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

        {errorMessage && (
          <div className="mx-4 mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            {errorMessage}
          </div>
        )}

        <div className="overflow-x-auto p-4">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">환자 / 간병인</th>
                <th className="px-4 py-3 font-semibold">배정 기간</th>
                <th className="px-4 py-3 font-semibold">기록</th>
                <th className="px-4 py-3 font-semibold">시급</th>
                <th className="px-4 py-3 font-semibold">상태</th>
                <th className="px-4 py-3 font-semibold">액션</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#f0e2d6]">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-14 text-center text-sm text-slate-400"
                  >
                    비용 계산 데이터를 불러오는 중입니다.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr
                    key={row.id}
                    tabIndex={0}
                    onClick={() => setSelectedRowId(row.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        setSelectedRowId(row.id);
                      }
                    }}
                    className="cursor-pointer bg-white transition hover:bg-[#fffaf6] focus:bg-[#fffaf6] focus:outline-none"
                  >
                    <td className="px-4 py-4">
                      <p className="font-bold text-slate-800">
                        {row.patient_name}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        ← {row.caregiver_name}
                      </p>
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {formatShortDate(row.start_date)} ~{" "}
                      {formatShortDate(row.end_date)}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {row.care_record_count}건
                    </td>

                    <td className="px-4 py-4 font-bold text-slate-800">
                      {getHourlyRate(row) > 0
                        ? `${formatWon(getHourlyRate(row))}원`
                        : "미설정"}
                    </td>

                    <td className="px-4 py-4">
                      <AssignmentStatusBadge status={row.status} />
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelectedRowId(row.id);
                          }}
                          className="whitespace-nowrap rounded-lg border border-[#ddcdbd] bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                        >
                          ◉ 상세
                        </button>

                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setCostTargetId(row.id);
                          }}
                          className="whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:border-emerald-300 hover:bg-emerald-100"
                        >
                          ₩ 비용 계산
                        </button>

                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setPaymentTargetId(row.id);
                          }}
                          className="whitespace-nowrap rounded-lg bg-[#b85c3d] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#a64f34]"
                        >
                          ◉ 결제
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {!isLoading && filteredRows.length === 0 && (
            <div className="py-14 text-center text-sm text-slate-400">
              조건에 해당하는 배정 데이터가 없습니다.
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

      {selectedRow && (
        <AssignmentDetailDrawer
          row={selectedRow}
          onClose={() => setSelectedRowId("")}
          onOpenCost={() => setCostTargetId(selectedRow.id)}
        />
      )}

      {costTarget && (
        <AssignmentCostDrawer
          row={costTarget}
          onClose={() => setCostTargetId("")}
        />
      )}

      {paymentTarget && (
        <PaymentInfoPopover
          row={paymentTarget}
          onClose={() => setPaymentTargetId("")}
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

function AssignmentDetailDrawer({
  row,
  onClose,
  onOpenCost,
}: {
  row: BillingCostPreviewRow;
  onClose: () => void;
  onOpenCost: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-black/45">
      <button
        type="button"
        aria-label="배정 상세 닫기"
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
              배정 상세 — {row.patient_name}
            </h2>
            <AssignmentStatusBadge status={row.status} />
          </div>

          <button
            type="button"
            onClick={onOpenCost}
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
          >
            ₩ 비용
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoCard title="환자">
              <p className="font-bold text-slate-800">{row.patient_name}</p>
              <p className="mt-1 text-xs text-slate-400">
                ID {row.patient_id}
              </p>
            </InfoCard>

            <InfoCard title="간병인">
              <p className="font-bold text-slate-800">{row.caregiver_name}</p>
              <p className="mt-1 text-xs text-slate-400">
                ID {row.caregiver_id}
              </p>
            </InfoCard>
          </div>

          <section className="mt-4 grid grid-cols-2 gap-4 rounded-2xl border border-[#ead7c8] p-4 sm:grid-cols-4">
            <Metric label="시작일" value={formatShortDate(row.start_date)} />
            <Metric label="종료일" value={formatShortDate(row.end_date)} />
            <Metric
              label="돌봄 기록"
              value={`${row.care_record_count}건`}
              accent="text-blue-500"
            />
            <Metric
              label="기본 시급"
              value={
                getHourlyRate(row) > 0
                  ? `${formatWon(getHourlyRate(row))}원`
                  : "미설정"
              }
              accent="text-emerald-500"
            />
          </section>

          <section className="mt-5 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-5">
            <h3 className="font-bold text-slate-800">메모</h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              {row.memo || "등록된 배정 메모가 없습니다."}
            </p>
          </section>

          <section className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-5">
            <h3 className="font-bold text-blue-900">연동 상태</h3>
            <p className="mt-2 text-sm leading-6 text-blue-700">
              환자명, 간병인명, 배정 기간, 시급, 돌봄 기록 수는 백엔드에서
              조회합니다. 계산 가능한 근무 시간과 야간·휴일 가산 시간은 최종 승인
              AI 케어 스케줄의 weeklySchedule과 배정 기간을 기준으로 산정합니다.
            </p>
          </section>
        </div>
      </aside>
    </div>
  );
}

function AssignmentCostDrawer({
  row,
  onClose,
}: {
  row: BillingCostPreviewRow;
  onClose: () => void;
}) {
  const baseRate = getHourlyRate(row);
  const defaultCareDays =
    row.recorded_minutes === null && row.care_record_count > 0
      ? String(row.care_record_count)
      : "0";

  const [dailyHours, setDailyHours] = useState("4");
  const [careDays, setCareDays] = useState(defaultCareDays);
  const [nightHours, setNightHours] = useState(
    minutesToHoursInput(row.night_minutes)
  );
  const [holidayHours, setHolidayHours] = useState(
    minutesToHoursInput(row.holiday_minutes)
  );
  const [platformFeeRate, setPlatformFeeRate] = useState("0");

  const nightHourValue = toNumber(nightHours);
  const holidayHourValue = toNumber(holidayHours);

  const calculation = useMemo<CostCalculation>(() => {
    const baseHours =
      row.recorded_minutes !== null
        ? row.recorded_minutes / 60
        : toNumber(careDays) * toNumber(dailyHours);

    const baseAmount = Math.round(baseHours * baseRate);
    const nightExtraAmount = Math.round(
      nightHourValue * baseRate * 0.5
    );
    const holidayExtraAmount = Math.round(
      holidayHourValue * baseRate * 0.5
    );
    const subtotal =
      baseAmount + nightExtraAmount + holidayExtraAmount;
    const platformFee = Math.round(
      subtotal * (toNumber(platformFeeRate) / 100)
    );

    return {
      baseHours,
      baseAmount,
      nightExtraAmount,
      holidayExtraAmount,
      platformFee,
      totalAmount: subtotal + platformFee,
    };
  }, [
    baseRate,
    careDays,
    dailyHours,
    holidayHourValue,
    nightHourValue,
    platformFeeRate,
    row.recorded_minutes,
  ]);

  const handlePrintCost = () => {
    window.print();
  };

  return (
    <div className="cost-print-overlay fixed inset-0 z-[60] bg-black/45">
      <button
        type="button"
        aria-label="비용 계산 닫기"
        onClick={onClose}
        className="print-hidden absolute inset-0 h-full w-full cursor-default"
      />

      <aside className="cost-print-drawer absolute right-0 top-0 flex h-full w-full max-w-[760px] flex-col bg-white shadow-2xl">
        <header className="print-hidden flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-[#ead7c8] px-5 py-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#b85c3d]">
              환자-배정인 비용 계산
            </p>
            <h2 className="mt-1 truncate font-bold text-slate-800">
              {row.patient_name} ↔ {row.caregiver_name}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handlePrintCost}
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
                  배정 시급과 돌봄 시간을 기준으로 산정한 예상 비용입니다.
                </p>
              </div>

              <div className="rounded-2xl bg-[#1f3b2d] px-5 py-4 text-right text-white">
                <p className="text-xs font-semibold text-white/70">
                  최종 예상 비용
                </p>
                <p className="mt-2 text-3xl font-black">
                  {formatWon(calculation.totalAmount)}원
                </p>
              </div>
            </div>
          </section>

          <section className="cost-print-card grid gap-3 sm:grid-cols-3">
            <MiniCard label="기본 시급" value={`${formatWon(baseRate)}원`} />
            <MiniCard
              label="계산 시간"
              value={`${formatNumber(calculation.baseHours)}시간`}
            />
            <MiniCard
              label="돌봄 기록"
              value={`${row.care_record_count}건`}
            />
          </section>

          <section className="cost-print-card mt-5 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-5">
            <h3 className="font-bold text-slate-800">계산 기준</h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              시급은 백엔드의 배정 정보에서 가져옵니다. 최종 승인 AI 케어
              스케줄에서 예정 근무 시간이 산정되면 해당 시간을 우선 사용하고,
              야간·휴일에 해당하는 시간은 50% 가산분으로 별도 계산합니다.
              자동 산정이 불가능한 배정은 수동 입력값을 사용합니다.
            </p>
          </section>

          <section className="print-hidden mt-5 grid gap-4 sm:grid-cols-2">
            <NumberInput
              label="돌봄 일수"
              value={careDays}
              onChange={setCareDays}
              suffix="일"
              disabled={row.recorded_minutes !== null}
            />
            <NumberInput
              label="1일 기본 돌봄 시간"
              value={dailyHours}
              onChange={setDailyHours}
              suffix="시간"
              disabled={row.recorded_minutes !== null}
            />
            <NumberInput
              label="야간 가산 시간"
              value={nightHours}
              onChange={setNightHours}
              suffix="시간"
            />
            <NumberInput
              label="휴일 가산 시간"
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
                  formula={`${formatWon(baseRate)}원 × ${formatNumber(calculation.baseHours)}시간`}
                  amount={calculation.baseAmount}
                />
                <CostRow
                  label="야간 가산 비용"
                  formula={`야간 ${formatNumber(nightHourValue)}시간 × 시급 × 50%`}
                  amount={calculation.nightExtraAmount}
                />
                <CostRow
                  label="휴일 가산 비용"
                  formula={`휴일 ${formatNumber(holidayHourValue)}시간 × 시급 × 50%`}
                  amount={calculation.holidayExtraAmount}
                />
                <CostRow
                  label="플랫폼 수수료"
                  formula={`소계 × ${formatNumber(toNumber(platformFeeRate))}%`}
                  amount={calculation.platformFee}
                />
              </tbody>
            </table>
          </section>

          <section className="cost-print-card mt-6 rounded-2xl border border-[#ead7c8] p-5">
            <TotalLine label="기본 비용" value={calculation.baseAmount} />
            <TotalLine
              label="가산 비용"
              value={
                calculation.nightExtraAmount +
                calculation.holidayExtraAmount
              }
            />
            <TotalLine label="플랫폼 수수료" value={calculation.platformFee} />
            <div className="mt-4 border-t border-[#ead7c8] pt-4">
              <TotalLine
                label="최종 예상 비용"
                value={calculation.totalAmount}
                strong
              />
            </div>
          </section>

          <section className="cost-print-card mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-5">
            <h3 className="font-bold text-blue-900">연동 기준</h3>
            <p className="mt-2 text-sm leading-6 text-blue-700">
              환자, 간병인, 배정 기간, 시급, 돌봄 기록 수는 백엔드에서
              조회합니다. 계산 시간과 야간·휴일 가산 시간은 최종 승인 AI 케어
              스케줄 weeklySchedule의 요일·시간과 배정 기간을 기준으로 자동
              계산됩니다. 휴일 가산 시간은 현재 주말 기준으로 산정합니다.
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

function PaymentInfoPopover({
  row,
  onClose,
}: {
  row: BillingCostPreviewRow;
  onClose: () => void;
}) {
  return (
    <div className="fixed right-4 top-20 z-[70] w-[calc(100%-2rem)] max-w-[340px] rounded-2xl border border-[#ead7c8] bg-white p-4 shadow-2xl sm:right-6">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-100 text-sm font-bold text-orange-600">
          !
        </span>
        <div>
          <h3 className="font-bold text-slate-800">결제 연동 전 단계입니다.</h3>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            {row.patient_name} 환자의 비용 계산은 가능하지만, 결제 완료 저장
            API는 아직 연결하지 않았습니다.
          </p>
        </div>
      </div>

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg bg-[#b85c3d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#a64f34]"
        >
          확인
        </button>
      </div>
    </div>
  );
}

function AssignmentStatusBadge({ status }: { status: string }) {
  const label = getStatusLabel(status);

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-md border px-2 py-1 text-xs font-semibold ${
        statusClassMap[label] ?? "border-slate-200 bg-slate-50 text-slate-500"
      }`}
    >
      {label}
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
          placeholder={disabled ? "예정 시간 자동 적용" : "0"}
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

function getStatusLabel(status: string) {
  return statusLabelMap[status] ?? status;
}

function getHourlyRate(row: BillingCostPreviewRow) {
  const parsed = Number(row.hourly_rate ?? 0);
  if (Number.isNaN(parsed) || parsed < 0) {
    return 0;
  }

  return parsed;
}

function toNumber(value: string) {
  const parsed = Number(value);
  if (Number.isNaN(parsed) || parsed < 0) {
    return 0;
  }

  return parsed;
}

function minutesToHoursInput(value: number | null | undefined) {
  if (!value || value <= 0) {
    return "0";
  }

  const hours = value / 60;

  if (Number.isInteger(hours)) {
    return String(hours);
  }

  return String(Number(hours.toFixed(2)));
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
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${month}.${day}`;
}
