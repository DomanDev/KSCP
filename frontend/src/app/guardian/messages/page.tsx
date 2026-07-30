import NotificationInbox
  from "@/components/notifications/NotificationInbox";


export default function GuardianMessagesPage() {
  return (
    <NotificationInbox
      title="보호자 메시지함"
      description="간병인 배정 상태, AI 케어 계획 승인, 돌봄 기록 등록 알림을 확인합니다."
      backHref="/guardian"
      backLabel="대시보드로 이동"
    />
  );
}