import NotificationInbox
  from "@/components/notifications/NotificationInbox";


export default function CaregiverMessagesPage() {
  return (
    <NotificationInbox
      title="간병인 메시지함"
      description="새 배정 요청, 배정 취소, 관리자 변경 등 확인이 필요한 알림을 확인합니다."
      backHref="/caregiver"
      backLabel="대시보드로 이동"
    />
  );
}