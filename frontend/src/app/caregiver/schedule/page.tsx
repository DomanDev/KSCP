"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";

import {
  getScheduleTasksForDate,
  loadAssignedPatientsWithSchedules,
  type AssignedPatientWithSchedule,
  type ScheduleTask,
} from "../_lib/caregiverApi";

type ScheduleView = "month" | "week" | "day";

type ScheduleEvent = {
  id: string;
  date: string;
  startTime: string;
  endTime: string | null;
  patientId: string;
  patientName: string;
  title: string;
  detail: string | null;
  reason: string | null;
  category: string | null;
  priority: string | null;
};

type DateRange = {
  start: Date;
  end: Date;
};

type SelectEventHandler = (event: ScheduleEvent) => void;

const VIEW_LABELS: Record<ScheduleView, string> = {
  month: "month",
  week: "week",
  day: "day",
};

const WEEKDAY_SHORT_BY_JS_DAY = ["일", "월", "화", "수", "목", "금", "토"];
const WEEKDAY_SHORT_MONDAY_FIRST = ["월", "화", "수", "목", "금", "토", "일"];

const DEFAULT_START_HOUR = 6;
const DEFAULT_END_HOUR = 21;
const MONTH_CELL_EVENT_LIMIT = 5;

const DAY_OFF_KEYWORDS = [
  "휴무",
  "휴일",
  "근무없음",
  "일정없음",
  "dayoff",
  "offday",
];

export default function CaregiverSchedulePage() {
  const [rows, setRows] = useState<AssignedPatientWithSchedule[]>([]);
  const [view, setView] = useState<ScheduleView>("week");
  const [selectedDate, setSelectedDate] = useState(() => cloneDate(new Date()));
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<ScheduleEvent | null>(null);
  
  useEffect(() => {
    const requestedView =
      new URLSearchParams(
        window.location.search
      ).get("view");

    if (
      requestedView === "month" ||
      requestedView === "week" ||
      requestedView === "day"
    ) {
      setView(requestedView);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadSchedules() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const result = await loadAssignedPatientsWithSchedules();

        if (isMounted) {
          setRows(result);
        }
      } catch (error) {
        console.error(error);

        if (isMounted) {
          setRows([]);
          setErrorMessage("담당 환자와 케어 스케줄을 불러오지 못했습니다.");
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

  const currentTitle = useMemo(
    () => formatCalendarTitle(view, selectedDate),
    [selectedDate, view]
  );

  const visibleRange = useMemo(
    () => getVisibleDateRange(view, selectedDate),
    [selectedDate, view]
  );

  const visibleEvents = useMemo(
    () => buildScheduleEvents(rows, visibleRange.start, visibleRange.end),
    [rows, visibleRange]
  );

  const calendarHours = useMemo(
    () => buildCalendarHours(visibleEvents),
    [visibleEvents]
  );

  const missingScheduleCount = useMemo(
    () => rows.filter((row) => row.schedule === null).length,
    [rows]
  );

  const closeSelectedEvent = useCallback(() => {
    setSelectedEvent(null);
  }, []);

  const handleSelectEvent = useCallback((event: ScheduleEvent) => {
    setSelectedEvent(event);
  }, []);

  const handleViewChange = useCallback((nextView: ScheduleView) => {
    setView(nextView);
    setSelectedEvent(null);
  }, []);

  const handleOpenDate = useCallback((date: Date) => {
    setSelectedDate(cloneDate(date));
    setView("day");
    setSelectedEvent(null);
  }, []);

  const moveDate = useCallback(
    (direction: -1 | 1) => {
      setSelectedDate((current) => {
        const next = cloneDate(current);

        if (view === "month") {
          next.setMonth(next.getMonth() + direction);
        } else if (view === "week") {
          next.setDate(next.getDate() + direction * 7);
        } else {
          next.setDate(next.getDate() + direction);
        }

        return next;
      });

      setSelectedEvent(null);
    },
    [view]
  );

  const moveToToday = useCallback(() => {
    setSelectedDate(cloneDate(new Date()));
    setSelectedEvent(null);
  }, []);

  return (
    <>
      <header className="mb-5">
        <h1 className="text-2xl font-bold text-slate-900">내 스케줄</h1>
        <p className="mt-2 text-sm text-slate-500">
          담당 환자의 최종 승인 케어 계획을 월·주·일 단위로 확인합니다.
        </p>
      </header>

      {errorMessage && (
        <section className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
          {errorMessage}
        </section>
      )}

      {!isLoading && !errorMessage && missingScheduleCount > 0 && (
        <section className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-700">
          담당 환자 {missingScheduleCount}명의 승인 스케줄이 없거나 스케줄을
          불러오지 못했습니다. 조회된 스케줄은 계속 표시됩니다.
        </section>
      )}

      <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
        <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => moveDate(-1)}
              className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-800 text-xl font-bold text-white transition hover:bg-slate-700"
              aria-label="이전 기간"
            >
              ‹
            </button>

            <button
              type="button"
              onClick={() => moveDate(1)}
              className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-800 text-xl font-bold text-white transition hover:bg-slate-700"
              aria-label="다음 기간"
            >
              ›
            </button>

            <button
              type="button"
              onClick={moveToToday}
              className="rounded-lg bg-slate-800 px-4 py-3 text-sm font-bold text-white transition hover:bg-slate-700"
            >
              today
            </button>
          </div>

          <h2 className="text-center text-2xl font-bold text-slate-900 lg:text-3xl">
            {currentTitle}
          </h2>

          <div className="flex overflow-hidden rounded-lg border border-slate-800 bg-slate-800">
            {(Object.keys(VIEW_LABELS) as ScheduleView[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => handleViewChange(item)}
                className={`px-4 py-3 text-sm font-bold transition ${
                  view === item
                    ? "bg-slate-900 text-white"
                    : "bg-slate-800 text-slate-200 hover:bg-slate-700"
                }`}
              >
                {VIEW_LABELS[item]}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <CalendarStateMessage text="담당 환자와 승인 스케줄을 불러오는 중입니다." />
        ) : errorMessage ? (
          <CalendarStateMessage text="스케줄 정보를 불러올 수 없습니다." />
        ) : rows.length === 0 ? (
          <CalendarStateMessage text="현재 배정된 환자가 없습니다." />
        ) : (
          <>
            {visibleEvents.length === 0 && (
              <div className="mb-4 rounded-2xl border border-dashed border-[#ead7c8] bg-[#fffaf6] px-4 py-4 text-center text-sm text-slate-400">
                선택한 기간에 표시할 승인 케어 일정이 없습니다.
              </div>
            )}

            {view === "week" && (
              <WeekCalendar
                date={selectedDate}
                events={visibleEvents}
                hours={calendarHours}
                onSelectEvent={handleSelectEvent}
              />
            )}

            {view === "day" && (
              <DayCalendar
                date={selectedDate}
                events={visibleEvents}
                onSelectEvent={handleSelectEvent}
              />
            )}

            {view === "month" && (
              <MonthCalendar
                date={selectedDate}
                events={visibleEvents}
                onOpenDate={handleOpenDate}
                onSelectEvent={handleSelectEvent}
              />
            )}
          </>
        )}
      </section>

      {selectedEvent && (
        <ScheduleDetailModal event={selectedEvent} onClose={closeSelectedEvent} />
      )}
    </>
  );
}

function WeekCalendar({
  date,
  events,
  hours,
  onSelectEvent,
}: {
  date: Date;
  events: ScheduleEvent[];
  hours: number[];
  onSelectEvent: SelectEventHandler;
}) {
  const week = getWeekDates(date);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[1050px] border border-slate-200">
        <div className="grid grid-cols-[80px_repeat(7,1fr)] border-b border-slate-200">
          <div className="border-r border-slate-200" />

          {week.map((day) => (
            <div
              key={toDateKey(day)}
              className="border-r border-slate-200 py-2 text-center font-bold text-slate-800 last:border-r-0"
            >
              {formatMonthDay(day)}. ({getWeekdayShort(day)})
            </div>
          ))}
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
              const hourEvents = eventsForDateHour(events, day, hour);

              return (
                <div
                  key={`${toDateKey(day)}-${hour}`}
                  className="min-h-16 space-y-1 border-r border-slate-200 bg-[linear-gradient(to_bottom,transparent_49%,#edf0f2_50%,transparent_51%)] p-1 last:border-r-0"
                >
                  {hourEvents.map((event) => (
                    <ScheduleBlock
                      key={event.id}
                      event={event}
                      compact
                      onSelect={onSelectEvent}
                    />
                  ))}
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
  onSelectEvent,
}: {
  date: Date;
  events: ScheduleEvent[];
  onSelectEvent: SelectEventHandler;
}) {
  const dayEvents = eventsForDate(events, date);
  const patientCount = new Set(dayEvents.map((event) => event.patientId)).size;
  const firstEvent = dayEvents[0];

  if (dayEvents.length === 0) {
    return null;
  }

  return (
    <section className="space-y-4">
      <div className="grid gap-3 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4 text-sm sm:grid-cols-3">
        <div>
          <p className="text-xs font-semibold text-slate-400">요일</p>
          <p className="mt-1 font-bold text-slate-800">{getWeekdayShort(date)}요일</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-400">일정</p>
          <p className="mt-1 font-bold text-[#b85c3d]">{dayEvents.length}건</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-400">첫 일정</p>
          <p className="mt-1 font-bold text-slate-800">
            {firstEvent ? formatCompactEventTime(firstEvent) : "-"} · {patientCount}명
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {dayEvents.map((event) => (
          <article
            key={event.id}
            className="rounded-2xl border border-[#ead7c8] bg-white p-3 shadow-sm"
          >
            <div className="grid gap-3 lg:grid-cols-[270px_1fr_auto] lg:items-center">
              <div className="rounded-xl bg-blue-500 px-4 py-3 text-white">
                <div className="flex items-center justify-between gap-4">
                  <span className="truncate text-sm font-bold">
                    {formatEventTime(event)}
                  </span>
                  <span className="max-w-[110px] truncate rounded-md bg-white/20 px-2 py-1 text-xs font-bold text-blue-50">
                    {event.patientName}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectEvent(event)}
                className="min-w-0 rounded-xl px-1 py-1 text-left transition hover:text-[#b85c3d] focus:outline-none focus:ring-2 focus:ring-blue-100"
                aria-label={`${event.patientName} ${event.title} 상세 보기`}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="truncate font-bold text-slate-900">{event.title}</h3>
                    {event.detail && (
                      <p className="mt-1 truncate text-sm text-slate-500">
                        {event.detail}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    {event.category && (
                      <span className="rounded-md border border-blue-100 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600">
                        {event.category}
                      </span>
                    )}
                    {event.priority && (
                      <span className="rounded-md border border-amber-100 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-600">
                        {event.priority}
                      </span>
                    )}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSelectEvent(event)}
                className="rounded-xl border border-[#ead7c8] px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
              >
                상세 보기
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function MonthCalendar({
  date,
  events,
  onOpenDate,
  onSelectEvent,
}: {
  date: Date;
  events: ScheduleEvent[];
  onOpenDate: (date: Date) => void;
  onSelectEvent: SelectEventHandler;
}) {
  const monthDays = getMonthGrid(date);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[1050px] border border-slate-200">
        <div className="grid grid-cols-7 border-b border-slate-200">
          {WEEKDAY_SHORT_MONDAY_FIRST.map((day) => (
            <div
              key={day}
              className="border-r border-slate-200 py-2 text-center font-bold text-slate-800 last:border-r-0"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {monthDays.map((day) => {
            const isCurrentMonth = day.getMonth() === date.getMonth();
            const dayEvents = eventsForDate(events, day);

            return (
              <div
                key={toDateKey(day)}
                className="min-h-36 border-b border-r border-slate-200 p-2 text-left last:border-r-0"
              >
                <button
                  type="button"
                  onClick={() => onOpenDate(day)}
                  className={`block w-full text-right font-semibold transition hover:text-[#b85c3d] ${
                    isCurrentMonth ? "text-slate-700" : "text-slate-300"
                  }`}
                  aria-label={`${formatEventDate(toDateKey(day))} 일간 일정 열기`}
                >
                  {day.getDate()}일
                </button>

                <div className="mt-2 space-y-1">
                  {dayEvents.slice(0, MONTH_CELL_EVENT_LIMIT).map((event) => (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => onSelectEvent(event)}
                      className="block w-full truncate rounded px-1 py-1 text-left text-xs font-semibold text-slate-700 transition hover:bg-blue-50 hover:text-blue-600"
                      title={`${event.patientName} ${event.title}`}
                    >
                      <span className="mr-1 inline-block h-2 w-2 rounded-full bg-blue-500" />
                      {formatCompactEventTime(event)} {event.patientName}
                    </button>
                  ))}

                  {dayEvents.length > MONTH_CELL_EVENT_LIMIT && (
                    <button
                      type="button"
                      onClick={() => onOpenDate(day)}
                      className="text-xs text-slate-400 transition hover:text-[#b85c3d]"
                    >
                      +{dayEvents.length - MONTH_CELL_EVENT_LIMIT}건
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ScheduleBlock({
  event,
  compact = false,
  onSelect,
}: {
  event: ScheduleEvent;
  compact?: boolean;
  onSelect: SelectEventHandler;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(event)}
      title={`${event.patientName} 일정 상세 보기`}
      aria-label={`${formatEventTime(event)}, ${event.patientName}, ${event.title}`}
      className={`block w-full overflow-hidden rounded-md bg-blue-500 px-2 py-2 text-left text-xs font-bold text-white shadow-sm transition hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-300 ${
        compact ? "h-14" : "h-16"
      }`}
    >
      <p className="truncate">{formatEventTime(event)}</p>
      <p className="mt-1 truncate text-blue-50">{event.patientName}</p>
    </button>
  );
}

function ScheduleDetailModal({
  event,
  onClose,
}: {
  event: ScheduleEvent;
  onClose: () => void;
}) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const previouslyFocusedElement = document.activeElement as HTMLElement | null;
    const originalBodyOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(keyboardEvent: KeyboardEvent) {
      if (keyboardEvent.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalBodyOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocusedElement?.focus();
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onMouseDown={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-detail-title"
        onMouseDown={(mouseEvent: ReactMouseEvent<HTMLElement>) =>
          mouseEvent.stopPropagation()
        }
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#ead7c8] pb-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#b85c3d]">케어 일정</p>
            <h2
              id="schedule-detail-title"
              className="mt-2 break-words text-2xl font-bold text-slate-900"
            >
              {event.title}
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="일정 상세 닫기"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-lg font-bold text-slate-500 transition hover:bg-slate-200"
          >
            ×
          </button>
        </div>

        <dl className="mt-5 space-y-3 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-5 text-sm">
          <ModalInfoRow label="환자" value={event.patientName} />
          <ModalInfoRow label="날짜" value={formatEventDate(event.date)} />
          <ModalInfoRow label="시간" value={formatEventTime(event)} />
          <ModalInfoRow label="분류" value={event.category || "-"} />
          <ModalInfoRow label="중요도" value={event.priority || "-"} />
        </dl>

        {event.detail && (
          <section className="mt-5 rounded-2xl border border-[#ead7c8] p-5">
            <h3 className="text-sm font-bold text-slate-900">일정 내용</h3>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
              {event.detail}
            </p>
          </section>
        )}

        {event.reason && (
          <section className="mt-4 rounded-2xl border border-blue-100 bg-blue-50 p-5">
            <h3 className="text-sm font-bold text-blue-900">수행 참고사항</h3>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-blue-700">
              {event.reason}
            </p>
          </section>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
          >
            닫기
          </button>

          <Link
            href={`/caregiver/patients/${event.patientId}?tab=today-care`}
            className="rounded-xl bg-[#b85c3d] px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#a64f34]"
          >
            환자 케어 계획 보기
          </Link>
        </div>
      </section>
    </div>
  );
}

function ModalInfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-slate-400">{label}</dt>
      <dd className="break-words text-right font-semibold text-slate-800">
        {value}
      </dd>
    </div>
  );
}

function CalendarStateMessage({ text }: { text: string }) {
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
  const events: ScheduleEvent[] = [];
  const cursor = cloneDate(startDate);
  const lastDate = cloneDate(endDate);

  while (cursor <= lastDate) {
    const dateKey = toDateKey(cursor);

    rows.forEach((row) => {
      const tasks = getScheduleTasksForDate(row.schedule, cursor);

      tasks.forEach((task, index) => {
        const event = mapTaskToEvent(row, task, dateKey, index);

        if (event) {
          events.push(event);
        }
      });
    });

    cursor.setDate(cursor.getDate() + 1);
  }

  return events.sort(compareScheduleEvents);
}

function mapTaskToEvent(
  row: AssignedPatientWithSchedule,
  task: ScheduleTask,
  date: string,
  index: number
): ScheduleEvent | null {
  if (isDayOffTask(task)) {
    return null;
  }

  const parsedTime = parseTaskTime(task.time);

  // 시간 행을 만들 수 없는 일정은 캘린더에서 제외합니다.
  if (!parsedTime.startTime) {
    return null;
  }

  return {
    id: [
      row.patient.assignment_id,
      date,
      parsedTime.startTime,
      index,
    ].join("-"),
    date,
    startTime: parsedTime.startTime,
    endTime: parsedTime.endTime,
    patientId: row.patient.patient_id,
    patientName: row.patient.patient_name,
    title: task.title?.trim() || "케어 항목",
    detail: task.detail?.trim() || null,
    reason: task.reason?.trim() || null,
    category: task.category?.trim() || null,
    priority: task.priority?.trim() || null,
  };
}

function compareScheduleEvents(first: ScheduleEvent, second: ScheduleEvent) {
  return (
    first.date.localeCompare(second.date) ||
    first.startTime.localeCompare(second.startTime) ||
    first.patientName.localeCompare(second.patientName, "ko") ||
    first.title.localeCompare(second.title, "ko")
  );
}

function isDayOffTask(task: ScheduleTask) {
  const normalizedText = normalizeSearchText([
    task.time,
    task.title,
    task.category,
    task.detail,
    task.reason,
  ]);

  return DAY_OFF_KEYWORDS.some((keyword) => normalizedText.includes(keyword));
}

function normalizeSearchText(values: Array<string | undefined>) {
  return values
    .filter((value): value is string => Boolean(value?.trim()))
    .join(" ")
    .toLowerCase()
    .replace(/\s+/g, "");
}

type ParsedTaskTime = {
  startTime: string | null;
  endTime: string | null;
};

function parseTaskTime(value: string | undefined): ParsedTaskTime {
  const rawValue = value?.trim() ?? "";

  if (!rawValue) {
    return {
      startTime: null,
      endTime: null,
    };
  }

  const normalizedTimes = [...rawValue.matchAll(/(\d{1,2}):(\d{2})/g)]
    .map((match) => normalizeClockTime(match[1], match[2]))
    .filter((time): time is string => time !== null);

  return {
    startTime: normalizedTimes[0] ?? null,
    endTime: normalizedTimes[1] ?? null,
  };
}

function normalizeClockTime(hourValue: string, minuteValue: string) {
  const hour = Number(hourValue);
  const minute = Number(minuteValue);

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

  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function getVisibleDateRange(view: ScheduleView, date: Date): DateRange {
  if (view === "day") {
    const target = cloneDate(date);

    return {
      start: target,
      end: cloneDate(target),
    };
  }

  if (view === "week") {
    const week = getWeekDates(date);

    return {
      start: week[0],
      end: week[6],
    };
  }

  const monthGrid = getMonthGrid(date);

  return {
    start: monthGrid[0],
    end: monthGrid[monthGrid.length - 1],
  };
}

function getWeekDates(date: Date) {
  const start = cloneDate(date);
  const currentDay = start.getDay();
  const differenceToMonday = currentDay === 0 ? -6 : 1 - currentDay;

  start.setDate(start.getDate() + differenceToMonday);

  return Array.from({ length: 7 }, (_, index) => {
    const next = cloneDate(start);
    next.setDate(start.getDate() + index);
    return next;
  });
}

function getMonthGrid(date: Date) {
  const firstDay = new Date(date.getFullYear(), date.getMonth(), 1, 12);
  const start = cloneDate(firstDay);
  const differenceToMonday = -((firstDay.getDay() + 6) % 7);

  start.setDate(firstDay.getDate() + differenceToMonday);

  return Array.from({ length: 42 }, (_, index) => {
    const next = cloneDate(start);
    next.setDate(start.getDate() + index);
    return next;
  });
}

function eventsForDate(events: ScheduleEvent[], date: Date) {
  const dateKey = toDateKey(date);
  return events.filter((event) => event.date === dateKey);
}

function eventsForDateHour(
  events: ScheduleEvent[],
  date: Date,
  hour: number
) {
  return eventsForDate(events, date).filter(
    (event) => getHourFromClockTime(event.startTime) === hour
  );
}

function buildCalendarHours(events: ScheduleEvent[]) {
  const eventHours = events.map((event) => getHourFromClockTime(event.startTime));

  const minimumHour =
    eventHours.length > 0
      ? Math.min(DEFAULT_START_HOUR, ...eventHours)
      : DEFAULT_START_HOUR;

  const maximumHour =
    eventHours.length > 0
      ? Math.max(DEFAULT_END_HOUR, ...eventHours)
      : DEFAULT_END_HOUR;

  return Array.from(
    { length: maximumHour - minimumHour + 1 },
    (_, index) => minimumHour + index
  );
}

function getHourFromClockTime(value: string) {
  return Number(value.split(":")[0]);
}

function formatCalendarTitle(view: ScheduleView, selectedDate: Date) {
  if (view === "month") {
    return `${selectedDate.getFullYear()}년 ${selectedDate.getMonth() + 1}월`;
  }

  if (view === "day") {
    return `${selectedDate.getFullYear()}년 ${selectedDate.getMonth() + 1}월 ${selectedDate.getDate()}일`;
  }

  const week = getWeekDates(selectedDate);
  const start = week[0];
  const end = week[6];

  if (start.getFullYear() === end.getFullYear()) {
    return `${start.getFullYear()}년 ${start.getMonth() + 1}월 ${start.getDate()}일 - ${end.getMonth() + 1}월 ${end.getDate()}일`;
  }

  return `${start.getFullYear()}년 ${start.getMonth() + 1}월 ${start.getDate()}일 - ${end.getFullYear()}년 ${end.getMonth() + 1}월 ${end.getDate()}일`;
}

function formatEventTime(event: ScheduleEvent) {
  const startLabel = toKoreanTime(event.startTime);

  return event.endTime
    ? `${startLabel} - ${toKoreanTime(event.endTime)}`
    : startLabel;
}

function formatCompactEventTime(event: ScheduleEvent) {
  return toKoreanTime(event.startTime);
}

function formatEventDate(value: string) {
  const date = parseDateKey(value);

  if (!date) {
    return value;
  }

  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(date);
}

function parseDateKey(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 12);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

function cloneDate(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
}

function formatMonthDay(date: Date) {
  return `${date.getMonth() + 1}. ${date.getDate()}`;
}

function getWeekdayShort(date: Date) {
  return WEEKDAY_SHORT_BY_JS_DAY[date.getDay()];
}

function formatHour(hour: number) {
  const label = hour < 12 ? "오전" : "오후";
  const displayHour = hour % 12 || 12;

  return `${label} ${displayHour}시`;
}

function toKoreanTime(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  const label = hour < 12 ? "오전" : "오후";
  const displayHour = hour % 12 || 12;

  return `${label} ${displayHour}:${String(minute).padStart(2, "0")}`;
}

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}
