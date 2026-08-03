import {
  apiClient,
} from "@/lib/apiClient";


export type InAppNotificationCategory =
  | "ASSIGNMENT"
  | "AI_PLAN"
  | "CARE_RECORD"
  | "SYSTEM";


export type InAppNotificationPriority =
  | "HIGH"
  | "NORMAL"
  | "LOW";


export type InAppNotification = {
  id: string;
  recipient_user_id: string;
  actor_user_id: string | null;
  notification_type: string;
  category:
    InAppNotificationCategory;
  priority:
    InAppNotificationPriority;
  title: string;
  description: string;
  action_url: string;
  payload:
    Record<string, unknown>;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  updated_at: string;
};


export type InAppNotificationList = {
  items: InAppNotification[];
  total: number;
  unread_count: number;
};


export const
  IN_APP_NOTIFICATION_UPDATED_EVENT =
    "careadvisor:"
    + "in-app-notification-updated";


type NotificationListOptions = {
  limit?: number;
  category?:
    InAppNotificationCategory;
  unreadOnly?: boolean;
};


export function getInAppNotifications(
  options:
    NotificationListOptions = {}
) {
  const query =
    new URLSearchParams();

  query.set(
    "limit",
    String(
      options.limit ?? 50
    )
  );

  if (options.category) {
    query.set(
      "category",
      options.category
    );
  }

  if (options.unreadOnly) {
    query.set(
      "unread_only",
      "true"
    );
  }

  return apiClient<
    InAppNotificationList
  >(
    "/api/in-app-notifications"
    + `?${query.toString()}`
  );
}


export async function
markInAppNotificationRead(
  notificationId: string
) {
  const result =
    await apiClient<
      InAppNotification
    >(
      "/api/in-app-notifications/"
      + `${notificationId}/read`,
      {
        method: "PATCH",
      }
    );

  dispatchNotificationUpdated();

  return result;
}


export async function
markAllInAppNotificationsRead() {
  const result =
    await apiClient<{
      updated_count: number;
    }>(
      "/api/in-app-notifications/"
      + "read-all",
      {
        method: "PATCH",
      }
    );

  dispatchNotificationUpdated();

  return result;
}


export function
dispatchNotificationUpdated() {
  if (
    typeof window === "undefined"
  ) {
    return;
  }

  window.dispatchEvent(
    new CustomEvent(
      IN_APP_NOTIFICATION_UPDATED_EVENT
    )
  );
}


export function
formatInAppNotificationTime(
  value: string
) {
  const date = new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return value;
  }

  return new Intl.DateTimeFormat(
    "ko-KR",
    {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }
  ).format(date);
}


export function
getNotificationCategoryLabel(
  category:
    InAppNotificationCategory
) {
  const labels:
    Record<
      InAppNotificationCategory,
      string
    > = {
      ASSIGNMENT: "배정",
      AI_PLAN: "AI 계획",
      CARE_RECORD: "케어 기록",
      SYSTEM: "시스템",
    };

  return labels[category];
}


export function
getNotificationCategoryClass(
  category:
    InAppNotificationCategory
) {
  const classes:
    Record<
      InAppNotificationCategory,
      string
    > = {
      ASSIGNMENT:
        "border-emerald-200 "
        + "bg-emerald-50 "
        + "text-emerald-700",

      AI_PLAN:
        "border-purple-200 "
        + "bg-purple-50 "
        + "text-purple-700",

      CARE_RECORD:
        "border-blue-200 "
        + "bg-blue-50 "
        + "text-blue-700",

      SYSTEM:
        "border-slate-200 "
        + "bg-slate-50 "
        + "text-slate-700",
    };

  return classes[category];
}


export function
getNotificationPriorityLabel(
  priority:
    InAppNotificationPriority
) {
  const labels:
    Record<
      InAppNotificationPriority,
      string
    > = {
      HIGH: "중요",
      NORMAL: "보통",
      LOW: "낮음",
    };

  return labels[priority];
}