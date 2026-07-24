"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  getAgeText,
  getGenderText,
  getTodayScheduleTasks,
  loadAssignedPatientsWithSchedules,
  type AssignedPatientWithSchedule,
  type ScheduleTask,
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

const dayOffKeywords = [
  "휴무",
  "휴일",
  "근무없음",
  "일정없음",
  "dayoff",
  "offday",
];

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
      formatTodayLabel(new Date())
    );

    async function loadChecklistData() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const result =
          await loadAssignedPatientsWithSchedules();

        if (!isMounted) {
          return;
        }

        setRows(result);

        setSelectedPatientId(
          (current) => {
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
        console.error(error);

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
            row.patient.patient_id ===
            selectedPatientId
        ) ?? null,
      [
        rows,
        selectedPatientId,
      ]
    );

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

  function handlePatientChange(
    patientId: string
  ) {
    setSelectedPatientId(
      patientId
    );

    setCheckedIds([]);
  }

  function toggleCheck(
    itemId: string
  ) {
    setCheckedIds(
      (current) =>
        current.includes(itemId)
          ? current.filter(
              (id) =>
                id !== itemId
            )
          : [
              ...current,
              itemId,
            ]
    );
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
          담당 환자의 최종 승인
          케어 계획을 확인합니다.
        </p>
      </header>

      {errorMessage && (
        <section className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
          {errorMessage}
        </section>
      )}

      {!isLoading &&
        !errorMessage && (
          <section className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-700">
            체크 상태는 현재
            화면에서만 유지되며
            새로고침하면 초기화됩니다.
            체크 결과 저장은 돌봄 기록
            API 연동 후 제공됩니다.
          </section>
        )}

      {isLoading ? (
        <ChecklistStateMessage text="담당 환자와 체크리스트를 불러오는 중입니다." />
      ) : errorMessage ? (
        <ChecklistStateMessage text="체크리스트 정보를 불러올 수 없습니다." />
      ) : rows.length === 0 ? (
        <ChecklistStateMessage text="현재 배정된 환자가 없습니다." />
      ) : (
        <>
          <section className="mb-5 grid gap-4 lg:grid-cols-[320px_1fr]">
            <PatientSelectionCard
              rows={rows}
              selectedPatientId={
                selectedPatientId
              }
              selectedRow={
                selectedRow
              }
              onPatientChange={
                handlePatientChange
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
            />
          </section>

          <ChecklistItemsSection
            row={selectedRow}
            items={checklistItems}
            checkedIds={checkedIds}
            completedCount={
              completedCount
            }
            onToggle={toggleCheck}
          />
        </>
      )}
    </>
  );
}

function PatientSelectionCard({
  rows,
  selectedPatientId,
  selectedRow,
  onPatientChange,
}: {
  rows:
    AssignedPatientWithSchedule[];

  selectedPatientId: string;

  selectedRow:
    AssignedPatientWithSchedule |
    null;

  onPatientChange: (
    patientId: string
  ) => void;
}) {
  return (
    <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <label className="block">
        <span className="text-sm font-bold text-slate-700">
          담당 환자 선택
        </span>

        <select
          value={selectedPatientId}
          onChange={(event) =>
            onPatientChange(
              event.target.value
            )
          }
          className="mt-3 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
        >
          {rows.map((row) => (
            <option
              key={
                row.patient.patient_id
              }
              value={
                row.patient.patient_id
              }
            >
              {
                row.patient
                  .patient_name
              }
              {row.patient
                .guardian_phone
                ? ` (${row.patient.guardian_phone})`
                : ""}
            </option>
          ))}
        </select>
      </label>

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
              href={`/caregiver/patients/${selectedRow.patient.patient_id}`}
              className="rounded-lg border border-[#ead7c8] bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              환자 상세
            </Link>

            <span
              title="돌봄 기록 API 연동 후 활성화됩니다."
              className="cursor-not-allowed rounded-lg bg-slate-200 px-3 py-2 text-xs font-semibold text-slate-400"
            >
              기록 작성 준비 중
            </span>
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
}: {
  row:
    AssignedPatientWithSchedule |
    null;

  completedCount: number;
  itemCount: number;
  completionRate: number;
}) {
  const schedule =
    row?.schedule ?? null;

  return (
    <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-bold text-slate-900">
            최종 승인 케어 계획
          </h2>

          {!schedule ? (
            <p className="mt-1 text-sm text-slate-500">
              승인된 케어 계획이
              없습니다.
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
            화면 내 완료율
          </p>

          <p className="mt-1 text-2xl font-bold text-[#b85c3d]">
            {completionRate}%
          </p>
        </div>
      </div>

      <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-2 rounded-full bg-[#b85c3d] transition-all"
          style={{
            width: `${completionRate}%`,
          }}
        />
      </div>

      <p className="mt-3 text-right text-xs font-semibold text-slate-400">
        {completedCount} /{" "}
        {itemCount}개 체크
      </p>
    </article>
  );
}

function ChecklistItemsSection({
  row,
  items,
  checkedIds,
  completedCount,
  onToggle,
}: {
  row:
    AssignedPatientWithSchedule |
    null;

  items: ChecklistItem[];
  checkedIds: string[];
  completedCount: number;

  onToggle: (
    itemId: string
  ) => void;
}) {
  const hasSchedule =
    row?.schedule !== null &&
    row?.schedule !== undefined;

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
        ) : items.length === 0 ? (
          <ChecklistEmptyState
            title="오늘 수행할 케어 항목이 없습니다."
            description="배정 기간과 오늘 요일에 해당하는 승인 스케줄이 없습니다."
          />
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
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
                  onToggle={() =>
                    onToggle(item.id)
                  }
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function ChecklistItemCard({
  item,
  isChecked,
  onToggle,
}: {
  item: ChecklistItem;
  isChecked: boolean;
  onToggle: () => void;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-4 rounded-2xl border px-4 py-4 transition ${
        isChecked
          ? "border-[#b85c3d] bg-[#fff1e8]"
          : "border-[#ead7c8] bg-white hover:border-[#b85c3d]"
      }`}
    >
      <input
        type="checkbox"
        checked={isChecked}
        onChange={onToggle}
        className="mt-1 h-4 w-4 accent-[#b85c3d]"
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
                ? "text-[#b85c3d] line-through"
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
      (task) =>
        !isDayOffTask(task)
    );

  return tasks
    .map(
      (
        task,
        index
      ): ChecklistItem => {
        const title =
          task.title?.trim() ||
          task.category?.trim() ||
          "케어 항목";

        const priority =
          task.priority?.trim() ||
          null;

        return {
          id: [
            row.patient
              .assignment_id,
            task.time?.trim() ||
              "unknown-time",
            title,
            index,
          ].join("-"),

          time:
            task.time?.trim() ||
            null,

          label: title,

          description:
            task.detail?.trim() ||
            null,

          reason:
            task.reason?.trim() ||
            null,

          category:
            task.category?.trim() ||
            null,

          priority,

          required:
            priority === "필수",
        };
      }
    )
    .sort(compareChecklistItems);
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
    firstTime !== secondTime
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

  return hour * 60 + minute;
}

function isDayOffTask(
  task: ScheduleTask
) {
  const normalizedText = [
    task.time,
    task.title,
    task.category,
    task.detail,
    task.reason,
  ]
    .filter(
      (
        value
      ): value is string =>
        typeof value ===
          "string" &&
        value.trim().length >
          0
    )
    .join(" ")
    .toLowerCase()
    .replace(/\s+/g, "");

  return dayOffKeywords.some(
    (keyword) =>
      normalizedText.includes(
        keyword
      )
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
    normalizedTimes.length >= 2
  ) {
    return `${toKoreanTime(
      normalizedTimes[0]
    )} - ${toKoreanTime(
      normalizedTimes[1]
    )}`;
  }

  if (
    normalizedTimes.length === 1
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
  ).padStart(2, "0")}`;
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
  ).padStart(2, "0")}`;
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
  return `${startDate} ~ ${endDate}`;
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
    ACCEPTED: "수락됨",
    ACTIVE: "진행 중",
  };

  return (
    labels[status] ??
    status
  );
}