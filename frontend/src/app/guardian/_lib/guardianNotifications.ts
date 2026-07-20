export type GuardianNotificationCategory =
  | "배정"
  | "AI 계획"
  | "청구"
  | "케어 기록"
  | "시니어케어"
  | "시스템";

export type GuardianNotificationPriority = "높음" | "보통" | "낮음";

export type GuardianNotification = {
  id: string;
  category: GuardianNotificationCategory;
  priority: GuardianNotificationPriority;
  title: string;
  description: string;
  actor: string;
  targetName: string;
  createdAt: string;
  read: boolean;
  href: string;
  actionLabel: string;
  tags: string[];
};

export const GUARDIAN_NOTIFICATION_READ_KEY =
  "careadvisor:guardian:notification-read-ids:v1";

export const GUARDIAN_NOTIFICATION_UPDATED_EVENT =
  "careadvisor:guardian-notifications-updated";

export const guardianNotifications: GuardianNotification[] = [
  {
    id: "noti-assignment-accepted-kwon-park",
    category: "배정",
    priority: "높음",
    title: "권수진 간병인이 박OO 배정을 수락했습니다.",
    description:
      "박OO 환자의 간병인 배정 요청이 수락되었습니다. 보호자와 간병인 모두 환자 상세 페이지에서 케어 타임라인을 확인할 수 있습니다.",
    actor: "권수진",
    targetName: "박OO",
    createdAt: "2026-07-09T08:25:00+09:00",
    read: false,
    href: "/guardian/caregivers",
    actionLabel: "배정 현황 보기",
    tags: ["수락", "간병인 배정", "박OO"],
  },
  {
    id: "noti-ai-plan-approved-kim-v3",
    category: "AI 계획",
    priority: "높음",
    title: "김OO AI 돌봄 계획서 v3가 승인되었습니다.",
    description:
      "관리자 승인 처리가 완료되어 보호자와 담당 간병인이 VIP 돌봄 계획서와 주간 상세 스케줄을 열람할 수 있습니다.",
    actor: "관리자",
    targetName: "김OO",
    createdAt: "2026-07-09T07:40:00+09:00",
    read: false,
    href: "/guardian/ai-schedule",
    actionLabel: "AI 스케줄 보기",
    tags: ["승인", "AI 계획", "v3"],
  },
  {
    id: "noti-care-note-hwang",
    category: "케어 기록",
    priority: "보통",
    title: "황OO 케어 기록이 새로 등록되었습니다.",
    description:
      "권수진 간병인이 오전 방문 후 식사 보조, 복약 확인, 다음 방문 메모를 기록했습니다.",
    actor: "권수진",
    targetName: "황OO",
    createdAt: "2026-07-08T18:10:00+09:00",
    read: false,
    href: "/guardian/patients/hwang?tab=care-records",
    actionLabel: "케어 기록 확인",
    tags: ["기록", "방문 완료", "메모"],
  },
  {
    id: "noti-billing-draft-jin",
    category: "청구",
    priority: "보통",
    title: "진OO 청구서 초안이 생성되었습니다.",
    description:
      "6월 서비스 기간 기준 청구서 초안이 생성되었습니다. 상세 내역을 확인한 뒤 결제 처리할 수 있습니다.",
    actor: "시스템",
    targetName: "진OO",
    createdAt: "2026-07-08T11:05:00+09:00",
    read: true,
    href: "/guardian/billing",
    actionLabel: "청구서 확인",
    tags: ["청구", "초안", "6월"],
  },
  {
    id: "noti-senior-test-park",
    category: "시니어케어",
    priority: "낮음",
    title: "박OO 시니어 건강 테스트 결과가 저장되었습니다.",
    description:
      "Corsi 블록과 Trail Making 검사 결과가 환자 상세 페이지의 시니어케어 탭에 반영되었습니다.",
    actor: "시니어케어",
    targetName: "박OO",
    createdAt: "2026-07-07T16:22:00+09:00",
    read: true,
    href: "/guardian/patients/park?tab=senior-care",
    actionLabel: "결과 보기",
    tags: ["검사 완료", "인지 건강", "결과"],
  },
  {
    id: "noti-assignment-canceled-jin",
    category: "배정",
    priority: "보통",
    title: "진OO 배정 요청 1건이 취소되었습니다.",
    description:
      "요청했던 간병인 일정이 맞지 않아 배정 요청이 취소되었습니다. 다른 간병인을 선택해 다시 요청할 수 있습니다.",
    actor: "윤금자",
    targetName: "진OO",
    createdAt: "2026-07-07T09:13:00+09:00",
    read: true,
    href: "/guardian/caregivers",
    actionLabel: "다시 배정하기",
    tags: ["취소", "배정 요청", "재요청"],
  },
  {
    id: "noti-system-profile",
    category: "시스템",
    priority: "낮음",
    title: "보호자 프로필 정보가 저장되었습니다.",
    description:
      "전화번호와 주소 정보가 업데이트되었습니다. 계정 이메일은 로그인 식별자로 유지됩니다.",
    actor: "시스템",
    targetName: "홍수진",
    createdAt: "2026-07-06T14:02:00+09:00",
    read: true,
    href: "/guardian/profile",
    actionLabel: "프로필 보기",
    tags: ["프로필", "계정", "저장"],
  },
];

export function readGuardianNotificationReadIds() {
  if (typeof window === "undefined") {
    return [] as string[];
  }

  try {
    const value = window.localStorage.getItem(GUARDIAN_NOTIFICATION_READ_KEY);
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [] as string[];
  }
}

export function saveGuardianNotificationReadIds(readIds: string[]) {
  if (typeof window === "undefined") {
    return;
  }

  const uniqueReadIds = Array.from(new Set(readIds));
  window.localStorage.setItem(
    GUARDIAN_NOTIFICATION_READ_KEY,
    JSON.stringify(uniqueReadIds)
  );

  window.dispatchEvent(
    new CustomEvent(GUARDIAN_NOTIFICATION_UPDATED_EVENT, {
      detail: {
        readIds: uniqueReadIds,
      },
    })
  );
}

export function formatNotificationTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("ko-KR", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function getCategoryClassName(category: GuardianNotificationCategory) {
  switch (category) {
    case "배정":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "AI 계획":
      return "border-purple-200 bg-purple-50 text-purple-700";
    case "청구":
      return "border-orange-200 bg-orange-50 text-orange-700";
    case "케어 기록":
      return "border-blue-200 bg-blue-50 text-blue-700";
    case "시니어케어":
      return "border-pink-200 bg-pink-50 text-pink-700";
    default:
      return "border-slate-200 bg-slate-50 text-slate-700";
  }
}

export function getPriorityClassName(priority: GuardianNotificationPriority) {
  switch (priority) {
    case "높음":
      return "border-red-200 bg-red-50 text-red-700";
    case "보통":
      return "border-amber-200 bg-amber-50 text-amber-700";
    default:
      return "border-slate-200 bg-slate-50 text-slate-600";
  }
}
