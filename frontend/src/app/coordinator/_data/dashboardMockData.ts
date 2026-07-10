export type DashboardStatTone =
  | "blue"
  | "purple"
  | "emerald"
  | "yellow";

export type DashboardStat = {
  id: string;
  title: string;
  value: string;
  description: string;
  tone: DashboardStatTone;
};

export type CareScheduleItem = {
  id: string;
  time: string;
  title: string;
  detail: string;
};

export type ChecklistItem = {
  id: string;
  label: string;
  checked: boolean;
};

export type AssignedPatient = {
  id: string;
  name: string;
  detail: string;
};

export type RecentCareRecord = {
  id: string;
  date: string;
  record: string;
};

export const dashboardStats: DashboardStat[] = [
  {
    id: "today-schedules",
    title: "오늘 일정",
    value: "3",
    description: "방문 돌봄 2 · 전화 확인 1",
    tone: "blue",
  },
  {
    id: "assigned-patients",
    title: "담당 환자",
    value: "5",
    description: "활성 배정 기준",
    tone: "purple",
  },
  {
    id: "checklist-completion",
    title: "체크리스트 완료율",
    value: "67%",
    description: "오늘 6개 중 4개 완료",
    tone: "emerald",
  },
  {
    id: "weekly-work-hours",
    title: "이번 주 근무시간",
    value: "18h",
    description: "예정 포함 24h",
    tone: "yellow",
  },
];

export const todayCareSchedules: CareScheduleItem[] = [
  {
    id: "schedule-kim-visit",
    time: "09:00 - 11:00",
    title: "김OO 님 방문 돌봄",
    detail: "복약 확인 · 식사 보조",
  },
  {
    id: "schedule-park-hospital",
    time: "13:00 - 15:00",
    title: "박OO 님 병원 동행",
    detail: "이동 보조 · 진료 동행",
  },
  {
    id: "schedule-lee-call",
    time: "17:00 - 17:20",
    title: "이OO 님 전화 확인",
    detail: "컨디션 확인 · 보호자 공유",
  },
];

export const todayChecklistItems: ChecklistItem[] = [
  {
    id: "medication-check",
    label: "복약 확인",
    checked: true,
  },
  {
    id: "meal-check",
    label: "식사 여부 확인",
    checked: true,
  },
  {
    id: "exercise-assistance",
    label: "운동 보조",
    checked: false,
  },
  {
    id: "guardian-message",
    label: "보호자 전달사항 작성",
    checked: false,
  },
];

export const assignedPatients: AssignedPatient[] = [
  {
    id: "patient-kim",
    name: "김OO",
    detail: "오늘 09:00 방문 예정",
  },
  {
    id: "patient-park",
    name: "박OO",
    detail: "오늘 13:00 병원 동행",
  },
  {
    id: "patient-lee",
    name: "이OO",
    detail: "오늘 17:00 전화 확인",
  },
];

export const recentCareRecords: RecentCareRecord[] = [
  {
    id: "record-yesterday",
    date: "어제",
    record: "김OO 님 복약 및 식사 보조 완료",
  },
  {
    id: "record-two-days-ago",
    date: "2일 전",
    record: "박OO 님 병원 동행 기록 작성",
  },
  {
    id: "record-three-days-ago",
    date: "3일 전",
    record: "이OO 님 상태 확인 및 보호자 전달",
  },
];