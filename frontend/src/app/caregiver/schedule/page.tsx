"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  getScheduleTasksForDate,
  loadAssignedPatientsWithSchedules,
  type AssignedPatientWithSchedule,
  type ScheduleTask,
} from "../_lib/caregiverApi";

type ScheduleView =
  | "month"
  | "week"
  | "day";

type ScheduleEvent = {
  id: string;
  date: string;

  startTime: string | null;
  endTime: string | null;
  timeLabel: string;

  assignmentId: string;
  patientId: string;
  patientName: string;

  title: string;
  detail: string | null;
  category: string | null;
  priority: string | null;
};

const viewLabels: Record<
  ScheduleView,
  string
> = {
  month: "month",
  week: "week",
  day: "day",
};

const weekDays = [
  "일",
  "월",
  "화",
  "수",
  "목",
  "금",
  "토",
];

export default function CaregiverSchedulePage() {
  const [
    rows,
    setRows,
  ] = useState<
    AssignedPatientWithSchedule[]
  >([]);

  const [
    view,
    setView,
  ] = useState<ScheduleView>("week");

  const [
    selectedDate,
    setSelectedDate,
  ] = useState(
    () => new Date()
  );

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadSchedules() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const result =
          await loadAssignedPatientsWithSchedules();

        if (isMounted) {
          setRows(result);
        }
      } catch (error) {
        console.error(error);

        if (isMounted) {
          setRows([]);
          setErrorMessage(
            "담당 환자와 케어 스케줄을 불러오지 못했습니다."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadSchedules();

    return () => {
      isMounted = false;
    };
  }, []);

  const currentTitle =
    useMemo(() => {
      if (view === "month") {
        return `${selectedDate.getFullYear()}년 ${
          selectedDate.getMonth() + 1
        }월`;
      }

      if (view === "day") {
        return `${selectedDate.getFullYear()}년 ${
          selectedDate.getMonth() + 1
        }월 ${selectedDate.getDate()}일`;
      }

      const week =
        getWeekDates(selectedDate);

      const start = week[0];
      const end = week[6];

      return [
        `${start.getFullYear()}년`,
        `${start.getMonth() + 1}월`,
        `${start.getDate()}일`,
        "-",
        start.getFullYear() !==
        end.getFullYear()
          ? `${end.getFullYear()}년`
          : "",
        `${end.getMonth() + 1}월`,
        `${end.getDate()}일`,
      ]
        .filter(Boolean)
        .join(" ");
    }, [
      selectedDate,
      view,
    ]);

  const visibleRange =
    useMemo(
      () =>
        getVisibleDateRange(
          view,
          selectedDate
        ),
      [
        selectedDate,
        view,
      ]
    );

  const visibleEvents =
    useMemo(
      () =>
        buildScheduleEvents(
          rows,
          visibleRange.start,
          visibleRange.end
        ),
      [
        rows,
        visibleRange,
      ]
    );

  const calendarHours =
    useMemo(
      () =>
        buildCalendarHours(
          visibleEvents
        ),
      [visibleEvents]
    );

  const missingScheduleCount =
    useMemo(
      () =>
        rows.filter(
          (row) =>
            row.schedule === null
        ).length,
      [rows]
    );

  function moveDate(
    direction: -1 | 1
  ) {
    setSelectedDate(
      (current) => {
        const next =
          cloneDate(current);

        if (view === "month") {
          next.setMonth(
            next.getMonth() +
              direction
          );
        } else if (
          view === "week"
        ) {
          next.setDate(
            next.getDate() +
              direction * 7
          );
        } else {
          next.setDate(
            next.getDate() +
              direction
          );
        }

        return next;
      }
    );
  }

  return (
    <>
      <header className="mb-5">
        <h1 className="text-2xl font-bold text-slate-900">
          내 스케줄
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          담당 환자의 최종 승인
          케어 계획을 월·주·일
          단위로 확인합니다.
        </p>
      </header>

      {errorMessage && (
        <section className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
          {errorMessage}
        </section>
      )}

      {!isLoading &&
        !errorMessage &&
        missingScheduleCount > 0 && (
          <section className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-700">
            담당 환자{" "}
            {missingScheduleCount}명의
            승인 스케줄이 없거나
            스케줄을 불러오지
            못했습니다. 조회된
            스케줄은 계속
            표시됩니다.
          </section>
        )}

      <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
        <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                moveDate(-1)
              }
              className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-800 text-xl font-bold text-white transition hover:bg-slate-700"
              aria-label="이전 기간"
            >
              ‹
            </button>

            <button
              type="button"
              onClick={() =>
                moveDate(1)
              }
              className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-800 text-xl font-bold text-white transition hover:bg-slate-700"
              aria-label="다음 기간"
            >
              ›
            </button>

            <button
              type="button"
              onClick={() =>
                setSelectedDate(
                  new Date()
                )
              }
              className="rounded-lg bg-slate-800 px-4 py-3 text-sm font-bold text-white transition hover:bg-slate-700"
            >
              today
            </button>
          </div>

          <h2 className="text-center text-2xl font-bold text-slate-900 lg:text-3xl">
            {currentTitle}
          </h2>

          <div className="flex overflow-hidden rounded-lg border border-slate-800 bg-slate-800">
            {(
              Object.keys(
                viewLabels
              ) as ScheduleView[]
            ).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() =>
                  setView(item)
                }
                className={`px-4 py-3 text-sm font-bold transition ${
                  view === item
                    ? "bg-slate-900 text-white"
                    : "bg-slate-800 text-slate-200 hover:bg-slate-700"
                }`}
              >
                {
                  viewLabels[
                    item
                  ]
                }
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <CalendarStateMessage text="담당 환자와 승인 스케줄을 불러오는 중입니다." />
        ) : errorMessage ? (
          <CalendarStateMessage text="스케줄 정보를 불러올 수 없습니다." />
        ) : rows.length ===
          0 ? (
          <CalendarStateMessage text="현재 배정된 환자가 없습니다." />
        ) : (
          <>
            {visibleEvents.length ===
              0 && (
              <div className="mb-4 rounded-2xl border border-dashed border-[#ead7c8] bg-[#fffaf6] px-4 py-4 text-center text-sm text-slate-400">
                선택한 기간에
                표시할 승인 케어
                일정이 없습니다.
              </div>
            )}

            {view ===
              "week" && (
              <WeekCalendar
                date={
                  selectedDate
                }
                events={
                  visibleEvents
                }
                hours={
                  calendarHours
                }
              />
            )}

            {view ===
              "day" && (
              <DayCalendar
                date={
                  selectedDate
                }
                events={
                  visibleEvents
                }
                hours={
                  calendarHours
                }
              />
            )}

            {view ===
              "month" && (
              <MonthCalendar
                date={
                  selectedDate
                }
                events={
                  visibleEvents
                }
                onSelectDate={
                  setSelectedDate
                }
                onSelectView={
                  setView
                }
              />
            )}
          </>
        )}
      </section>
    </>
  );
}

function WeekCalendar({
  date,
  events,
  hours,
}: {
  date: Date;
  events: ScheduleEvent[];
  hours: number[];
}) {
  const week =
    getWeekDates(date);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[1050px] border border-slate-200">
        <div className="grid grid-cols-[80px_repeat(7,1fr)] border-b border-slate-200">
          <div className="border-r border-slate-200" />

          {week.map((day) => (
            <div
              key={
                day.toISOString()
              }
              className="border-r border-slate-200 py-2 text-center font-bold text-slate-800 last:border-r-0"
            >
              {formatMonthDay(
                day
              )}
              . (
              {
                weekDays[
                  day.getDay()
                ]
              }
              )
            </div>
          ))}
        </div>

        <div className="grid grid-cols-[80px_repeat(7,1fr)] border-b border-slate-200">
          <div className="border-r border-slate-200 py-4 text-center text-sm text-slate-500">
            시간 미정
          </div>

          {week.map((day) => {
            const undatedEvents =
              eventsForDate(
                events,
                day
              ).filter(
                (event) =>
                  !event.startTime
              );

            return (
              <div
                key={
                  day.toISOString()
                }
                className="min-h-12 space-y-1 border-r border-slate-200 p-1 last:border-r-0"
              >
                {undatedEvents.map(
                  (event) => (
                    <ScheduleBlock
                      key={
                        event.id
                      }
                      event={
                        event
                      }
                      compact
                    />
                  )
                )}
              </div>
            );
          })}
        </div>

        {hours.map((hour) => (
          <div
            key={hour}
            className="grid min-h-16 grid-cols-[80px_repeat(7,1fr)] border-b border-slate-200 last:border-b-0"
          >
            <div className="border-r border-slate-200 px-2 py-2 text-right text-sm text-slate-500">
              {formatHour(hour)}
            </div>

            {week.map((day) => {
              const hourEvents =
                eventsForDateHour(
                  events,
                  day,
                  hour
                );

              return (
                <div
                  key={`${day.toISOString()}-${hour}`}
                  className="min-h-16 space-y-1 border-r border-slate-200 bg-[linear-gradient(to_bottom,transparent_49%,#edf0f2_50%,transparent_51%)] p-1 last:border-r-0"
                >
                  {hourEvents.map(
                    (event) => (
                      <ScheduleBlock
                        key={
                          event.id
                        }
                        event={
                          event
                        }
                        compact
                      />
                    )
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function DayCalendar({
  date,
  events,
  hours,
}: {
  date: Date;
  events: ScheduleEvent[];
  hours: number[];
}) {
  const dateEvents =
    eventsForDate(
      events,
      date
    );

  const undatedEvents =
    dateEvents.filter(
      (event) =>
        !event.startTime
    );

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[900px] border border-slate-200">
        <div className="border-b border-slate-200 py-2 text-center font-bold text-slate-800">
          {
            weekDays[
              date.getDay()
            ]
          }
          요일
        </div>

        <div className="grid grid-cols-[100px_1fr] border-b border-slate-200">
          <div className="border-r border-slate-200 py-4 text-center text-sm text-slate-500">
            시간 미정
          </div>

          <div className="space-y-2 p-2">
            {undatedEvents.length ===
            0 ? (
              <p className="py-3 text-center text-xs text-slate-300">
                시간 미정 일정
                없음
              </p>
            ) : (
              undatedEvents.map(
                (event) => (
                  <ScheduleBlock
                    key={
                      event.id
                    }
                    event={
                      event
                    }
                  />
                )
              )
            )}
          </div>
        </div>

        {hours.map((hour) => {
          const hourEvents =
            eventsForDateHour(
              events,
              date,
              hour
            );

          return (
            <div
              key={hour}
              className="grid min-h-16 grid-cols-[100px_1fr] border-b border-slate-200 last:border-b-0"
            >
              <div className="border-r border-slate-200 px-2 py-2 text-right text-sm text-slate-500">
                {formatHour(
                  hour
                )}
              </div>

              <div className="min-h-16 space-y-2 bg-[linear-gradient(to_bottom,transparent_49%,#edf0f2_50%,transparent_51%)] p-2">
                {hourEvents.map(
                  (event) => (
                    <ScheduleBlock
                      key={
                        event.id
                      }
                      event={
                        event
                      }
                    />
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MonthCalendar({
  date,
  events,
  onSelectDate,
  onSelectView,
}: {
  date: Date;
  events: ScheduleEvent[];
  onSelectDate: (
    date: Date
  ) => void;
  onSelectView: (
    view: ScheduleView
  ) => void;
}) {
  const monthDays =
    getMonthGrid(date);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[1050px] border border-slate-200">
        <div className="grid grid-cols-7 border-b border-slate-200">
          {weekDays.map((day) => (
            <div
              key={day}
              className="border-r border-slate-200 py-2 text-center font-bold text-slate-800 last:border-r-0"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {monthDays.map(
            (day) => {
              const isCurrentMonth =
                day.getMonth() ===
                date.getMonth();

              const dayEvents =
                eventsForDate(
                  events,
                  day
                );

              return (
                <button
                  key={
                    day.toISOString()
                  }
                  type="button"
                  onClick={() => {
                    onSelectDate(
                      cloneDate(
                        day
                      )
                    );
                    onSelectView(
                      "day"
                    );
                  }}
                  className="min-h-36 border-b border-r border-slate-200 p-2 text-left transition hover:bg-[#fffaf6] last:border-r-0"
                >
                  <p
                    className={`text-right font-semibold ${
                      isCurrentMonth
                        ? "text-slate-700"
                        : "text-slate-300"
                    }`}
                  >
                    {day.getDate()}
                    일
                  </p>

                  <div className="mt-2 space-y-1">
                    {dayEvents
                      .slice(0, 5)
                      .map(
                        (
                          event
                        ) => (
                          <p
                            key={
                              event.id
                            }
                            className="truncate text-xs font-semibold text-slate-700"
                          >
                            <span className="mr-1 inline-block h-2 w-2 rounded-full bg-blue-500" />

                            {formatCompactEventTime(
                              event
                            )}{" "}
                            {event.patientName}
                          </p>
                        )
                      )}

                    {dayEvents.length >
                      5 && (
                      <p className="text-xs text-slate-400">
                        +
                        {dayEvents.length -
                          5}
                        건
                      </p>
                    )}
                  </div>
                </button>
              );
            }
          )}
        </div>
      </div>
    </div>
  );
}

function formatCompactEventTime(
  event: ScheduleEvent
) {
  if (event.startTime) {
    return toKoreanTime(
      event.startTime
    );
  }

  return (
    event.timeLabel ||
    "시간 미정"
  );
}

function ScheduleBlock({
  event,
  compact = false,
}: {
  event: ScheduleEvent;
  compact?: boolean;
}) {
  return (
    <Link
      href={`/caregiver/patients/${event.patientId}?tab=today-care`}
      className={`block rounded-md bg-blue-500 px-2 py-1 text-left text-xs font-bold text-white shadow-sm transition hover:bg-blue-600 ${
        compact
          ? "min-h-12"
          : "min-h-14"
      }`}
    >
      <p className="truncate">
        {formatEventTime(event)}
      </p>

      <p className="mt-1 truncate">
        {event.patientName}
      </p>

      <p className="mt-1 truncate font-medium text-blue-50">
        {event.title}
      </p>
    </Link>
  );
}

function formatEventTime(
  event: ScheduleEvent
) {
  if (
    event.startTime &&
    event.endTime
  ) {
    return `${toKoreanTime(
      event.startTime
    )} - ${toKoreanTime(
      event.endTime
    )}`;
  }

  if (event.startTime) {
    return toKoreanTime(
      event.startTime
    );
  }

  return (
    event.timeLabel ||
    "시간 미정"
  );
}

function CalendarStateMessage({
  text,
}: {
  text: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#ead7c8] bg-white px-5 py-20 text-center text-sm font-semibold text-slate-400">
      {text}
    </div>
  );
}

function buildScheduleEvents(
  rows: AssignedPatientWithSchedule[],
  startDate: Date,
  endDate: Date
): ScheduleEvent[] {
  const events: ScheduleEvent[] =
    [];

  const cursor =
    cloneDate(startDate);

  const lastDate =
    cloneDate(endDate);

  while (cursor <= lastDate) {
    const dateKey =
      toDateKey(cursor);

    rows.forEach((row) => {
      const tasks =
        getScheduleTasksForDate(
          row.schedule,
          cursor
        );

      tasks.forEach(
        (
          task,
          index
        ) => {
          events.push(
            mapTaskToEvent(
              row,
              task,
              dateKey,
              index
            )
          );
        }
      );
    });

    cursor.setDate(
      cursor.getDate() + 1
    );
  }

  return events.sort(
    (first, second) => {
      const firstKey = `${
        first.date
      }-${
        first.startTime ??
        "99:99"
      }`;

      const secondKey = `${
        second.date
      }-${
        second.startTime ??
        "99:99"
      }`;

      return firstKey.localeCompare(
        secondKey
      );
    }
  );
}

function mapTaskToEvent(
  row: AssignedPatientWithSchedule,
  task: ScheduleTask,
  date: string,
  index: number
): ScheduleEvent {
  const parsedTime =
    parseTaskTime(
      task.time
    );

  return {
    id: [
      row.patient
        .assignment_id,
      date,
      parsedTime.startTime ??
        "unknown-time",
      index,
    ].join("-"),

    date,

    startTime:
      parsedTime.startTime,

    endTime:
      parsedTime.endTime,

    timeLabel:
      parsedTime.label,

    assignmentId:
      row.patient.assignment_id,

    patientId:
      row.patient.patient_id,

    patientName:
      row.patient
        .patient_name,

    title:
      task.title?.trim() ||
      "케어 항목",

    detail:
      task.detail?.trim() ||
      null,

    category:
      task.category?.trim() ||
      null,

    priority:
      task.priority?.trim() ||
      null,
  };
}

function getVisibleDateRange(
  view: ScheduleView,
  date: Date
) {
  if (view === "day") {
    const target =
      cloneDate(date);

    return {
      start: target,
      end: cloneDate(
        target
      ),
    };
  }

  if (view === "week") {
    const week =
      getWeekDates(date);

    return {
      start: week[0],
      end: week[6],
    };
  }

  const monthGrid =
    getMonthGrid(date);

  return {
    start: monthGrid[0],
    end:
      monthGrid[
        monthGrid.length - 1
      ],
  };
}

function eventsForDate(
  events: ScheduleEvent[],
  date: Date
) {
  const dateKey =
    toDateKey(date);

  return events.filter(
    (event) =>
      event.date === dateKey
  );
}

function eventsForDateHour(
  events: ScheduleEvent[],
  date: Date,
  hour: number
) {
  return eventsForDate(
    events,
    date
  ).filter((event) => {
    if (!event.startTime) {
      return false;
    }

    return (
      Number(
        event.startTime.split(
          ":"
        )[0]
      ) === hour
    );
  });
}

function buildCalendarHours(
  events: ScheduleEvent[]
) {
  const eventHours =
    events.flatMap(
      (event) => {
        if (
          !event.startTime
        ) {
          return [];
        }

        const hour =
          Number(
            event.startTime.split(
              ":"
            )[0]
          );

        return Number.isInteger(
          hour
        )
          ? [hour]
          : [];
      }
    );

  const minimumHour =
    eventHours.length > 0
      ? Math.min(
          6,
          ...eventHours
        )
      : 6;

  const maximumHour =
    eventHours.length > 0
      ? Math.max(
          21,
          ...eventHours
        )
      : 21;

  return Array.from(
    {
      length:
        maximumHour -
        minimumHour +
        1,
    },
    (_, index) =>
      minimumHour + index
  );
}

type ParsedTaskTime = {
  startTime: string | null;
  endTime: string | null;
  label: string;
};

function parseTaskTime(
  value: string | undefined
): ParsedTaskTime {
  const rawValue =
    value?.trim() ?? "";

  if (!rawValue) {
    return {
      startTime: null,
      endTime: null,
      label: "시간 미정",
    };
  }

  const timeMatches = [
    ...rawValue.matchAll(
      /(\d{1,2}):(\d{2})/g
    ),
  ];

  const normalizedTimes =
    timeMatches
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

  return {
    startTime:
      normalizedTimes[0] ??
      null,

    endTime:
      normalizedTimes[1] ??
      null,

    label: rawValue,
  };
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

function getWeekDates(
  date: Date
) {
  const start =
    cloneDate(date);

  const currentDay =
    start.getDay();

  const differenceToMonday =
    currentDay === 0
      ? -6
      : 1 - currentDay;

  start.setDate(
    start.getDate() +
      differenceToMonday
  );

  return Array.from(
    { length: 7 },
    (_, index) => {
      const next =
        cloneDate(start);

      next.setDate(
        start.getDate() +
          index
      );

      return next;
    }
  );
}

function getMonthGrid(
  date: Date
) {
  const firstDay =
    new Date(
      date.getFullYear(),
      date.getMonth(),
      1,
      12
    );

  const start =
    cloneDate(firstDay);

  start.setDate(
    firstDay.getDate() -
      firstDay.getDay()
  );

  return Array.from(
    { length: 42 },
    (_, index) => {
      const next =
        cloneDate(start);

      next.setDate(
        start.getDate() +
          index
      );

      return next;
    }
  );
}

function cloneDate(
  date: Date
) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    12
  );
}

function formatMonthDay(
  date: Date
) {
  return `${
    date.getMonth() + 1
  }. ${date.getDate()}`;
}

function formatHour(
  hour: number
) {
  const label =
    hour < 12
      ? "오전"
      : "오후";

  const displayHour =
    hour % 12 || 12;

  return `${label} ${displayHour}시`;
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

function toDateKey(
  date: Date
) {
  const year =
    date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    date.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}