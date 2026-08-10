"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ApiError,
} from "@/lib/apiClient";

import {
  buildScheduleChecklistItemId,
  getTodayChecklistSummary,
  getScheduleTaskTitle,
  isScheduleChecklistTask,
  parseStoredScheduleChecklist,
  type TodayChecklistState,
} from "../_lib/checklist";

import {
  getAgeText,
  getCareRecordsForDate,
  getDailyCareRecord,
  getGenderText,
  getKoreaDateKey,
  getTodayScheduleTasks,
  loadAssignedPatientsWithSchedules,
  upsertDailyScheduleChecklist,
  type AssignedPatientWithSchedule,
  type CareRecordResponse,
} from "../_lib/caregiverApi";

type ChecklistItem = {
  id: string;
  time: string | null;
  label: string;
  description: string | null;
  reason: string | null;
  category: string | null;
  priority: string | null;
  required: boolean;
};

type ChecklistPatientOption = {
  row: AssignedPatientWithSchedule;
  state: TodayChecklistState;
  completed: number;
  total: number;
};

const checklistStateOrder: TodayChecklistState[] = [
  "PENDING",
  "COMPLETED",
  "NO_TASKS",
];

const checklistStateLabels: Record<
  TodayChecklistState,
  string
> = {
  PENDING: "진행 필요",
  COMPLETED: "오늘 완료",
  NO_TASKS: "오늘 일정 없음",
};

export default function CaregiverChecklistPage() {
  const [
    rows,
    setRows,
  ] = useState<
    AssignedPatientWithSchedule[]
  >([]);

  const [
    selectedPatientId,
    setSelectedPatientId,
  ] = useState("");

  const [
    checkedIds,
    setCheckedIds,
  ] = useState<string[]>([]);

  const [
    dailyRecords,
    setDailyRecords,
  ] = useState<CareRecordResponse[]>([]);

  const [
    isProgressUnavailable,
    setIsProgressUnavailable,
  ] = useState(false);

  const [
    isChecklistLoading,
    setIsChecklistLoading,
  ] = useState(false);

  const [
    isSaving,
    setIsSaving,
  ] = useState(false);

  const [
    hasUnsavedChanges,
    setHasUnsavedChanges,
  ] = useState(false);

  const [
    saveMessage,
    setSaveMessage,
  ] = useState("");

  const [
    saveErrorMessage,
    setSaveErrorMessage,
  ] = useState("");

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState("");

  const [
    todayLabel,
    setTodayLabel,
  ] = useState("");

  useEffect(() => {
    let isMounted = true;

    setTodayLabel(
      formatTodayLabel(
        new Date()
      )
    );

    async function loadChecklistData() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const todayKey =
          getKoreaDateKey();

        const [
          result,
          recordsResult,
        ] = await Promise.all([
          loadAssignedPatientsWithSchedules(),
          getCareRecordsForDate(
            todayKey
          )
            .then((records) => ({
              records,
              unavailable: false,
            }))
            .catch((error) => {
              console.error(
                "[CHECKLIST_PROGRESS_LOAD_FAILED]",
                {
                  status:
                    error instanceof
                      ApiError
                      ? error.status
                      : "UNKNOWN",
                }
              );

              return {
                records: [],
                unavailable: true,
              };
            }),
        ]);

        if (!isMounted) {
          return;
        }

        setRows(result);
        setDailyRecords(
          recordsResult.records
        );
        setIsProgressUnavailable(
          recordsResult.unavailable
        );

        const requestedPatientId =
          new URLSearchParams(
            window.location.search
          )
            .get("patientId")
            ?.trim() ?? "";

        setSelectedPatientId(
          (current) => {
            if (
              requestedPatientId &&
              result.some(
                (row) =>
                  row.patient
                    .patient_id ===
                  requestedPatientId
              )
            ) {
              return requestedPatientId;
            }

            const currentExists =
              result.some(
                (row) =>
                  row.patient
                    .patient_id ===
                  current
              );

            if (currentExists) {
              return current;
            }

            return (
              result[0]?.patient
                .patient_id ?? ""
            );
          }
        );
      } catch (error) {
        console.error(
          "[CHECKLIST_PAGE_LOAD_FAILED]",
          {
            status:
              error instanceof
                ApiError
                ? error.status
                : "UNKNOWN",
          }
        );

        if (isMounted) {
          setRows([]);
          setSelectedPatientId("");

          setErrorMessage(
            "담당 환자와 승인 케어 계획을 불러오지 못했습니다."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadChecklistData();

    return () => {
      isMounted = false;
    };
  }, []);

  const selectedRow =
    useMemo(
      () =>
        rows.find(
          (row) =>
            row.patient
              .patient_id ===
            selectedPatientId
        ) ?? null,
      [
        rows,
        selectedPatientId,
      ]
    );

  const checklistPatientOptions =
    useMemo(() => {
      const recordsByAssignment =
        new Map(
          dailyRecords.map(
            (record) => [
              record.assignment_id,
              record,
            ]
          )
        );

      return rows.map(
        (row): ChecklistPatientOption => {
          const summary =
            getTodayChecklistSummary(
              row,
              recordsByAssignment.get(
                row.patient.assignment_id
              ) ?? null
            );

          return {
            row,
            state: summary.state,
            completed:
              summary.completed,
            total: summary.total,
          };
        }
      );
    }, [rows, dailyRecords]);

  const checklistItems =
    useMemo(
      () =>
        selectedRow
          ? buildChecklistItems(
              selectedRow
            )
          : [],
      [selectedRow]
    );

  const completedCount =
    useMemo(
      () =>
        checklistItems.filter(
          (item) =>
            checkedIds.includes(
              item.id
            )
        ).length,
      [
        checklistItems,
        checkedIds,
      ]
    );

  const completionRate =
    checklistItems.length > 0
      ? Math.round(
          (
            completedCount /
            checklistItems.length
          ) * 100
        )
      : 0;

  useEffect(() => {
    let isMounted = true;

    async function loadSavedChecklist() {
      setSaveMessage("");
      setSaveErrorMessage("");
      setHasUnsavedChanges(
        false
      );

      if (
        !selectedRow ||
        !selectedRow.schedule
      ) {
        setCheckedIds([]);
        setIsChecklistLoading(
          false
        );

        return;
      }

      try {
        setIsChecklistLoading(
          true
        );

        const record =
          await getDailyCareRecord(
            selectedRow.patient
              .assignment_id,
            getKoreaDateKey()
          );

        if (!isMounted) {
          return;
        }

        const stored =
          parseStoredScheduleChecklist(
            record
              .schedule_checklist
          );

        const currentItemIdSet =
          new Set(
            checklistItems.map(
              (item) =>
                item.id
            )
          );

        const sameRevision =
          stored.reportRevisionId ===
          selectedRow.schedule
            .report_revision_id;

        setCheckedIds(
          sameRevision
            ? stored
                .checkedItemIds
                .filter(
                  (itemId) =>
                    currentItemIdSet
                      .has(
                        itemId
                      )
                )
            : []
        );
      } catch (error) {
        if (!isMounted) {
          return;
        }

        if (
          error instanceof
            ApiError &&
          error.status === 404
        ) {
          setCheckedIds([]);

          return;
        }

        console.error(
          "[CHECKLIST_LOAD_FAILED]",
          {
            status:
              error instanceof
                ApiError
                ? error.status
                : "UNKNOWN",
          }
        );

        setCheckedIds([]);

        setSaveErrorMessage(
          "저장된 체크 상태를 불러오지 못했습니다."
        );
      } finally {
        if (isMounted) {
          setIsChecklistLoading(
            false
          );
        }
      }
    }

    void loadSavedChecklist();

    return () => {
      isMounted = false;
    };
  }, [
    selectedRow,
    checklistItems,
  ]);

  function handlePatientChange(
    patientId: string
  ) {
    setSelectedPatientId(
      patientId
    );

    setCheckedIds([]);

    setHasUnsavedChanges(
      false
    );

    setSaveMessage("");
    setSaveErrorMessage("");
  }

  function toggleCheck(
    itemId: string
  ) {
    if (
      isChecklistLoading ||
      isSaving ||
      selectedRow?.patient
        .assignment_status !==
        "ACTIVE"
    ) {
      return;
    }

    setCheckedIds(
      (current) =>
        current.includes(
          itemId
        )
          ? current.filter(
              (id) =>
                id !== itemId
            )
          : [
              ...current,
              itemId,
            ]
    );

    setHasUnsavedChanges(
      true
    );

    setSaveMessage("");
    setSaveErrorMessage("");
  }

  async function handleSaveChecklist() {
    if (
      !selectedRow ||
      !selectedRow.schedule
    ) {
      setSaveErrorMessage(
        "저장할 케어 계획이 없습니다."
      );

      return;
    }

    if (
      selectedRow.patient
        .assignment_status !==
      "ACTIVE"
    ) {
      setSaveErrorMessage(
        "돌봄 진행 중인 환자의 체크리스트만 저장할 수 있습니다."
      );

      return;
    }

    if (
      checklistItems.length ===
      0
    ) {
      setSaveErrorMessage(
        "오늘 저장할 체크 항목이 없습니다."
      );

      return;
    }

    try {
      setIsSaving(true);
      setSaveMessage("");
      setSaveErrorMessage("");

      const result =
        await upsertDailyScheduleChecklist(
          {
            assignment_id:
              selectedRow.patient
                .assignment_id,

            care_date:
              getKoreaDateKey(),

            report_revision_id:
              selectedRow.schedule
                .report_revision_id,

            item_ids:
              checklistItems.map(
                (item) =>
                  item.id
              ),

            checked_item_ids:
              checkedIds,
          }
        );

      const stored =
        parseStoredScheduleChecklist(
          result
            .schedule_checklist
        );

      const currentItemIdSet =
        new Set(
          checklistItems.map(
            (item) =>
              item.id
          )
        );

      setCheckedIds(
        stored.checkedItemIds
          .filter(
            (itemId) =>
              currentItemIdSet
                .has(
                  itemId
                )
          )
      );

      setHasUnsavedChanges(
        false
      );

      setSaveMessage(
        "오늘의 체크리스트를 저장했습니다."
      );

      setDailyRecords(
        (current) => [
          ...current.filter(
            (record) =>
              record.assignment_id !==
              result.assignment_id
          ),
          result,
        ]
      );
    } catch (error) {
      console.error(
        "[CHECKLIST_SAVE_FAILED]",
        {
          status:
            error instanceof
              ApiError
                ? error.status
                : "UNKNOWN",
        }
      );

      if (
        error instanceof
          ApiError &&
        error.status === 409
      ) {
        setSaveErrorMessage(
          error.message
        );

        return;
      }

      setSaveErrorMessage(
        "체크리스트를 저장하지 못했습니다."
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <header className="mb-5">
        <h1 className="text-2xl font-bold text-slate-900">
          오늘의 돌봄 체크리스트
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          {todayLabel
            ? `${todayLabel} 기준으로 `
            : ""}
          담당 환자의 최종 승인 케어
          계획을 확인합니다.
        </p>
      </header>

      {errorMessage && (
        <section className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
          {errorMessage}
        </section>
      )}

      {!isLoading &&
        !errorMessage && (
          <section className="mb-5 rounded-2xl border border-blue-200 bg-blue-50 px-5 py-4 text-sm text-blue-700">
            오늘 수행한 체크 항목을
            선택한 뒤 체크리스트 저장
            버튼을 눌러 주세요. 저장된
            완료율은 다시 접속했을 때와
            대시보드에도 반영됩니다.
          </section>
        )}

      {isLoading ? (
        <ChecklistStateMessage
          text="담당 환자와 체크리스트를 불러오는 중입니다."
        />
      ) : errorMessage ? (
        <ChecklistStateMessage
          text="체크리스트 정보를 불러올 수 없습니다."
        />
      ) : rows.length === 0 ? (
        <ChecklistStateMessage
          text="현재 배정된 환자가 없습니다."
        />
      ) : (
        <>
          <section className="mb-5 grid gap-4 lg:grid-cols-[minmax(380px,0.9fr)_minmax(0,1.6fr)] xl:grid-cols-[440px_minmax(0,1fr)]">
            <PatientSelectionCard
              options={
                checklistPatientOptions
              }
              selectedPatientId={
                selectedPatientId
              }
              selectedRow={
                selectedRow
              }
              onPatientChange={
                handlePatientChange
              }
              isProgressUnavailable={
                isProgressUnavailable
              }
            />

            <ScheduleSummaryCard
              row={selectedRow}
              completedCount={
                completedCount
              }
              itemCount={
                checklistItems.length
              }
              completionRate={
                completionRate
              }
              isLoading={
                isChecklistLoading
              }
              hasUnsavedChanges={
                hasUnsavedChanges
              }
            />
          </section>

          <ChecklistItemsSection
            row={selectedRow}
            items={checklistItems}
            checkedIds={checkedIds}
            completedCount={
              completedCount
            }
            isLoading={
              isChecklistLoading
            }
            isSaving={isSaving}
            hasUnsavedChanges={
              hasUnsavedChanges
            }
            saveMessage={
              saveMessage
            }
            errorMessage={
              saveErrorMessage
            }
            onToggle={
              toggleCheck
            }
            onSave={() => {
              void handleSaveChecklist();
            }}
          />
        </>
      )}
    </>
  );
}

function PatientSelectionCard({
  options,
  selectedPatientId,
  selectedRow,
  onPatientChange,
  isProgressUnavailable,
}: {
  options: ChecklistPatientOption[];

  selectedPatientId: string;

  selectedRow:
    AssignedPatientWithSchedule |
    null;

  onPatientChange: (
    patientId: string
  ) => void;

  isProgressUnavailable: boolean;
}) {
  return (
    <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <label className="block">
        <span className="text-sm font-bold text-slate-700">
          담당 환자 선택
        </span>

        <select
          value={
            selectedPatientId
          }
          onChange={(event) =>
            onPatientChange(
              event.target.value
            )
          }
          className="mt-3 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
        >
          {checklistStateOrder.map(
            (state) => {
              const groupedOptions =
                options.filter(
                  (option) =>
                    option.state ===
                    state
                );

              if (
                groupedOptions.length ===
                0
              ) {
                return null;
              }

              return (
                <optgroup
                  key={state}
                  label={`${checklistStateLabels[state]} (${groupedOptions.length})`}
                >
                  {groupedOptions.map(
                    (option) => (
                      <option
                        key={
                          option.row
                            .patient
                            .patient_id
                        }
                        value={
                          option.row
                            .patient
                            .patient_id
                        }
                      >
                        {`[${checklistStateLabels[state]}] ${option.row.patient.patient_name}`}
                        {state !==
                        "NO_TASKS"
                          ? ` · ${option.completed}/${option.total} 완료`
                          : " · 예정된 돌봄 없음"}
                        {option.row.patient
                          .guardian_phone
                          ? ` · ${option.row.patient.guardian_phone}`
                          : ""}
                      </option>
                    )
                  )}
                </optgroup>
              );
            }
          )}
        </select>
      </label>

      {isProgressUnavailable && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
          오늘의 저장 상태를 불러오지
          못해 일정이 있는 환자는 진행
          필요로 표시했습니다.
        </p>
      )}

      {selectedRow && (
        <div className="mt-5 rounded-2xl bg-[#fffaf6] p-4">
          <p className="font-bold text-slate-900">
            {
              selectedRow.patient
                .patient_name
            }
          </p>

          <p className="mt-2 text-sm text-slate-500">
            {getAgeText(
              selectedRow.patient
                .birth_date
            )}{" "}
            ·{" "}
            {getGenderText(
              selectedRow.patient
                .gender
            )}{" "}
            ·{" "}
            {selectedRow.patient
              .diagnosis ||
              "진단 정보 없음"}
          </p>

          <p className="mt-2 text-xs text-slate-400">
            배정 상태:{" "}
            {formatAssignmentStatus(
              selectedRow.patient
                .assignment_status
            )}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={
                `/caregiver/patients/` +
                selectedRow.patient
                  .patient_id
              }
              className="rounded-lg border border-[#ead7c8] bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              환자 상세
            </Link>

            <Link
              href={
                (
                  "/caregiver/" +
                  "care-records" +
                  `?assignmentId=${encodeURIComponent(
                    selectedRow.patient
                      .assignment_id
                  )}` +
                  `&patientId=${encodeURIComponent(
                    selectedRow.patient
                      .patient_id
                  )}` +
                  `&careDate=${encodeURIComponent(
                    getKoreaDateKey()
                  )}`
                )
              }
              className="rounded-lg border border-[#ead7c8] bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              돌봄 기록 작성
            </Link>
          </div>
        </div>
      )}
    </article>
  );
}

function ScheduleSummaryCard({
  row,
  completedCount,
  itemCount,
  completionRate,
  isLoading,
  hasUnsavedChanges,
}: {
  row:
    AssignedPatientWithSchedule |
    null;

  completedCount: number;
  itemCount: number;
  completionRate: number;
  isLoading: boolean;
  hasUnsavedChanges: boolean;
}) {
  const schedule =
    row?.schedule ?? null;

  return (
    <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-bold text-slate-900">
              최종 승인 케어 계획
            </h2>

            {hasUnsavedChanges && (
              <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700">
                저장 필요
              </span>
            )}
          </div>

          {!schedule ? (
            <p className="mt-1 text-sm text-slate-500">
              승인된 케어 계획이 없습니다.
            </p>
          ) : (
            <>
              <p className="mt-1 text-sm text-slate-500">
                배정 기간{" "}
                {formatDatePeriod(
                  schedule.start_date,
                  schedule.end_date
                )}
              </p>

              <p className="mt-1 text-xs text-slate-400">
                최종 승인{" "}
                {formatDateTime(
                  schedule.approved_at
                )}
              </p>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-3 text-right">
          <p className="text-xs font-semibold text-slate-400">
            오늘 완료율
          </p>

          <p className="mt-1 text-2xl font-bold text-[#b85c3d]">
            {isLoading
              ? "-"
              : `${completionRate}%`}
          </p>
        </div>
      </div>

      <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-2 rounded-full bg-[#b85c3d] transition-all"
          style={{
            width:
              isLoading
                ? "0%"
                : `${completionRate}%`,
          }}
        />
      </div>

      <p className="mt-3 text-right text-xs font-semibold text-slate-400">
        {isLoading
          ? "저장된 체크 상태를 불러오는 중입니다."
          : (
              <>
                {completedCount} /{" "}
                {itemCount}개 체크
              </>
            )}
      </p>
    </article>
  );
}

function ChecklistItemsSection({
  row,
  items,
  checkedIds,
  completedCount,
  isLoading,
  isSaving,
  hasUnsavedChanges,
  saveMessage,
  errorMessage,
  onToggle,
  onSave,
}: {
  row:
    AssignedPatientWithSchedule |
    null;

  items: ChecklistItem[];
  checkedIds: string[];
  completedCount: number;
  isLoading: boolean;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  saveMessage: string;
  errorMessage: string;

  onToggle: (
    itemId: string
  ) => void;

  onSave: () => void;
}) {
  const hasSchedule =
    row?.schedule !== null &&
    row?.schedule !== undefined;

  const isActive =
    row?.patient
      .assignment_status ===
    "ACTIVE";

  const interactionDisabled =
    !isActive ||
    isLoading ||
    isSaving;

  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
        <h2 className="font-bold text-slate-900">
          오늘의 체크 항목
        </h2>

        <span className="rounded-md border border-[#ead7c8] px-2 py-0.5 text-xs font-bold text-slate-500">
          {completedCount}/
          {items.length}
        </span>
      </div>

      <div className="p-5">
        {!hasSchedule ? (
          <ChecklistEmptyState
            title="승인된 케어 계획이 없습니다."
            description="관리자가 최종 승인한 케어 계획이 만들어진 후 체크 항목을 확인할 수 있습니다."
          />
        ) : isLoading ? (
          <ChecklistEmptyState
            title="저장된 체크 상태를 불러오는 중입니다."
            description="잠시만 기다려 주세요."
          />
        ) : items.length === 0 ? (
          <ChecklistEmptyState
            title="오늘 수행할 케어 항목이 없습니다."
            description="배정 기간과 오늘 요일에 해당하는 승인 스케줄이 없습니다."
          />
        ) : (
          <>
            <div className="space-y-3">
              {items.map(
                (item) => {
                  const isChecked =
                    checkedIds.includes(
                      item.id
                    );

                  return (
                    <ChecklistItemCard
                      key={item.id}
                      item={item}
                      isChecked={
                        isChecked
                      }
                      disabled={
                        interactionDisabled
                      }
                      onToggle={() =>
                        onToggle(
                          item.id
                        )
                      }
                    />
                  );
                }
              )}
            </div>

            <div className="mt-6 border-t border-[#ead7c8] pt-5">
              {saveMessage && (
                <p className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                  {saveMessage}
                </p>
              )}

              {errorMessage && (
                <p className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                  {errorMessage}
                </p>
              )}

              {!isActive && (
                <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
                  돌봄 시작 후 체크
                  항목을 선택하고 저장할
                  수 있습니다.
                </p>
              )}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-5 text-slate-400">
                  체크 상태를 변경한 뒤
                  저장해야 새로고침과
                  대시보드에 반영됩니다.
                </p>

                <button
                  type="button"
                  onClick={onSave}
                  disabled={
                    !isActive ||
                    isLoading ||
                    isSaving ||
                    items.length ===
                      0 ||
                    !hasUnsavedChanges
                  }
                  className="shrink-0 rounded-xl bg-[#b85c3d] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {isSaving
                    ? "저장 중..."
                    : "체크리스트 저장"}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function ChecklistItemCard({
  item,
  isChecked,
  disabled,
  onToggle,
}: {
  item: ChecklistItem;
  isChecked: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <label
      className={`flex items-start gap-4 rounded-2xl border px-4 py-4 transition ${
        disabled
          ? (
              "cursor-not-allowed " +
              "border-[#ead7c8] " +
              "bg-slate-50 " +
              "opacity-70"
            )
          : isChecked
            ? (
                "cursor-pointer " +
                "border-[#b85c3d] " +
                "bg-[#fff1e8]"
              )
            : (
                "cursor-pointer " +
                "border-[#ead7c8] " +
                "bg-white " +
                "hover:border-[#b85c3d]"
              )
      }`}
    >
      <input
        type="checkbox"
        checked={isChecked}
        disabled={disabled}
        onChange={onToggle}
        className="mt-1 h-4 w-4 accent-[#b85c3d] disabled:cursor-not-allowed"
      />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {item.time && (
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-500">
              {formatTaskTime(
                item.time
              )}
            </span>
          )}

          <p
            className={`font-bold ${
              isChecked
                ? (
                    "text-[#b85c3d] " +
                    "line-through"
                  )
                : "text-slate-900"
            }`}
          >
            {item.label}
          </p>

          {item.required && (
            <span className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-600">
              필수
            </span>
          )}

          {item.priority &&
            !item.required && (
              <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                {item.priority}
              </span>
            )}

          {item.category && (
            <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-600">
              {item.category}
            </span>
          )}
        </div>

        {item.description && (
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-500">
            {item.description}
          </p>
        )}

        {item.reason && (
          <div className="mt-3 rounded-xl border border-[#ead7c8] bg-[#fffaf6] px-3 py-2">
            <p className="text-xs font-semibold text-[#b85c3d]">
              수행 참고사항
            </p>

            <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-500">
              {item.reason}
            </p>
          </div>
        )}
      </div>
    </label>
  );
}

function ChecklistEmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#ead7c8] bg-white py-14 text-center">
      <p className="font-semibold text-slate-500">
        {title}
      </p>

      <p className="mt-2 text-sm text-slate-400">
        {description}
      </p>
    </div>
  );
}

function ChecklistStateMessage({
  text,
}: {
  text: string;
}) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white px-5 py-20 text-center shadow-sm">
      <p className="font-semibold text-slate-500">
        {text}
      </p>
    </section>
  );
}

function buildChecklistItems(
  row: AssignedPatientWithSchedule
): ChecklistItem[] {
  const tasks =
    getTodayScheduleTasks(
      row.schedule
    ).filter(
      isScheduleChecklistTask
    );

  return tasks
    .map(
      (
        task,
        index
      ): ChecklistItem => {
        const title =
          getScheduleTaskTitle(
            task
          );

        const priority =
          task.priority
            ?.trim() ||
          null;

        return {
          id:
            buildScheduleChecklistItemId(
              row,
              task,
              index
            ),

          time:
            task.time
              ?.trim() ||
            null,

          label: title,

          description:
            task.detail
              ?.trim() ||
            null,

          reason:
            task.reason
              ?.trim() ||
            null,

          category:
            task.category
              ?.trim() ||
            null,

          priority,

          required:
            priority ===
            "필수",
        };
      }
    )
    .sort(
      compareChecklistItems
    );
}

function compareChecklistItems(
  first: ChecklistItem,
  second: ChecklistItem
) {
  const firstTime =
    getTaskSortMinutes(
      first.time
    );

  const secondTime =
    getTaskSortMinutes(
      second.time
    );

  if (
    firstTime !==
    secondTime
  ) {
    return (
      firstTime -
      secondTime
    );
  }

  return first.label.localeCompare(
    second.label,
    "ko"
  );
}

function getTaskSortMinutes(
  value: string | null
) {
  if (!value) {
    return Number.MAX_SAFE_INTEGER;
  }

  const match =
    value.match(
      /(\d{1,2}):(\d{2})/
    );

  if (!match) {
    return Number.MAX_SAFE_INTEGER;
  }

  const hour =
    Number(match[1]);

  const minute =
    Number(match[2]);

  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return Number.MAX_SAFE_INTEGER;
  }

  return (
    hour * 60 +
    minute
  );
}

function formatTaskTime(
  value: string
) {
  const matches = [
    ...value.matchAll(
      /(\d{1,2}):(\d{2})/g
    ),
  ];

  const normalizedTimes =
    matches
      .map((match) =>
        normalizeClockTime(
          match[1],
          match[2]
        )
      )
      .filter(
        (
          time
        ): time is string =>
          time !== null
      );

  if (
    normalizedTimes.length >=
    2
  ) {
    return `${toKoreanTime(
      normalizedTimes[0]
    )} - ${toKoreanTime(
      normalizedTimes[1]
    )}`;
  }

  if (
    normalizedTimes.length ===
    1
  ) {
    return toKoreanTime(
      normalizedTimes[0]
    );
  }

  return value;
}

function normalizeClockTime(
  hourValue: string,
  minuteValue: string
) {
  const hour =
    Number(hourValue);

  const minute =
    Number(minuteValue);

  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  return `${String(
    hour
  ).padStart(
    2,
    "0"
  )}:${String(
    minute
  ).padStart(
    2,
    "0"
  )}`;
}

function toKoreanTime(
  value: string
) {
  const [
    hour,
    minute,
  ] = value
    .split(":")
    .map(Number);

  const label =
    hour < 12
      ? "오전"
      : "오후";

  const displayHour =
    hour % 12 || 12;

  return `${label} ${displayHour}:${String(
    minute
  ).padStart(
    2,
    "0"
  )}`;
}

function formatTodayLabel(
  date: Date
) {
  return new Intl.DateTimeFormat(
    "ko-KR",
    {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "long",
    }
  ).format(date);
}

function formatDatePeriod(
  startDate: string,
  endDate: string
) {
  return (
    `${startDate} ~ ` +
    endDate
  );
}

function formatDateTime(
  value: string | null
) {
  if (!value) {
    return "-";
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "-";
  }

  return new Intl.DateTimeFormat(
    "ko-KR",
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }
  ).format(date);
}

function formatAssignmentStatus(
  status: string
) {
  const labels: Record<
    string,
    string
  > = {
    REQUESTED: "수락 대기",
    ACCEPTED: "수락됨",
    ACTIVE: "진행 중",
    COMPLETED: "돌봄 완료",
    REJECTED: "거절",
    CANCELLED: "취소",
  };

  return (
    labels[status] ??
    status
  );
}
