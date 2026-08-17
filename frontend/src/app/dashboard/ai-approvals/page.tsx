"use client";

import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";

import { apiClient } from "@/lib/apiClient";

type GenerationStatus =
  | "PENDING"
  | "GENERATING"
  | "GENERATED"
  | "FAILED";

type AIRequestStatus =
  | "REQUESTED"
  | "APPROVED"
  | "REJECTED"
  | "COMPLETED";

type ReviewStatus =
  | "DRAFT"
  | "UNDER_REVIEW"
  | "REVISED"
  | "APPROVED"
  | "REJECTED";

type AIApprovalSummary = {
  id: string;

  ai_request_id: string | null;
  request_status: AIRequestStatus | null;
  schedule_type_ids: string[];

  survey_response_id: string;
  user_id: string;

  patient_id: string | null;
  patient_name: string | null;
  patient_gender: string | null;
  patient_birth_date: string | null;
  patient_age: number | null;

  cognitive_status: string | null;
  score: number | null;
  answer_count: number;

  generation_status: GenerationStatus;
  review_status: ReviewStatus | null;
  latest_revision_id: string | null;
  has_revision: boolean;

  created_at: string;
  updated_at: string;
  generated_at: string | null;
  approved_at: string | null;
};

type AIReportDetail = {
  id: string;
  survey_response_id: string;
  user_id: string;
  provider: string;
  model_name: string | null;
  prompt_version: string;
  generation_status: GenerationStatus;
  prompt_input_summary: Record<string, unknown> | null;
  original_result: Record<string, unknown> | null;
  error_message: string | null;
  token_usage: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
  generated_at: string | null;
};

type AIRequestDetail = {
  id: string;
  user_id: string;
  survey_response_id: string;
  ai_report_id: string;
  status: AIRequestStatus;
  schedule_type_ids: string[];
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
};

type AIApproveAndGenerateResponse = {
  ai_request: AIRequestDetail;
  ai_report: AIReportDetail;
};

type ReportRevisionDetail = {
  id: string;
  ai_report_id: string;
  survey_response_id: string;
  user_id: string;
  revised_result: Record<string, unknown> | null;
  revision_note: string | null;
  review_status: ReviewStatus;
  reviewed_by: string | null;
  approved_by: string | null;
  reviewed_at: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
};

type DetailState = {
  item: AIApprovalSummary;
  report: AIReportDetail;
  revision: ReportRevisionDetail | null;
};

type ApprovalConfirmState = {
  revisionId: string;
  patientName: string | null;
};

type RevisionEditPayload = {
  revised_result: Record<string, unknown>;
  revision_note: string | null;
};

type TabKey = "all" |"pending" | "approved" | "rejected";

const tabs: { key: TabKey; label: string }[] = [
  { key: "all", label: "전체" },
  { key: "pending", label: "승인 대기" },
  { key: "approved", label: "승인 완료" },
  { key: "rejected", label: "반려/실패" },
];

function isTabKey(
  value: string | null
): value is TabKey {
  return tabs.some(
    (tab) => tab.key === value
  );
}

const generationStatusLabel: Record<GenerationStatus, string> = {
  PENDING: "생성 대기",
  GENERATING: "생성 중",
  GENERATED: "생성 완료",
  FAILED: "생성 실패",
};

const reviewStatusLabel: Record<ReviewStatus, string> = {
  DRAFT: "초안",
  UNDER_REVIEW: "검토 중",
  REVISED: "승인 대기",
  APPROVED: "승인 완료",
  REJECTED: "반려",
};

const genderLabel: Record<string, string> = {
  FEMALE: "여자",
  MALE: "남자",
  OTHER: "기타",
};

const cognitiveStatusLabel: Record<string, string> = {
  NORMAL: "정상",
  MILD_COGNITIVE_IMPAIRMENT: "경도 인지장애",
  MILD_DEMENTIA: "경도 치매",
  MODERATE_DEMENTIA: "중등도 치매",
  SEVERE_DEMENTIA: "중증 치매",
  OTHER: "기타",
};

const scheduleTypeLabel: Record<string, string> = {
  comprehensive: "기본 돌봄형",
  cognitive: "인지·정서 안정형",
  functional: "기능 회복·활동 유지형",
};

function getScheduleTypeLabels(typeIds: string[]) {
  return (typeIds.length > 0 ? typeIds : ["comprehensive"]).map(
    (typeId) => scheduleTypeLabel[typeId] ?? typeId,
  );
}

function getShortId(value: string | null) {
  return value ? value.slice(0, 8) : "-";
}

function formatDateTime(value: string | null) {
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
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function stringifyJson(value: unknown) {
  if (value === null || value === undefined) {
    return "-";
  }

  return JSON.stringify(value, null, 2);
}

function parseRevisionResult(
  value: string
): Record<string, unknown> {
  let parsed: unknown;

  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error(
      "관리자 수정 결과가 올바른 JSON 형식이 아닙니다."
    );
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    Array.isArray(parsed)
  ) {
    throw new Error(
      "관리자 수정 결과의 최상위 값은 JSON 객체여야 합니다."
    );
  }

  return parsed as Record<string, unknown>;
}

function getReviewStatus(
  item: AIApprovalSummary
): ReviewStatus | null {
  return item.review_status;
}

function isApproved(item: AIApprovalSummary) {
  return item.review_status === "APPROVED";
}

function isRejectedOrFailed(item: AIApprovalSummary) {
  return item.generation_status === "FAILED" || item.review_status === "REJECTED";
}

function isPendingApproval(item: AIApprovalSummary) {
  if (isApproved(item) || isRejectedOrFailed(item)) {
    return false;
  }

  return (
    item.generation_status === "PENDING" ||
    item.generation_status === "GENERATING" ||
    item.generation_status === "GENERATED" ||
    item.review_status === "DRAFT" ||
    item.review_status === "UNDER_REVIEW" ||
    item.review_status === "REVISED"
  );
}

function getStatusLabel(item: AIApprovalSummary) {
  const reviewStatus = getReviewStatus(item);
  if (reviewStatus) {
    return reviewStatusLabel[reviewStatus];
  }

  return generationStatusLabel[item.generation_status];
}

function getStatusClass(item: AIApprovalSummary) {
  if (isApproved(item)) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (isRejectedOrFailed(item)) {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }

  return "border-orange-200 bg-orange-50 text-orange-700";
}

function getGenderLabel(value: string | null) {
  if (!value) {
    return "-";
  }

  return genderLabel[value] ?? value;
}

function getCognitiveStatusLabel(value: string | null) {
  if (!value) {
    return "-";
  }

  return cognitiveStatusLabel[value] ?? value;
}

async function fetchRows(): Promise<AIApprovalSummary[]> {
  return apiClient<AIApprovalSummary[]>("/api/admin/ai-approvals?limit=100");
}

export default function AdminAIApprovalsPage() {
  const [rows, setRows] = useState<AIApprovalSummary[]>([]);
  const [activeTab, setActiveTab] = useState<TabKey>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [isWorking, setIsWorking] = useState(false);
  const [detailState, setDetailState] = useState<DetailState | null>(null);
  const [approvalConfirm, setApprovalConfirm] = useState<ApprovalConfirmState | null>(null);

  const summary = useMemo(
    () => ({
      active: rows.filter((item) => !isRejectedOrFailed(item)).length,
      pending: rows.filter(isPendingApproval).length,
      approved: rows.filter(isApproved).length,
      rejected: rows.filter(isRejectedOrFailed).length,
    }),
    [rows]
  );

  const filteredRows = useMemo(() => {
    if (activeTab === "approved") {
      return rows.filter(isApproved);
    }
    if (activeTab === "rejected") {
      return rows.filter(isRejectedOrFailed);
    }
    if (activeTab === "pending") {
      return rows.filter(isPendingApproval);
    }
    return rows;
  }, [activeTab, rows]);

  function handleTabChange(
    tab: TabKey
  ) {
    setActiveTab(tab);

    const url = new URL(
      window.location.href
    );

    if (tab === "all") {
      url.searchParams.delete(
        "tab"
      );
    } else {
      url.searchParams.set(
        "tab",
        tab
      );
    }

    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`
    );
  }

  async function loadRows() {
    try {
      setIsLoading(true);
      setErrorMessage("");
      setRows(await fetchRows());
    } catch (error) {
      console.error(error);
      setErrorMessage(
        "AI 승인 목록을 불러오지 못했습니다. 관리자 권한과 백엔드 서버 상태를 확인해 주세요."
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    const tabParam =
      new URLSearchParams(
        window.location.search
      ).get("tab");

    if (isTabKey(tabParam)) {
      setActiveTab(tabParam);
    }

    void loadRows();
  }, []);

  async function runAction(
    message: string,
    action: () => Promise<unknown>,
    options: {
      refreshDetailReportId?: string;
    } = {}
  ) {
    try {
      setIsWorking(true);
      setActionMessage("");

      await action();

      const refreshedRows = await fetchRows();
      setRows(refreshedRows);

      if (options.refreshDetailReportId) {
        const refreshedItem = refreshedRows.find(
          (item) =>
            item.id ===
            options.refreshDetailReportId
        );

        if (refreshedItem) {
          const refreshedDetail =
            await fetchDetailState(
              refreshedItem
            );

          setDetailState(refreshedDetail);
        } else {
          setDetailState(null);
        }
      } else {
        setDetailState(null);
      }

      setActionMessage(message);
    } catch (error) {
      console.error(error);

      setActionMessage(
        error instanceof Error
          ? error.message
          : "요청 처리에 실패했습니다."
      );
    } finally {
      setIsWorking(false);
    }
  }

  async function fetchDetailState(
    item: AIApprovalSummary
  ): Promise<DetailState> {
    const report =
      await apiClient<AIReportDetail>(
        `/api/admin/ai-reports/${item.id}`
      );

    const revision = item.latest_revision_id
      ? await apiClient<ReportRevisionDetail>(
          `/api/admin/report-revisions/${item.latest_revision_id}`
        )
      : null;

    return {
      item,
      report,
      revision,
    };
  }

  async function openDetail(
    item: AIApprovalSummary
  ) {
    try {
      setIsWorking(true);
      setActionMessage("");

      const nextDetail =
        await fetchDetailState(item);

      setDetailState(nextDetail);
    } catch (error) {
      console.error(error);

      setActionMessage(
        "상세 정보를 불러오지 못했습니다."
      );
    } finally {
      setIsWorking(false);
    }
  }

  async function approveAndGenerate(
    item: AIApprovalSummary
  ) {
    if (
      item.ai_request_id === null ||
      item.request_status !== "REQUESTED" ||
      item.generation_status !== "PENDING"
    ) {
      setActionMessage(
        "REQUESTED 상태의 생성 대기 요청만 1차 승인할 수 있습니다."
      );
      return;
    }

  await runAction(
      "관리자 1차 승인 및 AI 생성을 처리했습니다.",
      () =>
        apiClient<AIApproveAndGenerateResponse>(
          `/api/admin/ai-approvals/${item.ai_request_id}/approve-and-generate`,
          {
            method: "POST",
          }
        )
    );
  }

  async function deleteAIRequest(
    item: AIApprovalSummary
  ) {
    if (
      item.ai_request_id === null ||
      !isRejectedOrFailed(item)
    ) {
      setActionMessage(
        "생성 실패 또는 반려된 AI 요청만 삭제할 수 있습니다."
      );
      return;
    }

    const patientLabel =
      item.patient_name ?? "이 환자";
    const confirmed = window.confirm(
      `${patientLabel}의 실패·반려 AI 요청을 삭제하시겠습니까?\n삭제된 요청은 복구할 수 없습니다.`
    );

    if (!confirmed) {
      return;
    }

    await runAction(
      "실패·반려 AI 요청을 삭제했습니다.",
      () =>
        apiClient(
          `/api/admin/ai-approvals/${item.ai_request_id}`,
          {
            method: "DELETE",
          }
        )
    );
  }

  async function createRevision(
    item: AIApprovalSummary,
    refreshDetail = false
  ) {
    if (
      item.generation_status !==
        "GENERATED" ||
      item.latest_revision_id !== null
    ) {
      setActionMessage(
        "생성이 완료되고 아직 검토 초안이 없는 항목만 처리할 수 있습니다."
      );
      return;
    }

    await runAction(
      "검토 초안을 생성했습니다.",
      () =>
        apiClient(
          `/api/admin/ai-reports/${item.id}/revisions`,
          {
            method: "POST",
            body: JSON.stringify({}),
          }
        ),
      {
        refreshDetailReportId:
          refreshDetail
            ? item.id
            : undefined,
      }
    );
  }

  async function saveRevisionDraft(
    revisionId: string,
    reportId: string,
    payload: RevisionEditPayload
  ) {
    await runAction(
      "관리자 검토 초안을 임시 저장했습니다.",
      () =>
        apiClient<ReportRevisionDetail>(
          `/api/admin/report-revisions/${revisionId}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        ),
      {
        refreshDetailReportId: reportId,
      }
    );
  }

  async function completeReview(
    revisionId: string,
    reportId?: string,
    payload?: RevisionEditPayload
  ) {
    const requestBody = payload
      ? {
          ...payload,
          review_status: "REVISED" as const,
        }
      : {
          review_status: "REVISED" as const,
        };

    await runAction(
      "수정 내용을 저장하고 검토 완료 상태로 전환했습니다.",
      () =>
        apiClient<ReportRevisionDetail>(
          `/api/admin/report-revisions/${revisionId}`,
          {
            method: "PATCH",
            body: JSON.stringify(requestBody),
          }
        ),
      {
        refreshDetailReportId: reportId,
      }
    );
  }

  async function approveRevision(revisionId: string) {
    await runAction("수정본을 승인했습니다.", () =>
      apiClient(`/api/admin/report-revisions/${revisionId}/approve`, {
        method: "POST",
      })
    );
  }

  function requestApproval(revisionId: string, patientName: string | null) {
    setApprovalConfirm({ revisionId, patientName });
  }

  async function confirmApproval() {
    if (!approvalConfirm) {
      return;
    }

    const { revisionId } = approvalConfirm;
    setApprovalConfirm(null);
    await approveRevision(revisionId);
  }

  return (
    <>
      <header className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">AI 승인 관리</h1>
      </header>

      <section className="grid gap-4 lg:grid-cols-3">
        <SummaryCard label="완료" value={summary.approved} tone="neutral" />
        <SummaryCard label="활성" value={summary.active} tone="green" />
        <SummaryCard label="승인 대기" value={summary.pending} tone="orange" />
      </section>

      <section className="mt-4 rounded-lg border border-[#ead7c8] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 border-b border-[#ead7c8] pb-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-6">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() =>handleTabChange(tab.key)}
                className={`border-b-2 pb-3 text-sm font-semibold transition ${
                  activeTab === tab.key
                    ? "border-slate-900 text-slate-900"
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <p className="text-xs text-slate-400">
              {filteredRows.length}개 표시 / 전체 {rows.length}개
            </p>
            <button
              type="button"
              onClick={() => void loadRows()}
              disabled={isLoading || isWorking}
              className="rounded-md border border-[#ddcdbd] bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-50"
            >
              새로고침
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
            {errorMessage}
          </div>
        )}

        {actionMessage && (
          <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700">
            {actionMessage}
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[1040px] table-fixed border-collapse text-left text-sm 2xl:min-w-[1400px]">
            <thead>
              <tr className="border-b border-[#ead7c8] bg-[#fbfaf8] text-slate-700">
                <th className="w-[160px] px-3 py-3 text-center font-bold">
                  환자
                </th>
                <th className="hidden w-[80px] px-4 py-3 text-center font-bold 2xl:table-cell">
                  성별
                </th>
                <th className="hidden w-[70px] px-4 py-3 text-center font-bold 2xl:table-cell">
                  나이
                </th>
                <th className="w-[120px] px-4 py-3 text-center font-bold">
                  인지상태
                </th>
                <th className="w-[180px] px-3 py-3 text-center font-bold">
                  요청 유형
                </th>
                <th className="w-[190px] px-4 py-3 text-center font-bold">
                  생성일
                </th>
                <th className="hidden w-[190px] px-4 py-3 text-center font-bold 2xl:table-cell">
                  승인일
                </th>
                <th className="w-[110px] px-4 py-3 text-center font-bold">
                  상태
                </th>
                <th className="hidden w-[80px] px-4 py-3 text-center font-bold 2xl:table-cell">
                  항목
                </th>
                <th className="hidden w-[100px] px-4 py-3 text-center font-bold 2xl:table-cell">
                  수정이력
                </th>
                <th className="sticky right-0 z-10 w-[250px] bg-[#fbfaf8] px-3 py-3 text-center font-bold">
                  작업
                </th>
              </tr>
            </thead>

            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={11} className="px-4 py-12 text-center text-slate-500">
                    AI 승인 목록을 불러오는 중입니다.
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-12 text-center text-slate-500">
                    표시할 AI 승인 항목이 없습니다.
                  </td>
                </tr>
              ) : (
                filteredRows.map((item) => (
                  <tr
                    key={item.id}
                    className="group border-b border-[#ead7c8] text-slate-700 last:border-b-0 hover:bg-[#fffaf6]"
                  >
                    <td className="px-3 py-4 text-center align-middle">
                      <div className="mx-auto w-fit text-center">
                        <div className="font-bold text-slate-900">
                          {item.patient_name ?? "연결된 환자 없음"}
                        </div>

                        <div className="mt-1 text-xs text-slate-400">
                          응답 {getShortId(item.survey_response_id)}
                        </div>
                      </div>
                    </td>
                    <td className="hidden px-4 py-4 text-center align-middle 2xl:table-cell">
                      {getGenderLabel(item.patient_gender)}
                    </td>

                    <td className="hidden px-4 py-4 text-center align-middle 2xl:table-cell">
                      {item.patient_age ?? "-"}
                    </td>

                    <td className="px-4 py-4 text-center align-middle">
                      {getCognitiveStatusLabel(item.cognitive_status)}
                    </td>

                    <td className="px-3 py-4 text-center align-middle">
                      <ScheduleTypeBadges typeIds={item.schedule_type_ids} />
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-center align-middle">
                      {formatDateTime(item.created_at)}
                    </td>

                    <td className="hidden whitespace-nowrap px-4 py-4 text-center align-middle 2xl:table-cell">
                      {formatDateTime(item.approved_at)}
                    </td>

                    <td className="px-4 py-4 text-center align-middle">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-md border px-2 py-1 text-xs font-semibold ${getStatusClass(item)}`}
                      >
                        {getStatusLabel(item)}
                      </span>
                    </td>

                    <td className="hidden px-4 py-4 text-center align-middle 2xl:table-cell">
                      {item.score ?? item.answer_count}
                    </td>

                    <td className="hidden px-4 py-4 text-center align-middle 2xl:table-cell">
                      {item.has_revision ? "있음" : "-"}
                    </td>

                    <td className="sticky right-0 z-10 w-[250px] bg-white px-3 py-4 text-center align-middle group-hover:bg-[#fffaf6]">
                      <div className="flex w-full items-center justify-center gap-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void openDetail(item)}
                          disabled={isWorking}
                          className="inline-flex min-w-[76px] justify-center whitespace-nowrap rounded-md border border-[#ddcdbd] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          상세보기
                        </button>

                        <RowActionButtons
                          item={item}
                          isWorking={isWorking}
                          onApproveAndGenerate={
                            approveAndGenerate
                          }
                          onCreateRevision={createRevision}
                          onCompleteReview={completeReview}
                          onRequestApproval={requestApproval}
                          onDelete={deleteAIRequest}
                        />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {detailState && (
        <DetailModal
          detailState={detailState}
          isWorking={isWorking}
          onClose={() =>
            setDetailState(null)
          }
          onCreateRevision={() =>
            void createRevision(
              detailState.item,
              true
            )
          }
          onSaveDraft={(
            revisionId,
            payload
          ) =>
            saveRevisionDraft(
              revisionId,
              detailState.item.id,
              payload
            )
          }
          onCompleteReview={(
            revisionId,
            payload
          ) =>
            completeReview(
              revisionId,
              detailState.item.id,
              payload
            )
          }
          onRequestApproval={(revisionId) =>
            requestApproval(
              revisionId,
              detailState.item.patient_name
            )
          }
        />
      )}

      {approvalConfirm && (
        <ApprovalConfirmDialog
          patientName={approvalConfirm.patientName}
          isWorking={isWorking}
          onCancel={() => setApprovalConfirm(null)}
          onConfirm={() => void confirmApproval()}
        />
      )}
    </>
  );
}

function SummaryCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "neutral" | "orange" | "green";
}) {
  const toneClass = {
    neutral: "border-[#ead7c8] text-slate-700",
    orange: "border-orange-200 text-orange-700",
    green: "border-emerald-200 text-emerald-700",
  }[tone];

  return (
    <div className={`rounded-lg border bg-white px-6 py-5 shadow-sm ${toneClass}`}>
      <p className="inline-flex rounded-md border border-current px-2 py-1 text-xs font-semibold">
        {label}
      </p>
      <p className="mt-4 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

function ScheduleTypeBadges({ typeIds }: { typeIds: string[] }) {
  return (
    <div className="flex flex-wrap justify-center gap-1.5">
      {getScheduleTypeLabels(typeIds).map((label) => (
        <span
          key={label}
          className="whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700"
        >
          {label}
        </span>
      ))}
    </div>
  );
}

function RowActionButtons({
  item,
  isWorking,
  onApproveAndGenerate,
  onCreateRevision,
  onCompleteReview,
  onRequestApproval,
  onDelete,
}: {
  item: AIApprovalSummary;
  isWorking: boolean;
  onApproveAndGenerate: (
    item: AIApprovalSummary
  ) => Promise<void>;
  onCreateRevision: (
    item: AIApprovalSummary
  ) => Promise<void>;
  onCompleteReview: (
    revisionId: string
  ) => Promise<void>;
  onRequestApproval: (
    revisionId: string,
    patientName: string | null
  ) => void;
  onDelete: (
    item: AIApprovalSummary
  ) => Promise<void>;
}) {
  if (isRejectedOrFailed(item)) {
    if (item.ai_request_id === null) {
      return null;
    }

    return (
      <ActionButton
        disabled={isWorking}
        onClick={() => void onDelete(item)}
        tone="danger"
      >
        삭제
      </ActionButton>
    );
  }

  if (
    item.generation_status === "PENDING"
  ) {
    const canApproveAndGenerate =
      item.ai_request_id !== null &&
      item.request_status === "REQUESTED";

    if (!canApproveAndGenerate) {
      return (
        <span className="inline-flex min-w-[84px] justify-center whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-500">
          요청 확인
        </span>
      );
    }

    return (
      <ActionButton
        disabled={isWorking}
        onClick={() =>
          void onApproveAndGenerate(item)
        }
        title="1차 승인 후 AI 생성을 시작합니다."
      >
        승인·생성
      </ActionButton>
    );
  }

  if (
    item.generation_status !==
    "GENERATED"
  ) {
    return null;
  }

  if (!item.latest_revision_id) {
    return (
      <ActionButton
        disabled={isWorking}
        onClick={() =>
          void onCreateRevision(item)
        }
      >
        초안 생성
      </ActionButton>
    );
  }

  if (
    item.review_status === "DRAFT" ||
    item.review_status === "UNDER_REVIEW"
  ) {
    return (
      <ActionButton
        disabled={isWorking}
        onClick={() =>
          void onCompleteReview(
            item.latest_revision_id as string
          )
        }
      >
        검토 완료
      </ActionButton>
    );
  }

  if (
    item.review_status === "REVISED"
  ) {
    return (
      <ActionButton
        disabled={isWorking}
        onClick={() =>
          onRequestApproval(
            item.latest_revision_id as string,
            item.patient_name
          )
        }
      >
        최종 승인
      </ActionButton>
    );
  }

  return null;
}

function ActionButton({
  children,
  disabled,
  onClick,
  tone = "primary",
  title,
}: {
  children: ReactNode;
  disabled: boolean;
  onClick: () => void;
  tone?: "primary" | "danger";
  title?: string;
}) {
  const toneClass =
    tone === "danger"
      ? "border border-red-200 bg-red-50 text-red-700 hover:border-red-300 hover:bg-red-100 hover:text-red-800"
      : "bg-[#b85c3d] text-white hover:bg-[#a64f34]";

  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-w-[84px] justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${toneClass}`}
    >
      {children}
    </button>
  );
}

function DetailModal({
  detailState,
  isWorking,
  onClose,
  onCreateRevision,
  onSaveDraft,
  onCompleteReview,
  onRequestApproval,
}: {
  detailState: DetailState;
  isWorking: boolean;
  onClose: () => void;
  onCreateRevision: () => void;
  onSaveDraft: (
    revisionId: string,
    payload: RevisionEditPayload
  ) => Promise<void>;
  onCompleteReview: (
    revisionId: string,
    payload: RevisionEditPayload
  ) => Promise<void>;
  onRequestApproval: (
    revisionId: string
  ) => void;
}) {
  const {
    item,
    report,
    revision,
  } = detailState;

  const isEditable =
    revision?.review_status === "DRAFT" ||
    revision?.review_status ===
      "UNDER_REVIEW";

  const initialResultText = JSON.stringify(
    revision?.revised_result ?? {},
    null,
    2
  );

  const initialRevisionNote =
    revision?.revision_note ?? "";

  const [
    revisedResultText,
    setRevisedResultText,
  ] = useState(initialResultText);

  const [
    revisionNote,
    setRevisionNote,
  ] = useState(initialRevisionNote);

  const [
    editorError,
    setEditorError,
  ] = useState("");

  useEffect(() => {
    setRevisedResultText(
      JSON.stringify(
        revision?.revised_result ?? {},
        null,
        2
      )
    );

    setRevisionNote(
      revision?.revision_note ?? ""
    );

    setEditorError("");
  }, [revision]);

  const hasUnsavedChanges =
    revisedResultText !==
      initialResultText ||
    revisionNote !==
      initialRevisionNote;

  function buildEditPayload():
    RevisionEditPayload {
    return {
      revised_result:
        parseRevisionResult(
          revisedResultText
        ),
      revision_note:
        revisionNote.trim() || null,
    };
  }

  async function handleSaveDraft() {
    if (!revision || !isEditable) {
      return;
    }

    try {
      setEditorError("");

      await onSaveDraft(
        revision.id,
        buildEditPayload()
      );
    } catch (error) {
      setEditorError(
        error instanceof Error
          ? error.message
          : "수정 내용을 저장하지 못했습니다."
      );
    }
  }

  async function handleCompleteReview() {
    if (!revision || !isEditable) {
      return;
    }

    try {
      setEditorError("");

      await onCompleteReview(
        revision.id,
        buildEditPayload()
      );
    } catch (error) {
      setEditorError(
        error instanceof Error
          ? error.message
          : "검토 완료 처리에 실패했습니다."
      );
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <section className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-lg bg-white p-6 shadow-2xl">
        <div>
          <p className="text-sm font-semibold text-[#b85c3d]">
            AIReport{" "}
            {getShortId(report.id)}
          </p>

          <h2 className="mt-2 text-2xl font-bold text-slate-900">
            AI 승인 상세
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            original_result는 관리자 검토
            참고용입니다. 사용자 화면이나
            알림에는 노출하지 않습니다.
          </p>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <InfoBox
            label="환자"
            value={
              item.patient_name ??
              "연결된 환자 없음"
            }
          />

          <InfoBox
            label="요청 유형"
            value={getScheduleTypeLabels(item.schedule_type_ids).join(", ")}
          />

          <InfoBox
            label="생성 상태"
            value={
              generationStatusLabel[
                report.generation_status
              ]
            }
          />

          <InfoBox
            label="검토 상태"
            value={
              revision
                ? reviewStatusLabel[
                    revision.review_status
                  ]
                : "-"
            }
          />

          <InfoBox
            label="provider"
            value={report.provider}
          />

          <InfoBox
            label="생성일"
            value={formatDateTime(
              report.created_at
            )}
          />

          <InfoBox
            label="승인일"
            value={formatDateTime(
              revision?.approved_at ??
                null
            )}
          />
        </div>

        {report.error_message && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
            {report.error_message}
          </div>
        )}

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <JsonPanel
            title={
              "AI 원본 결과 original_result"
            }
            value={
              report.original_result
            }
          />

          {isEditable && revision ? (
            <div className="rounded-lg border border-[#ead7c8] bg-slate-950 p-4 text-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold">
                  관리자 수정 결과
                  revised_result
                </p>

                {hasUnsavedChanges && (
                  <span className="rounded-md border border-amber-400/60 bg-amber-400/10 px-2 py-1 text-xs font-semibold text-amber-200">
                    저장되지 않은 변경사항
                  </span>
                )}
              </div>

              <textarea
                value={revisedResultText}
                onChange={(event) => {
                  setRevisedResultText(
                    event.target.value
                  );
                  setEditorError("");
                }}
                disabled={isWorking}
                spellCheck={false}
                aria-label={
                  "관리자 수정 결과 JSON"
                }
                className="mt-3 min-h-96 w-full resize-y rounded-md border border-slate-700 bg-slate-900 p-3 font-mono text-xs leading-5 text-slate-100 outline-none transition focus:border-[#d98a6c] disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>
          ) : (
            <JsonPanel
              title={
                "관리자 수정 결과 revised_result"
              }
              value={
                revision?.revised_result ??
                null
              }
            />
          )}
        </div>

        {isEditable && revision ? (
          <div className="mt-4 rounded-lg border border-[#ead7c8] bg-[#fffaf6] p-4">
            <label
              htmlFor={`revision-note-${revision.id}`}
              className="text-sm font-bold text-slate-700"
            >
              검토 메모
            </label>

            <p className="mt-1 text-xs text-slate-500">
              수정 이유나 확인 사항을
              기록합니다.
            </p>

            <textarea
              id={`revision-note-${revision.id}`}
              value={revisionNote}
              onChange={(event) => {
                setRevisionNote(
                  event.target.value
                );
              }}
              disabled={isWorking}
              rows={4}
              className="mt-3 w-full resize-y rounded-md border border-[#ddcdbd] bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-60"
              placeholder="예: 복약 시간과 활동 일정을 환자 상태에 맞게 수정함"
            />
          </div>
        ) : (
          revision?.revision_note && (
            <div className="mt-4 rounded-lg border border-[#ead7c8] bg-[#fffaf6] p-4">
              <p className="text-sm font-bold text-slate-700">
                검토 메모
              </p>

              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                {revision.revision_note}
              </p>
            </div>
          )
        )}

        {editorError && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
            {editorError}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
          {report.generation_status ===
            "GENERATED" &&
            !revision && (
              <ActionButton
                disabled={isWorking}
                onClick={
                  onCreateRevision
                }
              >
                초안 생성
              </ActionButton>
            )}

          {isEditable && revision && (
            <>
              <button
                type="button"
                disabled={
                  isWorking ||
                  !hasUnsavedChanges
                }
                onClick={() =>
                  void handleSaveDraft()
                }
                className="whitespace-nowrap rounded-md border border-[#ddcdbd] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-50"
              >
                임시 저장
              </button>

              <ActionButton
                disabled={isWorking}
                onClick={() =>
                  void handleCompleteReview()
                }
              >
                검토 완료
              </ActionButton>
            </>
          )}

          {revision?.review_status ===
            "REVISED" && (
              <ActionButton
                disabled={isWorking}
                onClick={() =>
                  onRequestApproval(
                    revision.id
                  )
                }
              >
                최종 승인
              </ActionButton>
            )}

          <button
            type="button"
            disabled={isWorking}
            onClick={onClose}
            className="whitespace-nowrap rounded-md border border-[#ddcdbd] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            닫기
          </button>
        </div>
      </section>
    </div>
  );
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[#ead7c8] bg-[#fffaf6] p-4">
      <p className="text-xs font-semibold text-slate-400">{label}</p>
      <p className="mt-2 break-all text-sm font-bold text-slate-800">{value}</p>
    </div>
  );
}

function ApprovalConfirmDialog({
  patientName,
  isWorking,
  onCancel,
  onConfirm,
}: {
  patientName: string | null;
  isWorking: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 p-4">
      <section className="w-full max-w-md rounded-lg bg-white p-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-white">
            !
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              이 스케줄을 최종 승인하시겠습니까?
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              최종 승인 시 {patientName ?? "해당 사용자"}의 보호자가 최종 승인 내용을<br/>
              볼 수 있게 됩니다.
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={isWorking}
            onClick={onConfirm}
            className="rounded-md bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:opacity-50"
          >
            최종 승인
          </button>
          <button
            type="button"
            disabled={isWorking}
            onClick={onCancel}
            className="rounded-md border border-[#ddcdbd] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            취소
          </button>
        </div>
      </section>
    </div>
  );
}

function JsonPanel({ title, value }: { title: string; value: unknown }) {
  return (
    <div className="rounded-lg border border-[#ead7c8] bg-slate-950 p-4 text-white">
      <p className="text-sm font-bold">{title}</p>
      <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap text-xs leading-5 text-slate-200">
        {stringifyJson(value)}
      </pre>
    </div>
  );
}
