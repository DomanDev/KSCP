export type CaregiverMetric = {
  title: string;
  value: string;
  description: string;
  icon: string;
  tone: string;
};

export type WeeklyWorkHour = {
  day: string;
  date: string;
  hours: number;
  targetHours: number;
};

export type CaregiverPatient = {
  id: string;
  name: string;
  age: string;
  gender: string;
  condition: string;
  address: string;
  lastVisit: string;
  scheduleTitle: string;
  completedScheduleCount: number;
  totalScheduleCount: number;
  nextVisitTime: string;
  memo: string;
};

export type TodayActivity = {
  id: string;
  time: string;
  title: string;
  patientName: string;
  status: "예정" | "진행" | "완료";
};

export const caregiverProfile = {
  name: "권수진",
  role: "케어코디네이터",
  weeklyHourLimit: 80,
  baseHourlyRate: 20000,
};

export const caregiverMetrics: CaregiverMetric[] = [
  {
    title: "금주 근무시간",
    value: "32h",
    description: "/ 80h 주간 제한 · 오늘 6h",
    icon: "◷",
    tone: "from-blue-500 to-blue-400",
  },
  {
    title: "담당 환자",
    value: "4",
    description: "활성 배정 기준",
    icon: "♙",
    tone: "from-purple-500 to-purple-400",
  },
  {
    title: "금주 완료율",
    value: "70%",
    description: "14/20 스케줄 완료",
    icon: "✓",
    tone: "from-emerald-500 to-emerald-400",
  },
  {
    title: "금주 예상 수입",
    value: "₩640,000",
    description: "시간당 ₩20,000 기준",
    icon: "ⓢ",
    tone: "from-amber-400 to-yellow-400",
  },
];

export const weeklyWorkHours: WeeklyWorkHour[] = [
  { day: "월", date: "7/13", hours: 6, targetHours: 8 },
  { day: "화", date: "7/14", hours: 4, targetHours: 8 },
  { day: "수", date: "7/15", hours: 6, targetHours: 8 },
  { day: "목", date: "7/16", hours: 5, targetHours: 8 },
  { day: "금", date: "7/17", hours: 7, targetHours: 8 },
  { day: "토", date: "7/18", hours: 4, targetHours: 8 },
  { day: "일", date: "7/19", hours: 0, targetHours: 8 },
];

export const caregiverPatients: CaregiverPatient[] = [
  {
    id: "song",
    name: "송영수",
    age: "79세",
    gender: "남자",
    condition: "경도 치매",
    address: "서울특별시 마포구",
    lastVisit: "마지막 방문 2일 전",
    scheduleTitle: "오늘 돌봄 스케줄",
    completedScheduleCount: 3,
    totalScheduleCount: 5,
    nextVisitTime: "오늘 09:00 - 12:00",
    memo: "오전 복약 확인과 가벼운 산책 동행이 필요합니다.",
  },
  {
    id: "park",
    name: "박인호",
    age: "68세",
    gender: "남자",
    condition: "정상",
    address: "경기도 고양시",
    lastVisit: "마지막 방문 2일 전",
    scheduleTitle: "오늘 돌봄 스케줄",
    completedScheduleCount: 2,
    totalScheduleCount: 4,
    nextVisitTime: "오늘 13:00 - 16:00",
    memo: "식사 준비와 정서 지원 중심으로 기록을 남겨 주세요.",
  },
  {
    id: "jang",
    name: "장성민",
    age: "83세",
    gender: "남자",
    condition: "중증 치매",
    address: "서울특별시 동대문구",
    lastVisit: "마지막 방문 1일 전",
    scheduleTitle: "오늘 돌봄 스케줄",
    completedScheduleCount: 4,
    totalScheduleCount: 6,
    nextVisitTime: "오늘 16:30 - 18:30",
    memo: "반복 질문이 많아 안정적인 응대와 위험 행동 관찰이 필요합니다.",
  },
  {
    id: "kim",
    name: "김희수",
    age: "85세",
    gender: "여자",
    condition: "보행 보조 필요",
    address: "서울특별시 노원구",
    lastVisit: "마지막 방문 3일 전",
    scheduleTitle: "오늘 돌봄 스케줄",
    completedScheduleCount: 5,
    totalScheduleCount: 5,
    nextVisitTime: "내일 10:00 - 13:00",
    memo: "계단 이동 시 보조가 필요하며 낙상 위험을 확인해야 합니다.",
  },
];

export const todayActivities: TodayActivity[] = [
  {
    id: "activity-1",
    time: "09:00",
    title: "복약 확인 · 산책 동행",
    patientName: "송영수",
    status: "예정",
  },
  {
    id: "activity-2",
    time: "13:00",
    title: "식사 준비 · 정서 지원",
    patientName: "박인호",
    status: "예정",
  },
  {
    id: "activity-3",
    time: "16:30",
    title: "안전 확인 · 케어 기록 작성",
    patientName: "장성민",
    status: "예정",
  },
];
