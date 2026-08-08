import type {
  ReactNode,
} from "react";

export type AppIconName =
  | "home"
  | "requests"
  | "users"
  | "patients"
  | "assignments"
  | "records"
  | "schedule"
  | "aiSchedule"
  | "aiApprovals"
  | "caregivers"
  | "caregiverMatching"
  | "carePlan"
  | "checklist"
  | "profile"
  | "messages"
  | "notifications"
  | "audit"
  | "workHours"
  | "billing"
  | "chevronLeft"
  | "chevronRight"
  | "healthTest"
  | "bell"
  | "logout";

type AppIconProps = {
  name: AppIconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
  title?: string;
};

const iconMap: Record<
  AppIconName,
  ReactNode
> = {
  home: (
    <>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M9.5 20v-6h5v6" />
    </>
  ),

  requests: (
    <>
      <path d="M4 6.5h16v11H4z" />
      <path d="m4 7 8 6 8-6" />
      <path d="M17.5 18.5 20 21" />
      <path d="M20 18.5 17.5 21" />
    </>
  ),

  users: (
    <>
      <circle
        cx="9"
        cy="7.5"
        r="3.5"
      />

      <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />

      <path d="M16 10.5a3 3 0 1 0-1.4-5.65" />

      <path d="M15.5 15.5A5 5 0 0 1 20.5 20" />
    </>
  ),

  patients: (
    <>
      <circle
        cx="9"
        cy="7.5"
        r="3.5"
      />

      <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />

      <path d="M16 10.5a3 3 0 1 0-1.4-5.65" />

      <path d="M15.5 15.5A5 5 0 0 1 20.5 20" />
    </>
  ),

  assignments: (
    <>
      <rect
        x="4"
        y="4.5"
        width="16"
        height="15"
        rx="2"
      />

      <path d="M8 8h8" />
      <path d="M8 12h5" />
      <path d="m8 16 1.5 1.5L13 14" />
    </>
  ),

  caregivers: (
    <>
      <circle
        cx="12"
        cy="7.5"
        r="3.5"
      />

      <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M18.5 6.5 20 8l2-3" />
    </>
  ),

  caregiverMatching: (
    <>
      <circle
        cx="8"
        cy="8"
        r="3.2"
      />

      <path d="M3.5 20a4.7 4.7 0 0 1 9.4 0" />

      <circle
        cx="17"
        cy="8"
        r="3.2"
      />

      <path d="M13.5 20a4.7 4.7 0 0 1 7 0" />
      <path d="M11.5 12h1" />
    </>
  ),

  records: (
    <>
      <path d="M6 3.5h8l4 4V20.5H6z" />
      <path d="M14 3.5v4h4" />
      <path d="M8.5 12h7" />
      <path d="M8.5 15.5h7" />
    </>
  ),

  schedule: (
    <>
      <rect
        x="4"
        y="5"
        width="16"
        height="15"
        rx="2"
      />

      <path d="M8 3.5v3" />
      <path d="M16 3.5v3" />
      <path d="M4 9h16" />
      <path d="M8 13h2" />
      <path d="M14 13h2" />
      <path d="M8 17h2" />
    </>
  ),

  aiSchedule: (
    <>
      <rect
        x="4"
        y="5"
        width="16"
        height="15"
        rx="2"
      />

      <path d="M8 3.5v3" />
      <path d="M16 3.5v3" />
      <path d="M4 9h16" />
      <path d="M9 14.5h6" />
      <path d="M12 11.5v6" />
    </>
  ),

  aiApprovals: (
    <>
      <path d="M12 3.5 14.3 9l5.7.5-4.3 3.8 1.3 5.7-5-3-5 3 1.3-5.7L4 9.5 9.7 9 12 3.5Z" />
      <path d="m9.5 12.5 1.6 1.6 3.4-3.6" />
    </>
  ),

  carePlan: (
    <>
      <rect
        x="5"
        y="4"
        width="14"
        height="17"
        rx="2"
      />

      <path d="M9 4.5V3h6v1.5" />

      <path d="M12 17.5s-4-2.4-4-5.2a2.2 2.2 0 0 1 4-1.4 2.2 2.2 0 0 1 4 1.4c0 2.8-4 5.2-4 5.2Z" />
    </>
  ),

  checklist: (
    <>
      <path d="M9 6h11" />
      <path d="M9 12h11" />
      <path d="M9 18h11" />

      <path d="m4 6 1.3 1.3L7.5 5" />

      <path d="m4 12 1.3 1.3L7.5 11" />

      <path d="m4 18 1.3 1.3L7.5 17" />
    </>
  ),

  profile: (
    <>
      <circle
        cx="12"
        cy="8"
        r="4"
      />

      <path d="M5 20a7 7 0 0 1 14 0" />
    </>
  ),

  messages: (
    <>
      <path d="M5 5.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-5 3v-13a2 2 0 0 1 2-2Z" />

      <path d="M8.5 10h7" />
      <path d="M8.5 13.5h4.5" />
    </>
  ),

  notifications: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />

      <path d="M10 21h4" />
    </>
  ),

  audit: (
    <>
      <path d="M12 3.5 19 6v5.5c0 4.2-2.8 7.3-7 9-4.2-1.7-7-4.8-7-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),

  workHours: (
    <>
      <circle
        cx="12"
        cy="13"
        r="7"
      />

      <path d="M12 9.5V13l3 2" />
      <path d="M9 3h6" />
      <path d="M12 3v3" />
      <path d="m17.5 7.5 2-2" />
    </>
  ),

  billing: (
    <>
      <path d="M7 3.5h10a2 2 0 0 1 2 2v15l-3-1.5-3 1.5-3-1.5-3 1.5v-15a2 2 0 0 1 2-2Z" />
      <path d="M9.5 8h5" />
      <path d="M9.5 12h5" />
      <path d="M9.5 16h3" />
    </>
  ),

  chevronLeft: (
    <>
      <path d="M15 18 9 12l6-6" />
    </>
  ),

  chevronRight: (
    <>
      <path d="m9 18 6-6-6-6" />
    </>
  ),

  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />

      <path d="M10 21h4" />
    </>
  ),

  logout: (
    <>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />

      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </>
  ),

  healthTest: (
    <>
      <path d="M20.5 7.5c0 5-8.5 10.5-8.5 10.5S3.5 12.5 3.5 7.5A4.5 4.5 0 0 1 12 5a4.5 4.5 0 0 1 8.5 2.5Z" />
      <path d="M8 11h2.2l1.1-2.2 1.7 4.4 1.2-2.2H16" />
    </>
  ),
};

export function AppIcon({
  name,
  size = 17,
  className = "",
  strokeWidth = 2,
  title,
}: AppIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={
        strokeWidth
      }
      strokeLinecap="round"
      strokeLinejoin="round"
      className={
        className
      }
      aria-hidden={
        title
          ? undefined
          : true
      }
      aria-label={
        title
      }
      role={
        title
          ? "img"
          : undefined
      }
    >
      {title && (
        <title>
          {title}
        </title>
      )}

      {iconMap[name]}
    </svg>
  );
}
