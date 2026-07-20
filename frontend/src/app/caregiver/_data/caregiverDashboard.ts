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

export type PatientStatus = "수락됨" | "진행중" | "대기";
export type MemoCategory = "일반" | "요청" | "질문" | "관찰" | "중요";

export type PatientGuardian = {
  name: string;
  phone: string;
  email: string;
  relation: string;
};

export type EmergencyContact = {
  name: string;
  relation: string;
  phone: string;
};

export type MedicationInfo = {
  name: string;
  dose: string;
  timing: string[];
  note: string;
};

export type CareTimelineItem = {
  id: string;
  date: string;
  time: string;
  author: string;
  type: "시스템" | "기록" | "메모";
  title: string;
  content: string;
};

export type TodayCareVersion = {
  id: string;
  title: string;
  createdAt: string;
  items: string[];
};

export type CareRecord = {
  id: string;
  createdAt: string;
  score: string;
  summary: string;
  observation: string;
  nextMemo: string;
};

export type SharedMemo = {
  id: string;
  author: string;
  role: "보호자" | "관리자" | "간병인";
  category: MemoCategory;
  content: string;
  createdAt: string;
  pinned?: boolean;
};

export type SeniorCareTest = {
  id: string;
  name: string;
  status: "미완료" | "완료";
  score?: string;
  note: string;
};

export type CaregiverPatient = {
  id: string;
  name: string;
  age: string;
  ageValue: number;
  gender: string;
  condition: string;
  cognitiveStatus: string;
  mobility: string;
  address: string;
  buildingInfo: string;
  status: PatientStatus;
  tags: string[];
  lastVisit: string;
  scheduleTitle: string;
  completedScheduleCount: number;
  totalScheduleCount: number;
  nextVisitTime: string;
  memo: string;
  adl: {
    meal: string;
    bathing: string;
    dressing: string;
    toilet: string;
    movement: string;
    hygiene: string;
  };
  guardian: PatientGuardian;
  emergencyContacts: EmergencyContact[];
  medications: MedicationInfo[];
  specialNotes: string[];
  careTimeline: CareTimelineItem[];
  todayCareVersions: TodayCareVersion[];
  careRecords: CareRecord[];
  sharedMemos: SharedMemo[];
  seniorCareTests: SeniorCareTest[];
  aiGuide: string[];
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
    value: "6",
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
    id: "park-hyeonjin",
    name: "박현진",
    age: "68세",
    ageValue: 68,
    gender: "남자",
    condition: "정상",
    cognitiveStatus: "정상",
    mobility: "wheelchair",
    address: "경기도 일산 요진 캐슬 101-1001",
    buildingInfo: "루케릭 · 목의 1층",
    status: "수락됨",
    tags: ["루케릭"],
    lastVisit: "마지막 방문 2일 전",
    scheduleTitle: "오늘 돌봄 스케줄",
    completedScheduleCount: 0,
    totalScheduleCount: 0,
    nextVisitTime: "오늘 09:00 - 12:00",
    memo: "휠체어 이동 시 문턱과 엘리베이터 탑승 동선을 먼저 확인해 주세요.",
    adl: {
      meal: "전적 도움",
      bathing: "전적 도움",
      dressing: "전적 도움",
      toilet: "전적 도움",
      movement: "독립",
      hygiene: "전적 도움",
    },
    guardian: {
      name: "홍수진",
      phone: "010-1000-8750",
      email: "guardian1@demo.com",
      relation: "SPOUSE",
    },
    emergencyContacts: [
      { name: "신미라", relation: "primary", phone: "010-3333-3333" },
      { name: "신미라", relation: "emergency", phone: "010-3333-3333" },
    ],
    medications: [
      {
        name: "루케릭약",
        dose: "10",
        timing: ["아침", "저녁"],
        note: "복약 알림과 복약 여부 확인만 가능합니다. 약 조제/투여 결정은 하지 않습니다.",
      },
    ],
    specialNotes: ["특이사항 없음"],
    careTimeline: [
      {
        id: "timeline-park-1",
        date: "2026.05.21",
        time: "07:29",
        author: "홍수진",
        type: "메모",
        title: "홍수진 보호자 메모",
        content: "대소변을 안하네요",
      },
      {
        id: "timeline-park-2",
        date: "2026.05.21",
        time: "07:28",
        author: "홍수진",
        type: "메모",
        title: "홍수진 보호자 메모",
        content: "식사를 잘 안하신다",
      },
    ],
    todayCareVersions: [],
    careRecords: [
      {
        id: "record-park-1",
        createdAt: "2026-04-29 07:45",
        score: "6/9",
        summary: "특이사항 없음. 비의료 범위 내에서 돌봄 제공.",
        observation: "식사량과 수분 섭취량을 보호자에게 공유했습니다.",
        nextMemo: "다음 방문 시 수분 섭취 독려 필요.",
      },
    ],
    sharedMemos: [
      {
        id: "memo-park-1",
        author: "권수진",
        role: "간병인",
        category: "관찰",
        content: "식사를 잘 안하십니다.",
        createdAt: "2026.05.01 02:50",
      },
    ],
    seniorCareTests: [
      { id: "go-no-go", name: "Go / No-Go", status: "미완료", note: "아직 수행하지 않음" },
      { id: "corsi", name: "Corsi 블록", status: "미완료", note: "아직 수행하지 않음" },
      { id: "trail", name: "Trail Making", status: "미완료", note: "아직 수행하지 않음" },
      { id: "shape", name: "도형 따라 그리기", status: "미완료", note: "아직 수행하지 않음" },
      { id: "clock", name: "시계 그리기", status: "미완료", note: "아직 수행하지 않음" },
      { id: "maze", name: "미로 찾기", status: "미완료", note: "아직 수행하지 않음" },
    ],
    aiGuide: [
      "보호자 메모와 최근 케어 기록을 먼저 확인합니다.",
      "복약 관련 내용은 알림과 체크까지만 수행하고 의료 판단은 하지 않습니다.",
      "이동 전 휠체어 잠금, 바닥 미끄럼, 문턱을 확인합니다.",
    ],
  },
  {
    id: "song",
    name: "송영수",
    age: "81세",
    ageValue: 81,
    gender: "남자",
    condition: "중증 치매",
    cognitiveStatus: "중증 치매",
    mobility: "보행기",
    address: "서울특별시 강남구 헬스테이트 17동 599호",
    buildingInfo: "목의 4층",
    status: "진행중",
    tags: ["인지지원", "안전확인"],
    lastVisit: "마지막 방문 2일 전",
    scheduleTitle: "오늘 돌봄 스케줄",
    completedScheduleCount: 0,
    totalScheduleCount: 0,
    nextVisitTime: "오늘 13:00 - 16:00",
    memo: "반복 질문이 있을 수 있어 짧고 안정적인 문장으로 설명해 주세요.",
    adl: {
      meal: "부분 도움",
      bathing: "부분 도움",
      dressing: "부분 도움",
      toilet: "부분 도움",
      movement: "전적 도움",
      hygiene: "부분 도움",
    },
    guardian: {
      name: "강영우",
      phone: "010-1010-7389",
      email: "guardian2@demo.com",
      relation: "자녀",
    },
    emergencyContacts: [{ name: "송선희", relation: "primary", phone: "010-2244-7873" }],
    medications: [],
    specialNotes: ["야간 배회 이력이 있어 문단속 확인 필요", "낯선 사람 방문 시 불안 반응 있음"],
    careTimeline: [
      {
        id: "timeline-song-1",
        date: "2026.04.29",
        time: "07:45",
        author: "권수진",
        type: "기록",
        title: "최근 케어 기록",
        content: "특이사항 없음. 비의료 범위 내에서 돌봄 제공.",
      },
      {
        id: "timeline-song-2",
        date: "2026.04.29",
        time: "07:45",
        author: "권수진",
        type: "기록",
        title: "최근 케어 기록",
        content: "특이사항 없음. 비의료 범위 내에서 돌봄 제공.",
      },
      {
        id: "timeline-song-3",
        date: "2026.04.29",
        time: "07:45",
        author: "권수진",
        type: "기록",
        title: "최근 케어 기록",
        content: "특이사항 없음. 비의료 범위 내에서 돌봄 제공.",
      },
    ],
    todayCareVersions: [],
    careRecords: [
      {
        id: "record-song-1",
        createdAt: "2026-04-29 07:45",
        score: "5/9",
        summary: "특이사항 없음. 비의료 범위 내에서 돌봄 제공.",
        observation: "관찰 사항: 특이사항 없음. 비의료 범위 내에서 돌봄 제공.",
        nextMemo: "다음 방문 시 수분 섭취 독려 필요.",
      },
      {
        id: "record-song-2",
        createdAt: "2026-04-29 07:45",
        score: "6/9",
        summary: "특이사항 없음. 비의료 범위 내에서 돌봄 제공.",
        observation: "식사 후 산책을 짧게 진행했습니다.",
        nextMemo: "다음 방문 시 낙상 위험 구역 확인 필요.",
      },
      {
        id: "record-song-3",
        createdAt: "2026-04-29 07:45",
        score: "7/9",
        summary: "특이사항 없음. 비의료 범위 내에서 돌봄 제공.",
        observation: "보행기 사용 시 방향 전환을 어려워했습니다.",
        nextMemo: "현관 앞 미끄럼 방지 매트 확인 필요.",
      },
    ],
    sharedMemos: [
      {
        id: "memo-song-1",
        author: "강영우",
        role: "보호자",
        category: "요청",
        content: "오후 방문 시 산책은 짧게 부탁드립니다.",
        createdAt: "2026.05.01 09:10",
        pinned: true,
      },
    ],
    seniorCareTests: [
      { id: "go-no-go", name: "Go / No-Go", status: "미완료", note: "아직 수행하지 않음" },
      { id: "corsi", name: "Corsi 블록", status: "미완료", note: "아직 수행하지 않음" },
      { id: "trail", name: "Trail Making", status: "미완료", note: "아직 수행하지 않음" },
      { id: "shape", name: "도형 따라 그리기", status: "미완료", note: "아직 수행하지 않음" },
      { id: "clock", name: "시계 그리기", status: "미완료", note: "아직 수행하지 않음" },
      { id: "maze", name: "미로 찾기", status: "미완료", note: "아직 수행하지 않음" },
    ],
    aiGuide: [
      "새로 배정된 케어기버를 위한 요약입니다.",
      "최근 3건의 케어 기록상 큰 특이사항은 없으나, 반복 질문과 배회 가능성을 확인해야 합니다.",
      "공유 메모는 보호자와 관리자에게 보이므로 진행 상황은 간단하고 객관적으로 남겨 주세요.",
    ],
  },
  {
    id: "park-inho",
    name: "박인호",
    age: "83세",
    ageValue: 83,
    gender: "남자",
    condition: "경도 인지장애",
    cognitiveStatus: "경도 인지장애",
    mobility: "독립 보행",
    address: "서울특별시 서초구 래미안 10동 703호",
    buildingInfo: "목의 4층",
    status: "진행중",
    tags: ["정서지원", "복약체크"],
    lastVisit: "마지막 방문 1일 전",
    scheduleTitle: "오늘 돌봄 스케줄",
    completedScheduleCount: 1,
    totalScheduleCount: 3,
    nextVisitTime: "오늘 16:30 - 18:30",
    memo: "인지 활동 전 짧은 대화로 긴장을 낮추면 참여도가 높습니다.",
    adl: {
      meal: "전적 도움 1 · 부분 도움 2",
      bathing: "부분 도움 2",
      dressing: "부분 도움",
      toilet: "독립",
      movement: "독립",
      hygiene: "부분 도움",
    },
    guardian: {
      name: "홍수호",
      phone: "010-1007-3730",
      email: "guardian3@demo.com",
      relation: "자녀",
    },
    emergencyContacts: [{ name: "홍수호", relation: "primary", phone: "010-1007-3730" }],
    medications: [],
    specialNotes: ["혼자 외출하려는 경우가 있어 방문 종료 전 문단속 필요"],
    careTimeline: [],
    todayCareVersions: [
      {
        id: "today-inho-1",
        title: "오후 돌봄 계획",
        createdAt: "2026.07.12 11:00",
        items: ["식사 준비 확인", "복약 알림", "인지 활동 10분", "보호자 공유 메모 확인"],
      },
    ],
    careRecords: [],
    sharedMemos: [],
    seniorCareTests: [
      { id: "go-no-go", name: "Go / No-Go", status: "완료", score: "4/6", note: "주의 전환 시 반응 지연" },
      { id: "corsi", name: "Corsi 블록", status: "미완료", note: "아직 수행하지 않음" },
      { id: "trail", name: "Trail Making", status: "미완료", note: "아직 수행하지 않음" },
      { id: "shape", name: "도형 따라 그리기", status: "미완료", note: "아직 수행하지 않음" },
      { id: "clock", name: "시계 그리기", status: "미완료", note: "아직 수행하지 않음" },
      { id: "maze", name: "미로 찾기", status: "미완료", note: "아직 수행하지 않음" },
    ],
    aiGuide: ["인지 활동은 짧은 단위로 진행합니다.", "복약은 알림과 체크만 수행합니다."],
  },
  {
    id: "jang",
    name: "장성민",
    age: "81세",
    ageValue: 81,
    gender: "남자",
    condition: "경도 치매",
    cognitiveStatus: "경도 치매",
    mobility: "독립 보행",
    address: "서울특별시 성북구 헬스테이트 4동 1337호",
    buildingInfo: "목의 4층",
    status: "진행중",
    tags: ["안전확인", "인지지원"],
    lastVisit: "마지막 방문 1일 전",
    scheduleTitle: "오늘 돌봄 스케줄",
    completedScheduleCount: 2,
    totalScheduleCount: 4,
    nextVisitTime: "내일 10:00 - 13:00",
    memo: "가벼운 산책 후 피로 여부를 기록해 주세요.",
    adl: {
      meal: "전적 도움 1 · 부분 도움 3",
      bathing: "부분 도움 3",
      dressing: "부분 도움",
      toilet: "독립",
      movement: "독립",
      hygiene: "부분 도움",
    },
    guardian: {
      name: "송선자",
      phone: "010-1005-2816",
      email: "guardian4@demo.com",
      relation: "자녀",
    },
    emergencyContacts: [{ name: "송선자", relation: "primary", phone: "010-1005-2816" }],
    medications: [],
    specialNotes: ["오후에 피로감 호소가 잦음"],
    careTimeline: [],
    todayCareVersions: [],
    careRecords: [],
    sharedMemos: [],
    seniorCareTests: [
      { id: "go-no-go", name: "Go / No-Go", status: "미완료", note: "아직 수행하지 않음" },
      { id: "corsi", name: "Corsi 블록", status: "미완료", note: "아직 수행하지 않음" },
      { id: "trail", name: "Trail Making", status: "미완료", note: "아직 수행하지 않음" },
      { id: "shape", name: "도형 따라 그리기", status: "미완료", note: "아직 수행하지 않음" },
      { id: "clock", name: "시계 그리기", status: "미완료", note: "아직 수행하지 않음" },
      { id: "maze", name: "미로 찾기", status: "미완료", note: "아직 수행하지 않음" },
    ],
    aiGuide: ["산책은 짧게 진행하고 피로 여부를 메모합니다."],
  },
  {
    id: "kim",
    name: "김희수",
    age: "80세",
    ageValue: 80,
    gender: "남자",
    condition: "정상",
    cognitiveStatus: "정상",
    mobility: "독립 보행",
    address: "서울특별시 양천구 래미안 85동 1826호",
    buildingInfo: "목의 3층",
    status: "진행중",
    tags: ["일상지원"],
    lastVisit: "마지막 방문 3일 전",
    scheduleTitle: "오늘 돌봄 스케줄",
    completedScheduleCount: 5,
    totalScheduleCount: 5,
    nextVisitTime: "내일 09:30 - 12:30",
    memo: "청소 보조와 말벗 중심으로 진행합니다.",
    adl: {
      meal: "전적 도움 3 · 부분 도움 1",
      bathing: "부분 도움 1",
      dressing: "독립",
      toilet: "독립",
      movement: "독립",
      hygiene: "독립",
    },
    guardian: {
      name: "정준화",
      phone: "010-1002-7389",
      email: "guardian5@demo.com",
      relation: "자녀",
    },
    emergencyContacts: [{ name: "정준화", relation: "primary", phone: "010-1002-7389" }],
    medications: [],
    specialNotes: ["특이사항 없음"],
    careTimeline: [],
    todayCareVersions: [],
    careRecords: [],
    sharedMemos: [],
    seniorCareTests: [
      { id: "go-no-go", name: "Go / No-Go", status: "미완료", note: "아직 수행하지 않음" },
      { id: "corsi", name: "Corsi 블록", status: "미완료", note: "아직 수행하지 않음" },
      { id: "trail", name: "Trail Making", status: "미완료", note: "아직 수행하지 않음" },
      { id: "shape", name: "도형 따라 그리기", status: "미완료", note: "아직 수행하지 않음" },
      { id: "clock", name: "시계 그리기", status: "미완료", note: "아직 수행하지 않음" },
      { id: "maze", name: "미로 찾기", status: "미완료", note: "아직 수행하지 않음" },
    ],
    aiGuide: ["일상지원 중심입니다. 특별한 변화가 있으면 공유 메모에 남깁니다."],
  },
  {
    id: "hwang",
    name: "황희수",
    age: "83세",
    ageValue: 83,
    gender: "남자",
    condition: "중증 치매",
    cognitiveStatus: "중증 치매",
    mobility: "보행 보조 필요",
    address: "서울특별시 동대문구 자이 3동 714호",
    buildingInfo: "목의 3층",
    status: "진행중",
    tags: ["치매돌봄"],
    lastVisit: "마지막 방문 2일 전",
    scheduleTitle: "오늘 돌봄 스케줄",
    completedScheduleCount: 3,
    totalScheduleCount: 4,
    nextVisitTime: "내일 14:00 - 17:00",
    memo: "반복 질문에 차분히 대응하고 낙상 위험을 확인합니다.",
    adl: {
      meal: "전적 도움 2 · 부분 도움 1",
      bathing: "부분 도움 1",
      dressing: "부분 도움",
      toilet: "부분 도움",
      movement: "전적 도움",
      hygiene: "부분 도움",
    },
    guardian: {
      name: "홍수진",
      phone: "010-1000-8750",
      email: "guardian1@demo.com",
      relation: "자녀",
    },
    emergencyContacts: [{ name: "홍수진", relation: "primary", phone: "010-1000-8750" }],
    medications: [],
    specialNotes: ["낙상 위험 주의", "낯선 공간에서 불안 반응 가능"],
    careTimeline: [],
    todayCareVersions: [],
    careRecords: [],
    sharedMemos: [],
    seniorCareTests: [
      { id: "go-no-go", name: "Go / No-Go", status: "미완료", note: "아직 수행하지 않음" },
      { id: "corsi", name: "Corsi 블록", status: "미완료", note: "아직 수행하지 않음" },
      { id: "trail", name: "Trail Making", status: "미완료", note: "아직 수행하지 않음" },
      { id: "shape", name: "도형 따라 그리기", status: "미완료", note: "아직 수행하지 않음" },
      { id: "clock", name: "시계 그리기", status: "미완료", note: "아직 수행하지 않음" },
      { id: "maze", name: "미로 찾기", status: "미완료", note: "아직 수행하지 않음" },
    ],
    aiGuide: ["낙상 위험이 높은 환자입니다.", "이동 전 주변 장애물을 정리하고 보호자 메모를 확인합니다."],
  },
];

export const todayActivities: TodayActivity[] = [
  {
    id: "activity-1",
    time: "09:00",
    title: "복약 확인 · 이동 보조",
    patientName: "박현진",
    status: "예정",
  },
  {
    id: "activity-2",
    time: "13:00",
    title: "식사 준비 · 정서 지원",
    patientName: "송영수",
    status: "예정",
  },
  {
    id: "activity-3",
    time: "16:30",
    title: "안전 확인 · 케어 기록 작성",
    patientName: "박인호",
    status: "예정",
  },
];