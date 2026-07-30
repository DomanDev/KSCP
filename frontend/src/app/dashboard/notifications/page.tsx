import NotificationInbox
  from "@/components/notifications/NotificationInbox";


export default function AdminNotificationsPage() {
  return (
    <NotificationInbox
      title="관리자 메시지함"
      description="새 AI 케어 계획 요청과 관리가 필요한 시스템 알림을 확인합니다."
      backHref="/dashboard"
      backLabel="관리자 홈으로 이동"
    />
  );
}