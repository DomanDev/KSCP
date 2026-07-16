"use client";

import { useMemo, useState } from "react";

type CalendarView = "month" | "week" | "day";
type DisplayMode = "calendar" | "table";
type VisitStatus = "NOT_VISITED" | "CHECKED_IN" | "COMPLETED";

type AdminSchedule = {
  id: string;
  date: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  caregiverName: string;
  startTime: string;
  endTime: string;
  serviceSummary: string;
};

type VisitRuntimeState = {
  status: VisitStatus;
  checkedInAt?: string;
  checkedOutAt?: string;
};

const patients = [
  { id: "all", name: "전체", phone: "" },
  { id: "patient-kang", name: "강수진", phone: "01078511852" },
  { id: "patient-park", name: "박인호", phone: "01010073730" },
  { id: "patient-song", name: "송영수", phone: "01022447873" },
  { id: "patient-hwang", name: "황희수", phone: "01010008750" },
];

const schedules: AdminSchedule[] = [
  {
    id: "schedule-001",
    date: "2026-07-12",
    patientId: "patient-kang",
    patientName: "강수진",
    patientPhone: "01078511852",
    caregiverName: "한옥자",
    startTime: "02:08",
    endTime: "07:21",
    serviceSummary: "야간 안전 확인 · 수면 상태 관찰",
  },
  {
    id: "schedule-002",
    date: "2026-07-13",
    patientId: "patient-kang",
    patientName: "강수진",
    patientPhone: "01078511852",
    caregiverName: "한옥자",
    startTime: "02:14",
    endTime: "07:02",
    serviceSummary: "야간 돌봄 · 배변/수면 기록",
  },
  {
    id: "schedule-003",
    date: "2026-07-14",
    patientId: "patient-kang",
    patientName: "강수진",
    patientPhone: "01078511852",
    caregiverName: "한옥자",
    startTime: "02:03",
    endTime: "07:20",
    serviceSummary: "야간 안전 확인 · 생활 상태 관찰",
  },
  {
    id: "schedule-004",
    date: "2026-07-15",
    patientId: "patient-kang",
    patientName: "강수진",
    patientPhone: "01078511852",
    caregiverName: "한옥자",
    startTime: "02:12",
    endTime: "07:25",
    serviceSummary: "수면 기록 · 아침 컨디션 확인",
  },
  {
    id: "schedule-005",
    date: "2026-07-16",
    patientId: "patient-kang",
    patientName: "강수진",
    patientPhone: "01078511852",
    caregiverName: "한옥자",
    startTime: "02:12",
    endTime: "07:23",
    serviceSummary: "야간 돌봄 · 안전 확인",
  },
  {
    id: "schedule-006",
    date: "2026-07-13",
    patientId: "patient-park",
    patientName: "박인호",
    patientPhone: "01010073730",
    caregiverName: "권수진",
    startTime: "09:00",
    endTime: "12:00",
    serviceSummary: "복약 알림 · 이동 보조 · 식사 확인",
  },
  {
    id: "schedule-007",
    date: "2026-07-16",
    patientId: "patient-park",
    patientName: "박인호",
    patientPhone: "01010073730",
    caregiverName: "권수진",
    startTime: "09:00",
    endTime: "12:30",
    serviceSummary: "복약 알림 · 운동 보조 · 케어 기록",
  },
  {
    id: "schedule-008",
    date: "2026-07-13",
    patientId: "patient-song",
    patientName: "송영수",
    patientPhone: "01022447873",
    caregiverName: "권수진",
    startTime: "13:00",
    endTime: "16:00",
    serviceSummary: "인지 활동 · 정서 돌봄 · 공유 메모 확인",
  },
  {
    id: "schedule-009",
    date: "2026-07-17",
    patientId: "patient-song",
    patientName: "송영수",
    patientPhone: "01022447873",
    caregiverName: "권수진",
    startTime: "13:00",
    endTime: "16:00",
    serviceSummary: "정서 돌봄 · 인지 활동 · 보호자 요청 확인",
  },
  {
    id: "schedule-010",
    date: "2026-07-14",
    patientId: "patient-hwang",
    patientName: "황희수",
    patientPhone: "01010008750",
    caregiverName: "한옥자",
    startTime: "16:10",
    endTime: "20:10",
    serviceSummary: "생활 가사 · 수면 전 안전 확인",
  },
  {
    id: "schedule-011",
    date: "2026-07-21",
    patientId: "patient-hwang",
    patientName: "황희수",
    patientPhone: "01010008750",
    caregiverName: "한옥자",
    startTime: "16:00",
    endTime: "19:00",
    serviceSummary: "생활 가사 · 안전 관리",
  },
];

const weekDays = ["일", "월", "화", "수", "목", "금", "토"];
const timeSlots = Array.from({ length: 18 }, (_, index) => `${String(index + 6).padStart(2, "0")}:00`);
const baseWeekStart = new Date("2026-07-12T00:00:00");
const baseDay = new Date("2026-07-16T00:00:00");

const statusLabel: Record<VisitStatus, string> = {
  NOT_VISITED: "방문 안함",
  CHECKED_IN: "진행중",
  COMPLETED: "완료",
};

const statusClassName: Record<VisitStatus, string> = {
  NOT_VISITED: "border-slate-300 bg-slate-100 text-slate-700",
  CHECKED_IN: "border-[#64746a] bg-[#64746a] text-white",
  COMPLETED: "border-green-200 bg-green-50 text-green-700",
};

export default function AdminSchedulesPage() {
  const [selectedPatientId, setSelectedPatientId] = useState("all");
  const [displayMode, setDisplayMode] = useState<DisplayMode>("calendar");
  const [calendarView, setCalendarView] = useState<CalendarView>("week");
  const [runtimeState, setRuntimeState] = useState<Record<string, VisitRuntimeState>>(() =>
    schedules.reduce<Record<string, VisitRuntimeState>>((acc, schedule) => {
      acc[schedule.id] = { status: "NOT_VISITED" };
      return acc;
    }, {})
  );

  const filteredSchedules = useMemo(() => {
    if (selectedPatientId === "all") {
      return schedules;
    }

    return schedules.filter((schedule) => schedule.patientId === selectedPatientId);
  }, [selectedPatientId]);

  const selectedPatient = patients.find((patient) => patient.id === selectedPatientId);
  const completedCount = filteredSchedules.filter((schedule) => runtimeState[schedule.id]?.status === "COMPLETED").length;
  const checkedInCount = filteredSchedules.filter((schedule) => runtimeState[schedule.id]?.status === "CHECKED_IN").length;
  const notVisitedCount = filteredSchedules.length - completedCount - checkedInCount;
  const attentionSchedules = filteredSchedules.filter((schedule) => runtimeState[schedule.id]?.status !== "COMPLETED").slice(0, 4);

  function setScheduleStatus(scheduleId: string, nextStatus: VisitStatus) {
    setRuntimeState((prev) => {
      const now = formatNowTime();
      const current = prev[scheduleId] ?? { status: "NOT_VISITED" };

      if (nextStatus === "CHECKED_IN") {
        return {
          ...prev,
          [scheduleId]: {
            status: "CHECKED_IN",
            checkedInAt: current.checkedInAt ?? now,
          },
        };
      }

      if (nextStatus === "COMPLETED") {
        return {
          ...prev,
          [scheduleId]: {
            status: "COMPLETED",
            checkedInAt: current.checkedInAt ?? now,
            checkedOutAt: now,
          },
        };
      }

      return {
        ...prev,
        [scheduleId]: { status: "NOT_VISITED" },
      };
    });
  }

  return (
    <>
      <section className="mb-5 rounded-2xl border border-blue-300 bg-blue-50 px-5 py-3 text-sm font-semibold text-slate-700">
        <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1f3b2d] text-xs text-white">i</span>
        관리자 뷰 · 전체 환자/케어코디네이터 스케줄을 확인하고 방문 상태를 처리할 수 있습니다.
      </section>

      <header className="mb-5">
        <h1 className="text-2xl font-bold text-slate-900">스케줄</h1>
        <p className="mt-2 text-sm text-slate-500">
          전체 환자의 스케줄을 한눈에 보거나 환자별로 선택해서 확인할 수 있습니다.
        </p>
      </header>

      <section className="mb-3 grid gap-3 md:grid-cols-4">
        <CompactSummaryCard title="전체 스케줄" value={`${filteredSchedules.length}건`} helper={selectedPatientId === "all" ? "전체 기준" : selectedPatient?.name ?? "환자 기준"} />
        <CompactSummaryCard title="방문 안함" value={`${notVisitedCount}건`} helper="체크인 전" tone="slate" />
        <CompactSummaryCard title="진행중" value={`${checkedInCount}건`} helper="체크인 완료" tone="dark" />
        <CompactSummaryCard title="완료" value={`${completedCount}건`} helper="체크아웃 완료" tone="green" />
      </section>

      <section className="mb-5 rounded-2xl border border-[#ead7c8] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <select
              value={selectedPatientId}
              onChange={(event) => setSelectedPatientId(event.target.value)}
              className="min-w-[280px] rounded-xl border border-[#ddcdbd] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            >
              <option value="all">전체 ({schedules.length}건)</option>
              {patients
                .filter((patient) => patient.id !== "all")
                .map((patient) => {
                  const count = schedules.filter((schedule) => schedule.patientId === patient.id).length;
                  return (
                    <option key={patient.id} value={patient.id}>
                      {patient.name} · {patient.phone} ({count}건)
                    </option>
                  );
                })}
            </select>

            <div className="inline-flex rounded-xl bg-[#f3eee7] p-1">
              <button
                type="button"
                onClick={() => setDisplayMode("calendar")}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  displayMode === "calendar" ? "bg-white text-[#b85c3d] shadow-sm" : "text-slate-500"
                }`}
              >
                캘린더
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode("table")}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  displayMode === "table" ? "bg-white text-[#b85c3d] shadow-sm" : "text-slate-500"
                }`}
              >
                테이블
              </button>
            </div>
          </div>

          {displayMode === "calendar" && (
            <div className="flex items-center gap-2">
              <button type="button" className="rounded-xl bg-[#243444] px-4 py-2 text-sm font-bold text-white">‹</button>
              <button type="button" className="rounded-xl bg-[#243444] px-4 py-2 text-sm font-bold text-white">›</button>
              <button type="button" className="rounded-xl bg-[#243444] px-4 py-2 text-sm font-bold text-white">today</button>
              <div className="ml-2 inline-flex overflow-hidden rounded-xl bg-[#243444] text-sm font-bold text-white">
                {(["month", "week", "day"] as CalendarView[]).map((view) => (
                  <button
                    key={view}
                    type="button"
                    onClick={() => setCalendarView(view)}
                    className={`px-4 py-2 transition ${calendarView === view ? "bg-[#162331]" : "hover:bg-[#1d2b39]"}`}
                  >
                    {view}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 rounded-xl border border-[#f0e2d6] bg-[#fffaf6] px-4 py-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <p className="text-sm font-bold text-slate-800">확인 필요 스케줄</p>
            <div className="flex flex-wrap gap-2 text-xs">
              {attentionSchedules.length === 0 ? (
                <span className="rounded-lg border border-green-200 bg-green-50 px-3 py-1.5 font-bold text-green-700">모든 스케줄 완료</span>
              ) : (
                attentionSchedules.map((schedule) => {
                  const state = runtimeState[schedule.id] ?? { status: "NOT_VISITED" };
                  return (
                    <span key={schedule.id} className="rounded-lg border border-[#ead7c8] bg-white px-3 py-1.5 font-semibold text-slate-600">
                      {schedule.date} · {schedule.patientName} · {statusLabel[state.status]}
                    </span>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>

      {displayMode === "table" ? (
        <ScheduleTable schedules={filteredSchedules} runtimeState={runtimeState} onChangeStatus={setScheduleStatus} />
      ) : (
        <CalendarShell view={calendarView} schedules={filteredSchedules} runtimeState={runtimeState} />
      )}
    </>
  );
}

function CompactSummaryCard({
  title,
  value,
  helper,
  tone = "brown",
}: {
  title: string;
  value: string;
  helper: string;
  tone?: "brown" | "slate" | "dark" | "green";
}) {
  const toneClass = {
    brown: "text-[#b85c3d] bg-[#fffaf6]",
    slate: "text-slate-700 bg-slate-50",
    dark: "text-[#64746a] bg-[#eef2ef]",
    green: "text-green-700 bg-green-50",
  }[tone];

  return (
    <article className="rounded-2xl border border-[#ead7c8] bg-white px-4 py-3 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-slate-400">{title}</p>
          <p className="mt-1 text-sm text-slate-500">{helper}</p>
        </div>
        <span className={`rounded-xl px-3 py-2 text-lg font-black ${toneClass}`}>{value}</span>
      </div>
    </article>
  );
}

function CalendarShell({
  view,
  schedules,
  runtimeState,
}: {
  view: CalendarView;
  schedules: AdminSchedule[];
  runtimeState: Record<string, VisitRuntimeState>;
}) {
  if (view === "month") {
    return <MonthCalendar schedules={schedules} runtimeState={runtimeState} />;
  }

  if (view === "day") {
    return <DayCalendar schedules={schedules} runtimeState={runtimeState} />;
  }

  return <WeekCalendar schedules={schedules} runtimeState={runtimeState} />;
}

function WeekCalendar({
  schedules,
  runtimeState,
}: {
  schedules: AdminSchedule[];
  runtimeState: Record<string, VisitRuntimeState>;
}) {
  const weekDates = Array.from({ length: 7 }, (_, index) => addDays(baseWeekStart, index));

  return (
    <section className="overflow-hidden rounded-2xl border border-[#ead7c8] bg-white shadow-sm">
      <CalendarTitle title="2026년 7월 12일 - 18일" />
      <div className="grid grid-cols-[70px_repeat(7,minmax(130px,1fr))] border-b border-[#ead7c8] bg-[#fbfaf8] text-center text-sm font-bold text-[#1f3b2d]">
        <div className="border-r border-[#ead7c8] px-3 py-2">시간</div>
        {weekDates.map((date) => (
          <div key={toDateKey(date)} className="border-r border-[#ead7c8] px-3 py-2 last:border-r-0">
            {date.getMonth() + 1}. {date.getDate()}. ({weekDays[date.getDay()]})
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[70px_repeat(7,minmax(130px,1fr))]">
        <div>
          {timeSlots.map((slot) => (
            <div key={slot} className="h-16 border-b border-[#ead7c8] px-2 py-2 text-right text-xs text-slate-500">
              {formatHourLabel(slot)}
            </div>
          ))}
        </div>
        {weekDates.map((date) => {
          const dateKey = toDateKey(date);
          const daySchedules = schedules.filter((schedule) => schedule.date === dateKey);

          return (
            <div key={dateKey} className="relative h-[1152px] border-l border-[#ead7c8] bg-white">
              {timeSlots.map((slot) => (
                <div key={slot} className="h-16 border-b border-dotted border-[#ead7c8]" />
              ))}
              {daySchedules.map((schedule) => (
                <CalendarEvent key={schedule.id} schedule={schedule} state={runtimeState[schedule.id]} />
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function DayCalendar({
  schedules,
  runtimeState,
}: {
  schedules: AdminSchedule[];
  runtimeState: Record<string, VisitRuntimeState>;
}) {
  const dateKey = toDateKey(baseDay);
  const daySchedules = schedules.filter((schedule) => schedule.date === dateKey);

  return (
    <section className="overflow-hidden rounded-2xl border border-[#ead7c8] bg-white shadow-sm">
      <CalendarTitle title="2026년 7월 16일" subtitle="목요일" />
      <div className="grid grid-cols-[70px_1fr]">
        <div>
          {timeSlots.map((slot) => (
            <div key={slot} className="h-16 border-b border-[#ead7c8] px-2 py-2 text-right text-xs text-slate-500">
              {formatHourLabel(slot)}
            </div>
          ))}
        </div>
        <div className="relative h-[1152px] border-l border-[#ead7c8] bg-white">
          {timeSlots.map((slot) => (
            <div key={slot} className="h-16 border-b border-dotted border-[#ead7c8]" />
          ))}
          {daySchedules.map((schedule) => (
            <CalendarEvent key={schedule.id} schedule={schedule} state={runtimeState[schedule.id]} wide />
          ))}
        </div>
      </div>
    </section>
  );
}

function MonthCalendar({
  schedules,
  runtimeState,
}: {
  schedules: AdminSchedule[];
  runtimeState: Record<string, VisitRuntimeState>;
}) {
  const start = new Date("2026-06-28T00:00:00");
  const days = Array.from({ length: 35 }, (_, index) => addDays(start, index));

  return (
    <section className="overflow-hidden rounded-2xl border border-[#ead7c8] bg-white shadow-sm">
      <CalendarTitle title="2026년 7월" />
      <div className="grid grid-cols-7 border-b border-[#ead7c8] bg-[#fbfaf8] text-center text-sm font-bold text-[#1f3b2d]">
        {weekDays.map((day) => (
          <div key={day} className="border-r border-[#ead7c8] px-3 py-2 last:border-r-0">
            {day}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 text-sm">
        {days.map((day) => {
          const dateKey = toDateKey(day);
          const items = schedules.filter((schedule) => schedule.date === dateKey);
          const isCurrentMonth = day.getMonth() === 6;

          return (
            <div key={dateKey} className="min-h-36 border-b border-r border-[#ead7c8] bg-white p-2 last:border-r-0">
              <div className={`mb-2 text-right font-semibold ${isCurrentMonth ? "text-slate-700" : "text-slate-300"}`}>
                {day.getDate()}일
              </div>
              <div className="space-y-1">
                {items.slice(0, 4).map((item) => (
                  <div key={item.id} className="truncate rounded-md bg-blue-500 px-2 py-1 text-xs font-semibold text-white">
                    {item.startTime} {item.patientName}
                    {runtimeState[item.id]?.status === "COMPLETED" ? " · 완료" : ""}
                  </div>
                ))}
                {items.length > 4 && <p className="text-xs font-semibold text-slate-400">+{items.length - 4}건</p>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function CalendarTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="border-b border-[#ead7c8] px-5 py-5 text-center">
      <h2 className="text-2xl font-bold text-slate-800">{title}</h2>
      {subtitle && <p className="mt-2 text-sm font-semibold text-slate-500">{subtitle}</p>}
    </div>
  );
}

function CalendarEvent({
  schedule,
  state,
  wide = false,
}: {
  schedule: AdminSchedule;
  state?: VisitRuntimeState;
  wide?: boolean;
}) {
  const top = getEventTop(schedule.startTime);
  const height = Math.max(34, getEventHeight(schedule.startTime, schedule.endTime));

  return (
    <div
      className={`absolute left-1 right-1 overflow-hidden rounded-md bg-blue-500 px-2 py-1 text-xs font-bold text-white shadow-sm ${wide ? "right-8" : ""}`}
      style={{ top, height }}
      title={`${schedule.patientName} ${schedule.startTime}-${schedule.endTime}`}
    >
      <p className="truncate">
        {schedule.startTime} - {schedule.endTime}
      </p>
      <p className="truncate">{schedule.patientName}</p>
      {state?.status !== "NOT_VISITED" && <p className="mt-1 text-[10px] opacity-90">{statusLabel[state?.status ?? "NOT_VISITED"]}</p>}
    </div>
  );
}

function ScheduleTable({
  schedules,
  runtimeState,
  onChangeStatus,
}: {
  schedules: AdminSchedule[];
  runtimeState: Record<string, VisitRuntimeState>;
  onChangeStatus: (scheduleId: string, status: VisitStatus) => void;
}) {
  const sortedSchedules = [...schedules].sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));

  return (
    <section className="overflow-hidden rounded-2xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#ead7c8] bg-[#fbfaf8] text-slate-700">
              <th className="px-4 py-3 font-bold">날짜</th>
              <th className="px-4 py-3 font-bold">환자</th>
              <th className="px-4 py-3 font-bold">간병인</th>
              <th className="px-4 py-3 font-bold">시간</th>
              <th className="px-4 py-3 font-bold">상태</th>
              <th className="px-4 py-3 font-bold">액션 상태</th>
              <th className="px-4 py-3 font-bold">관리자 처리</th>
            </tr>
          </thead>
          <tbody>
            {sortedSchedules.map((schedule) => {
              const state = runtimeState[schedule.id] ?? { status: "NOT_VISITED" };

              return (
                <tr key={schedule.id} className="border-b border-[#ead7c8] transition hover:bg-[#fffaf6]">
                  <td className="px-4 py-3 font-semibold text-slate-700">{formatDateWithWeekday(schedule.date)}</td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900">{schedule.patientName}</p>
                    <p className="mt-1 text-xs text-slate-400">{schedule.patientPhone}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{schedule.caregiverName}</td>
                  <td className="px-4 py-3 text-slate-700">{schedule.startTime}-{schedule.endTime}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={state.status} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={state.status} />
                    <div className="mt-2 text-xs text-slate-400">
                      <p>체크인: {state.checkedInAt ?? "-"}</p>
                      <p>체크아웃: {state.checkedOutAt ?? "-"}</p>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {state.status === "NOT_VISITED" && (
                        <button
                          type="button"
                          onClick={() => onChangeStatus(schedule.id, "CHECKED_IN")}
                          className="rounded-lg border border-[#64746a] bg-white px-3 py-1.5 text-xs font-bold text-[#64746a] transition hover:bg-[#64746a] hover:text-white"
                        >
                          체크인
                        </button>
                      )}
                      {state.status === "CHECKED_IN" && (
                        <button
                          type="button"
                          onClick={() => onChangeStatus(schedule.id, "COMPLETED")}
                          className="rounded-lg border border-green-300 bg-white px-3 py-1.5 text-xs font-bold text-green-700 transition hover:bg-green-50"
                        >
                          체크아웃
                        </button>
                      )}
                      {state.status === "COMPLETED" && (
                        <button
                          type="button"
                          disabled
                          className="rounded-lg border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-bold text-green-700"
                        >
                          완료
                        </button>
                      )}
                      {state.status !== "NOT_VISITED" && (
                        <button
                          type="button"
                          onClick={() => onChangeStatus(schedule.id, "NOT_VISITED")}
                          className="rounded-lg border border-[#ddcdbd] bg-white px-3 py-1.5 text-xs font-bold text-slate-500 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                        >
                          초기화
                        </button>
                      )}
                    </div>
                    <p className="mt-2 text-xs text-slate-400">{schedule.serviceSummary}</p>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function StatusBadge({ status }: { status: VisitStatus }) {
  return <span className={`rounded-md border px-2 py-1 text-xs font-bold ${statusClassName[status]}`}>{statusLabel[status]}</span>;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatHourLabel(slot: string) {
  const hour = Number(slot.slice(0, 2));
  const period = hour < 12 ? "오전" : "오후";
  const displayHour = hour <= 12 ? hour : hour - 12;
  return `${period} ${displayHour}시`;
}

function formatDateWithWeekday(dateKey: string) {
  const date = new Date(`${dateKey}T00:00:00`);
  return `${dateKey} (${weekDays[date.getDay()]})`;
}

function formatNowTime() {
  return new Intl.DateTimeFormat("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

function minutesFromMidnight(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

function getEventTop(startTime: string) {
  const base = 6 * 60;
  const minutes = Math.max(0, minutesFromMidnight(startTime) - base);
  return (minutes / 60) * 64;
}

function getEventHeight(startTime: string, endTime: string) {
  const duration = Math.max(30, minutesFromMidnight(endTime) - minutesFromMidnight(startTime));
  return (duration / 60) * 64;
}
