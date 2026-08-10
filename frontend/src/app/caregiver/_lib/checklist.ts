import {
  getTodayScheduleTasks,
  type AssignedPatientWithSchedule,
  type CareRecordResponse,
  type ScheduleTask,
} from "./caregiverApi";

const dayOffKeywords = [
  "휴무",
  "휴일",
  "근무없음",
  "일정없음",
  "dayoff",
  "offday",
];

export type StoredScheduleChecklist = {
  reportRevisionId: string | null;
  itemIds: string[];
  checkedItemIds: string[];
};

export type ScheduleChecklistProgress = {
  total: number;
  completed: number;
  rate: number;
};

export type TodayChecklistState =
  | "PENDING"
  | "COMPLETED"
  | "NO_TASKS";

export type TodayChecklistSummary =
  ScheduleChecklistProgress & {
    state: TodayChecklistState;
  };

export function isScheduleChecklistTask(
  task: ScheduleTask
) {
  const text = [
    task.title,
    task.category,
    task.detail,
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, "")
    .toLowerCase();

  return !dayOffKeywords.some(
    (keyword) =>
      text.includes(keyword)
  );
}

export function getScheduleTaskTitle(
  task: ScheduleTask
) {
  return (
    task.title?.trim() ||
    task.category?.trim() ||
    "케어 항목"
  );
}

export function buildScheduleChecklistItemId(
  row: AssignedPatientWithSchedule,
  task: ScheduleTask,
  index: number
) {
  return [
    row.patient.assignment_id,
    task.time?.trim() ||
      "unknown-time",
    getScheduleTaskTitle(task),
    index,
  ].join("-");
}

export function getTodayScheduleChecklistItemIds(
  row: AssignedPatientWithSchedule
) {
  return getTodayScheduleTasks(
    row.schedule
  )
    .filter(
      isScheduleChecklistTask
    )
    .map(
      (task, index) =>
        buildScheduleChecklistItemId(
          row,
          task,
          index
        )
    );
}

export function parseStoredScheduleChecklist(
  value: unknown
): StoredScheduleChecklist {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return {
      reportRevisionId: null,
      itemIds: [],
      checkedItemIds: [],
    };
  }

  const raw =
    value as Record<
      string,
      unknown
    >;

  return {
    reportRevisionId:
      typeof raw.report_revision_id
        === "string"
        ? raw.report_revision_id
        : null,

    itemIds:
      getUniqueStrings(
        raw.item_ids
      ),

    checkedItemIds:
      getUniqueStrings(
        raw.checked_item_ids
      ),
  };
}

export function getScheduleChecklistProgress(
  row: AssignedPatientWithSchedule,
  record: CareRecordResponse | null
): ScheduleChecklistProgress {
  const currentItemIds =
    getTodayScheduleChecklistItemIds(
      row
    );

  const total =
    currentItemIds.length;

  if (
    total === 0 ||
    !row.schedule ||
    !record
  ) {
    return {
      total,
      completed: 0,
      rate: 0,
    };
  }

  const stored =
    parseStoredScheduleChecklist(
      record.schedule_checklist
    );

  if (
    stored.reportRevisionId !==
    row.schedule.report_revision_id
  ) {
    return {
      total,
      completed: 0,
      rate: 0,
    };
  }

  const checkedSet =
    new Set(
      stored.checkedItemIds
    );

  const completed =
    currentItemIds.filter(
      (itemId) =>
        checkedSet.has(itemId)
    ).length;

  return {
    total,
    completed,
    rate:
      total > 0
        ? Math.round(
            (
              completed /
              total
            ) * 100
          )
        : 0,
  };
}

export function getTodayChecklistSummary(
  row: AssignedPatientWithSchedule,
  record: CareRecordResponse | null
): TodayChecklistSummary {
  const progress =
    getScheduleChecklistProgress(
      row,
      record
    );

  if (progress.total === 0) {
    return {
      ...progress,
      state: "NO_TASKS",
    };
  }

  if (
    progress.completed ===
    progress.total
  ) {
    return {
      ...progress,
      state: "COMPLETED",
    };
  }

  return {
    ...progress,
    state: "PENDING",
  };
}

function getUniqueStrings(
  value: unknown
) {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(
    new Set(
      value.filter(
        (
          item
        ): item is string =>
          typeof item ===
            "string" &&
          item.trim().length > 0
      )
    )
  );
}
