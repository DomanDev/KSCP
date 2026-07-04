export type PatientStatus = "안정" | "주의" | "위험";
export type AlertLevel = "일반" | "주의" | "긴급";

export type Patient = {
  id: number;
  name: string;
  age: number;
  gender: "남성" | "여성";
  disease: string;
  room: string;
  caregiverId: number;
  status: PatientStatus;
  lastCheck: string;
  memo: string;
};

export type Caregiver = {
  id: number;
  name: string;
  phone: string;
  workTime: string;
  specialty: string;
  status: "근무중" | "대기" | "휴무";
};

export type GuardianAlert = {
  id: number;
  patientName: string;
  title: string;
  message: string;
  level: AlertLevel;
  createdAt: string;
  isRead: boolean;
};

export type Survey = {
  id: number;
  title: string;
  patientName: string;
  status: "대기" | "진행중" | "완료";
  createdAt: string;
  dueDate: string;
};

export const caregivers: Caregiver[] = [
  {
    id: 1,
    name: "김민수",
    phone: "010-1234-5678",
    workTime: "09:00 - 18:00",
    specialty: "기본 생활 보조",
    status: "근무중",
  },
  {
    id: 2,
    name: "이서연",
    phone: "010-2222-3333",
    workTime: "18:00 - 24:00",
    specialty: "야간 돌봄",
    status: "근무중",
  },
  {
    id: 3,
    name: "박지훈",
    phone: "010-4444-5555",
    workTime: "08:00 - 17:00",
    specialty: "재활 보조",
    status: "대기",
  },
];

export const patients: Patient[] = [
  {
    id: 1,
    name: "홍길동",
    age: 78,
    gender: "남성",
    disease: "고혈압",
    room: "301호",
    caregiverId: 1,
    status: "안정",
    lastCheck: "2026-06-02 09:30",
    memo: "아침 혈압 정상. 식사 완료.",
  },
  {
    id: 2,
    name: "김영희",
    age: 82,
    gender: "여성",
    disease: "당뇨",
    room: "302호",
    caregiverId: 2,
    status: "주의",
    lastCheck: "2026-06-02 10:10",
    memo: "혈당 수치 확인 필요.",
  },
  {
    id: 3,
    name: "박철수",
    age: 75,
    gender: "남성",
    disease: "관절염",
    room: "305호",
    caregiverId: 3,
    status: "안정",
    lastCheck: "2026-06-02 08:50",
    memo: "보행 보조 필요.",
  },
];

export const alerts: GuardianAlert[] = [
  {
    id: 1,
    patientName: "김영희",
    title: "혈당 수치 확인 필요",
    message: "최근 혈당 수치가 기준보다 높게 기록되었습니다.",
    level: "주의",
    createdAt: "2026-06-02 10:20",
    isRead: false,
  },
  {
    id: 2,
    patientName: "홍길동",
    title: "정기 확인 완료",
    message: "담당 케어기버가 오전 상태 확인을 완료했습니다.",
    level: "일반",
    createdAt: "2026-06-02 09:40",
    isRead: true,
  },
  {
    id: 3,
    patientName: "박철수",
    title: "보행 보조 요청",
    message: "이동 시 보행 보조가 필요합니다.",
    level: "주의",
    createdAt: "2026-06-02 08:55",
    isRead: false,
  },
];

export const surveys: Survey[] = [
  {
    id: 1,
    title: "일일 건강 상태 설문",
    patientName: "홍길동",
    status: "대기",
    createdAt: "2026-06-02",
    dueDate: "2026-06-03",
  },
  {
    id: 2,
    title: "식사 및 복약 확인 설문",
    patientName: "김영희",
    status: "진행중",
    createdAt: "2026-06-02",
    dueDate: "2026-06-03",
  },
  {
    id: 3,
    title: "주간 보호자 만족도 설문",
    patientName: "박철수",
    status: "완료",
    createdAt: "2026-06-01",
    dueDate: "2026-06-05",
  },
];