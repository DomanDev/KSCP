"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { caregiverPatients } from "../_data/caregiverDashboard";

type ScheduleView = "month" | "week" | "day";

type ScheduleItem = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  patientId: string;
  task: string;
  type: "방문 돌봄" | "전화 확인" | "인수인계";
};

const viewLabels: Record<ScheduleView, string> = {
  month: "month",
  week: "week",
  day: "day",
};

const weekDays = ["일", "월", "화", "수", "목", "금", "토"];
const hours = Array.from({ length: 16 }, (_, index) => index + 6);
const baseDate = new Date("2026-04-12T00:00:00");

const scheduleItems: ScheduleItem[] = [
  { id: "s-0412-01", date: "2026-04-12", startTime: "02:00", endTime: "07:02", patientId: "park-inho", task: "오전 안전 확인", type: "방문 돌봄" },
  { id: "s-0412-02", date: "2026-04-12", startTime: "16:10", endTime: "20:01", patientId: "hwang", task: "오후 방문 돌봄", type: "방문 돌봄" },
  { id: "s-0413-01", date: "2026-04-13", startTime: "02:13", endTime: "07:17", patientId: "park-inho", task: "오전 안전 확인", type: "방문 돌봄" },
  { id: "s-0413-02", date: "2026-04-13", startTime: "16:06", endTime: "20:25", patientId: "song", task: "식사 준비 · 정서 지원", type: "방문 돌봄" },
  { id: "s-0413-03", date: "2026-04-13", startTime: "18:03", endTime: "20:20", patientId: "kim", task: "생활 환경 확인", type: "방문 돌봄" },
  { id: "s-0414-01", date: "2026-04-14", startTime: "02:00", endTime: "07:15", patientId: "park-inho", task: "오전 안전 확인", type: "방문 돌봄" },
  { id: "s-0414-02", date: "2026-04-14", startTime: "16:04", endTime: "20:11", patientId: "hwang", task: "오후 방문 돌봄", type: "방문 돌봄" },
  { id: "s-0414-03", date: "2026-04-14", startTime: "16:09", endTime: "20:28", patientId: "song", task: "식사 준비 · 정서 지원", type: "방문 돌봄" },
  { id: "s-0414-04", date: "2026-04-14", startTime: "18:09", endTime: "20:40", patientId: "kim", task: "생활 환경 확인", type: "방문 돌봄" },
  { id: "s-0415-01", date: "2026-04-15", startTime: "02:06", endTime: "07:22", patientId: "park-inho", task: "오전 안전 확인", type: "방문 돌봄" },
  { id: "s-0415-02", date: "2026-04-15", startTime: "16:01", endTime: "20:23", patientId: "song", task: "식사 준비 · 정서 지원", type: "방문 돌봄" },
  { id: "s-0415-03", date: "2026-04-15", startTime: "16:09", endTime: "20:20", patientId: "hwang", task: "오후 방문 돌봄", type: "방문 돌봄" },
  { id: "s-0415-04", date: "2026-04-15", startTime: "18:07", endTime: "20:30", patientId: "kim", task: "생활 환경 확인", type: "방문 돌봄" },
  { id: "s-0416-01", date: "2026-04-16", startTime: "02:01", endTime: "07:15", patientId: "park-inho", task: "오전 안전 확인", type: "방문 돌봄" },
  { id: "s-0416-02", date: "2026-04-16", startTime: "16:02", endTime: "20:06", patientId: "hwang", task: "오후 방문 돌봄", type: "방문 돌봄" },
  { id: "s-0416-03", date: "2026-04-16", startTime: "16:07", endTime: "20:20", patientId: "song", task: "식사 준비 · 정서 지원", type: "방문 돌봄" },
  { id: "s-0416-04", date: "2026-04-16", startTime: "18:13", endTime: "20:35", patientId: "kim", task: "생활 환경 확인", type: "방문 돌봄" },
  { id: "s-0417-01", date: "2026-04-17", startTime: "02:15", endTime: "07:27", patientId: "park-inho", task: "오전 안전 확인", type: "방문 돌봄" },
  { id: "s-0417-02", date: "2026-04-17", startTime: "16:00", endTime: "20:11", patientId: "hwang", task: "오후 방문 돌봄", type: "방문 돌봄" },
  { id: "s-0417-03", date: "2026-04-17", startTime: "16:14", endTime: "20:02", patientId: "song", task: "식사 준비 · 정서 지원", type: "방문 돌봄" },
  { id: "s-0417-04", date: "2026-04-17", startTime: "18:06", endTime: "20:22", patientId: "kim", task: "생활 환경 확인", type: "방문 돌봄" },
  { id: "s-0418-01", date: "2026-04-18", startTime: "02:11", endTime: "07:29", patientId: "park-inho", task: "오전 안전 확인", type: "방문 돌봄" },
  { id: "s-0418-02", date: "2026-04-18", startTime: "16:13", endTime: "20:26", patientId: "hwang", task: "오후 방문 돌봄", type: "방문 돌봄" },
  { id: "s-0418-03", date: "2026-04-18", startTime: "18:13", endTime: "20:26", patientId: "kim", task: "생활 환경 확인", type: "방문 돌봄" },
];

export default function CaregiverSchedulePage() {
  const [view, setView] = useState<ScheduleView>("week");
  const [selectedDate, setSelectedDate] = useState(baseDate);

  const currentTitle = useMemo(() => {
    if (view === "month") {
      return `${selectedDate.getFullYear()}년 ${selectedDate.getMonth() + 1}월`;
    }

    if (view === "day") {
      return `${selectedDate.getFullYear()}년 ${selectedDate.getMonth() + 1}월 ${selectedDate.getDate()}일`;
    }

    const week = getWeekDates(selectedDate);
    return `${week[0].getFullYear()}년 ${week[0].getMonth() + 1}월 ${week[0].getDate()}일 - ${week[6].getDate()}일`;
  }, [selectedDate, view]);

  function moveDate(direction: -1 | 1) {
    setSelectedDate((current) => {
      const next = new Date(current);
      if (view === "month") {
        next.setMonth(next.getMonth() + direction);
      } else if (view === "week") {
        next.setDate(next.getDate() + direction * 7);
      } else {
        next.setDate(next.getDate() + direction);
      }
      return next;
    });
  }

  return (
    <>
      <header className="mb-5">
        <h1 className="text-2xl font-bold text-slate-900">내 스케줄</h1>
      </header>

      <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
        <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => moveDate(-1)}
              className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-800 text-xl font-bold text-white"
              aria-label="이전 기간"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => moveDate(1)}
              className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-800 text-xl font-bold text-white"
              aria-label="다음 기간"
            >
              ›
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(baseDate)}
              className="rounded-lg bg-slate-800 px-4 py-3 text-sm font-bold text-white"
            >
              today
            </button>
          </div>

          <h2 className="text-center text-2xl font-bold text-slate-900 lg:text-3xl">{currentTitle}</h2>

          <div className="flex overflow-hidden rounded-lg border border-slate-800 bg-slate-800">
            {(Object.keys(viewLabels) as ScheduleView[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setView(item)}
                className={`px-4 py-3 text-sm font-bold transition ${
                  view === item ? "bg-slate-900 text-white" : "bg-slate-800 text-slate-200 hover:bg-slate-700"
                }`}
              >
                {viewLabels[item]}
              </button>
            ))}
          </div>
        </div>

        {view === "week" && <WeekCalendar date={selectedDate} />}
        {view === "day" && <DayCalendar date={selectedDate} />}
        {view === "month" && <MonthCalendar date={selectedDate} onSelectDate={setSelectedDate} onSelectView={setView} />}
      </section>
    </>
  );
}

function WeekCalendar({ date }: { date: Date }) {
  const week = getWeekDates(date);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[1050px] border border-slate-200">
        <div className="grid grid-cols-[80px_repeat(7,1fr)] border-b border-slate-200">
          <div className="border-r border-slate-200" />
          {week.map((day) => (
            <div key={day.toISOString()} className="border-r border-slate-200 py-2 text-center font-bold text-slate-800 last:border-r-0">
              {formatMonthDay(day)}. ({weekDays[day.getDay()]})
            </div>
          ))}
        </div>
        <div className="grid grid-cols-[80px_repeat(7,1fr)] border-b border-slate-200">
          <div className="border-r border-slate-200 py-4 text-center text-slate-500">all-day</div>
          {week.map((day) => (
            <div key={day.toISOString()} className="min-h-12 border-r border-slate-200 last:border-r-0" />
          ))}
        </div>
        {hours.map((hour) => (
          <div key={hour} className="grid min-h-16 grid-cols-[80px_repeat(7,1fr)] border-b border-slate-200 last:border-b-0">
            <div className="border-r border-slate-200 px-2 py-2 text-right text-sm text-slate-500">{formatHour(hour)}</div>
            {week.map((day) => (
              <div key={`${day.toISOString()}-${hour}`} className="relative min-h-16 border-r border-slate-200 bg-[linear-gradient(to_bottom,transparent_49%,#edf0f2_50%,transparent_51%)] last:border-r-0">
                {eventsForDateHour(day, hour).map((event) => (
                  <ScheduleBlock key={event.id} event={event} compact />
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function DayCalendar({ date }: { date: Date }) {
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[900px] border border-slate-200">
        <div className="border-b border-slate-200 py-2 text-center font-bold text-slate-800">{weekDays[date.getDay()]}요일</div>
        <div className="grid grid-cols-[80px_1fr] border-b border-slate-200">
          <div className="border-r border-slate-200 py-4 text-center text-slate-500">all-day</div>
          <div />
        </div>
        {hours.map((hour) => (
          <div key={hour} className="grid min-h-16 grid-cols-[80px_1fr] border-b border-slate-200 last:border-b-0">
            <div className="border-r border-slate-200 px-2 py-2 text-right text-sm text-slate-500">{formatHour(hour)}</div>
            <div className="relative min-h-16 bg-[linear-gradient(to_bottom,transparent_49%,#edf0f2_50%,transparent_51%)]">
              {eventsForDateHour(date, hour).map((event) => (
                <ScheduleBlock key={event.id} event={event} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MonthCalendar({
  date,
  onSelectDate,
  onSelectView,
}: {
  date: Date;
  onSelectDate: (date: Date) => void;
  onSelectView: (view: ScheduleView) => void;
}) {
  const monthDays = getMonthGrid(date);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[1050px] border border-slate-200">
        <div className="grid grid-cols-7 border-b border-slate-200">
          {weekDays.map((day) => (
            <div key={day} className="border-r border-slate-200 py-2 text-center font-bold text-slate-800 last:border-r-0">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {monthDays.map((day) => {
            const dateKey = toDateKey(day);
            const isCurrentMonth = day.getMonth() === date.getMonth();
            const dayEvents = scheduleItems.filter((item) => item.date === dateKey);

            return (
              <button
                key={day.toISOString()}
                type="button"
                onClick={() => {
                  onSelectDate(day);
                  onSelectView("day");
                }}
                className="min-h-36 border-b border-r border-slate-200 p-2 text-left transition hover:bg-[#fffaf6] last:border-r-0"
              >
                <p className={`text-right font-semibold ${isCurrentMonth ? "text-slate-700" : "text-slate-300"}`}>
                  {day.getDate()}일
                </p>
                <div className="mt-2 space-y-1">
                  {dayEvents.slice(0, 5).map((event) => (
                    <p key={event.id} className="truncate text-xs font-semibold text-slate-700">
                      <span className="mr-1 inline-block h-2 w-2 rounded-full bg-blue-500" />
                      {toKoreanTime(event.startTime)} {patientName(event.patientId)}
                    </p>
                  ))}
                  {dayEvents.length > 5 && <p className="text-xs text-slate-400">+{dayEvents.length - 5}건</p>}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ScheduleBlock({ event, compact = false }: { event: ScheduleItem; compact?: boolean }) {
  return (
    <Link
      href={`/caregiver/patients/${event.patientId}`}
      className={`absolute left-1 right-1 top-1 block rounded-sm bg-blue-500 px-2 py-1 text-left text-xs font-bold text-white shadow-sm transition hover:bg-blue-600 ${
        compact ? "min-h-12" : "min-h-14"
      }`}
    >
      <p className="truncate">{toKoreanTime(event.startTime)} - {toKoreanTime(event.endTime)}</p>
      <p className="mt-1 truncate">{patientName(event.patientId)}</p>
    </Link>
  );
}

function eventsForDateHour(date: Date, hour: number) {
  const dateKey = toDateKey(date);
  return scheduleItems.filter((item) => item.date === dateKey && Number(item.startTime.split(":")[0]) === hour);
}

function getWeekDates(date: Date) {
  const start = new Date(date);
  start.setDate(date.getDate() - date.getDay());
  return Array.from({ length: 7 }, (_, index) => {
    const next = new Date(start);
    next.setDate(start.getDate() + index);
    return next;
  });
}

function getMonthGrid(date: Date) {
  const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);
  const start = new Date(firstDay);
  start.setDate(firstDay.getDate() - firstDay.getDay());

  return Array.from({ length: 42 }, (_, index) => {
    const next = new Date(start);
    next.setDate(start.getDate() + index);
    return next;
  });
}

function formatMonthDay(date: Date) {
  return `${date.getMonth() + 1}. ${date.getDate()}`;
}

function formatHour(hour: number) {
  const label = hour < 12 ? "오전" : "오후";
  const displayHour = hour <= 12 ? hour : hour - 12;
  return `${label} ${displayHour}시`;
}

function toKoreanTime(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  const label = hour < 12 ? "오전" : "오후";
  const displayHour = hour <= 12 ? hour : hour - 12;
  return `${label} ${displayHour}:${String(minute).padStart(2, "0")}`;
}

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function patientName(patientId: string) {
  return caregiverPatients.find((patient) => patient.id === patientId)?.name ?? "환자";
}
