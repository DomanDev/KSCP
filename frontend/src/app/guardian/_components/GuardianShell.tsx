"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { getMe, logout, type UserRole } from "@/lib/auth";

import {
  GUARDIAN_NOTIFICATION_UPDATED_EVENT,
  formatNotificationTime,
  getCategoryClassName,
  guardianNotifications,
  readGuardianNotificationReadIds,
  saveGuardianNotificationReadIds,
} from "../_lib/guardianNotifications";

type GuardianSidebarIconName =
  | "home"
  | "patients"
  | "aiSchedule"
  | "caregivers"
  | "billing"
  | "healthTest"
  | "messages";

const guardianMenuItems: {
  label: string;
  href: string;
  icon: GuardianSidebarIconName;
}[] = [
  { label: "홈", href: "/guardian", icon: "home" },
  { label: "환자 관리", href: "/guardian/patients", icon: "patients" },
  { label: "AI 케어 스케줄", href: "/guardian/ai-schedule", icon: "aiSchedule" },
  { label: "간병인 배정", href: "/guardian/caregivers", icon: "caregivers" },
  { label: "청구", href: "/guardian/billing", icon: "billing" },
  { label: "시니어 건강 테스트", href: "/guardian/health-test", icon: "healthTest" },
  { label: "메시지함", href: "/guardian/messages", icon: "messages" },
];

type UserMeResponse = Awaited<ReturnType<typeof getMe>>;

const roleLabelMap: Record<UserRole, string> = {
  ADMIN: "관리자",
  GUARDIAN: "보호자",
  CAREGIVER: "간병인",
};

const roleDescriptionMap: Record<UserRole, string> = {
  ADMIN: "서비스 관리 계정",
  GUARDIAN: "가족 돌봄 관리 계정",
  CAREGIVER: "간병 업무 관리 계정",
};

function IconSvg({ children }: { children: ReactNode }) {
  return (
    <svg
      className="h-[17px] w-[17px] text-current"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function SidebarIcon({ name }: { name: GuardianSidebarIconName }) {
  const iconMap: Record<GuardianSidebarIconName, ReactNode> = {
    home: (
      <IconSvg>
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5.5 9.5V20h13V9.5" />
        <path d="M9.5 20v-6h5v6" />
      </IconSvg>
    ),
    patients: (
      <IconSvg>
        <circle cx="9" cy="7.5" r="3.5" />
        <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
        <path d="M16 10.5a3 3 0 1 0-1.4-5.65" />
        <path d="M15.5 15.5A5 5 0 0 1 20.5 20" />
      </IconSvg>
    ),
    aiSchedule: (
      <IconSvg>
        <rect x="4" y="5" width="16" height="15" rx="2" />
        <path d="M8 3.5v3" />
        <path d="M16 3.5v3" />
        <path d="M4 9h16" />
        <path d="M9 14.5h6" />
        <path d="M12 11.5v6" />
      </IconSvg>
    ),
    caregivers: (
      <IconSvg>
        <circle cx="12" cy="7.5" r="3.5" />
        <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
        <path d="M18.5 6.5 20 8l2-3" />
      </IconSvg>
    ),
    billing: (
      <IconSvg>
        <path d="M7 3.5h10a2 2 0 0 1 2 2v15l-3-1.5-3 1.5-3-1.5-3 1.5v-15a2 2 0 0 1 2-2Z" />
        <path d="M9.5 8h5" />
        <path d="M9.5 12h5" />
        <path d="M9.5 16h3" />
      </IconSvg>
    ),
    healthTest: (
      <IconSvg>
        <path d="M20.5 7.5c0 5-8.5 10.5-8.5 10.5S3.5 12.5 3.5 7.5A4.5 4.5 0 0 1 12 5a4.5 4.5 0 0 1 8.5 2.5Z" />
        <path d="M8 11h2.2l1.1-2.2 1.7 4.4 1.2-2.2H16" />
      </IconSvg>
    ),
    messages: (
      <IconSvg>
        <path d="M5 5.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-5 3v-13a2 2 0 0 1 2-2Z" />
        <path d="M8.5 10h7" />
        <path d="M8.5 13.5h4.5" />
      </IconSvg>
    ),
  };

  return (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center text-current transition">
      {iconMap[name]}
    </span>
  );
}

function BellIcon() {
  return (
    <IconSvg>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
      <path d="M10 21h4" />
    </IconSvg>
  );
}

function LogoutIcon() {
  return (
    <IconSvg>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </IconSvg>
  );
}

export default function GuardianShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [currentUser, setCurrentUser] = useState<UserMeResponse | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function fetchCurrentUser() {
      try {
        const me = await getMe();

        if (isMounted) {
          setCurrentUser(me);
        }
      } catch (error) {
        console.error(error);

        if (isMounted) {
          setCurrentUser(null);
        }
      }
    }

    void fetchCurrentUser();

    window.addEventListener("user-profile-updated", fetchCurrentUser);

    return () => {
      isMounted = false;
      window.removeEventListener("user-profile-updated", fetchCurrentUser);
    };
  }, []);

  useEffect(() => {
    function syncReadIds() {
      setReadIds(readGuardianNotificationReadIds());
    }

    syncReadIds();

    window.addEventListener("storage", syncReadIds);
    window.addEventListener(GUARDIAN_NOTIFICATION_UPDATED_EVENT, syncReadIds);

    return () => {
      window.removeEventListener("storage", syncReadIds);
      window.removeEventListener(GUARDIAN_NOTIFICATION_UPDATED_EVENT, syncReadIds);
    };
  }, []);

  useEffect(() => {
    setIsNotificationOpen(false);
  }, [pathname]);

  const notificationState = useMemo(() => {
    const readIdSet = new Set(readIds);

    const items = guardianNotifications.map((notification) => ({
      ...notification,
      isRead: notification.read || readIdSet.has(notification.id),
    }));

    return {
      items,
      unreadCount: items.filter((notification) => !notification.isRead).length,
      recentItems: items.slice(0, 5),
    };
  }, [readIds]);

  const displayName =
    currentUser?.name?.trim() ||
    (currentUser ? getFallbackNameFromEmail(currentUser.email) : "보호자");

  const roleLabel = currentUser ? roleLabelMap[currentUser.role] : "보호자";

  const roleDescription = currentUser
    ? roleDescriptionMap[currentUser.role]
    : "로그인 정보를 불러오는 중";

  const accountTitle = currentUser ? `${displayName} ${roleLabel}님` : "보호자님";

  const profileInitial = getInitial(displayName);

  function markNotificationRead(notificationId: string) {
    saveGuardianNotificationReadIds(Array.from(new Set([...readIds, notificationId])));
  }

  function markAllNotificationsRead() {
    saveGuardianNotificationReadIds(
      guardianNotifications.map((notification) => notification.id),
    );
  }

  function handleLogout() {
    logout();
    router.push("/");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-[#f7f3eb] text-slate-900">
      <aside
        className={`fixed left-0 top-0 z-40 flex h-screen flex-col border-r border-[#e7d8c9] bg-[#fbf6ee] transition-all duration-300 ${
          isCollapsed ? "w-20" : "w-64"
        }`}
      >
        <div
          className={`flex h-16 items-center border-b border-[#e7d8c9] px-3 ${
            isCollapsed ? "justify-center gap-1" : "justify-between"
          }`}
        >
          <Link
            href="/guardian"
            className={`font-bold text-slate-900 ${isCollapsed ? "text-base" : "text-xl"}`}
          >
            {isCollapsed ? "CA" : "CareAdvisor"}
          </Link>

          <button
            type="button"
            onClick={() => setIsCollapsed((previous) => !previous)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e7d8c9] bg-white text-lg font-bold text-slate-500 shadow-sm transition hover:border-[#b85c3d] hover:bg-[#fff1e8] hover:text-[#b85c3d]"
            aria-label={isCollapsed ? "사이드바 열기" : "사이드바 접기"}
          >
            {isCollapsed ? "›" : "‹"}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="space-y-1">
            {guardianMenuItems.map((item) => {
              const isActive =
                item.href === "/guardian"
                  ? pathname === "/guardian"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    title={isCollapsed ? item.label : undefined}
                    className={`group flex items-center rounded-xl px-4 py-3 text-sm font-semibold transition ${
                      isCollapsed ? "justify-center" : "gap-3"
                    } ${
                      isActive
                        ? "bg-[#f3eee7] text-slate-700"
                        : "text-slate-500 hover:bg-[#f3eee7] hover:text-slate-700"
                    }`}
                  >
                    <SidebarIcon name={item.icon} />
                    {!isCollapsed && <span className="whitespace-nowrap text-current">{item.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-[#e7d8c9] p-3">
          {!isCollapsed ? (
            <div className="mb-3 rounded-2xl border border-[#ead7c8] bg-white p-4">
              <p className="text-xs font-semibold text-slate-400">{roleLabel} 계정</p>

              <p className="mt-1 truncate font-bold text-slate-800">{accountTitle}</p>

              <p className="mt-1 text-xs text-slate-500">{roleDescription}</p>

              <Link
                href="/guardian/profile"
                className="mt-3 flex w-full items-center justify-center rounded-xl border border-[#ead7c8] px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
              >
                프로필 수정
              </Link>
            </div>
          ) : (
            <Link
              href="/guardian/profile"
              title="프로필 수정"
              className="mb-3 flex h-11 w-full items-center justify-center rounded-xl border border-[#ead7c8] bg-white text-sm font-bold text-[#b85c3d] transition hover:border-[#b85c3d]"
            >
              {profileInitial}
            </Link>
          )}

          <button
            type="button"
            onClick={handleLogout}
            title={isCollapsed ? "로그아웃" : undefined}
            className={`flex w-full items-center justify-center gap-2 rounded-xl border border-[#e0cfc0] bg-white py-3 text-sm font-medium text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] ${
              isCollapsed ? "px-2" : "px-4"
            }`}
          >
            <LogoutIcon />
            {!isCollapsed && <span>로그아웃</span>}
          </button>
        </div>
      </aside>

      <section
        className={`min-h-screen transition-all duration-300 ${
          isCollapsed ? "pl-20" : "pl-64"
        }`}
      >
        <header className="sticky top-0 z-30 border-b border-[#e7d8c9] bg-[#fbf6ee]/95 backdrop-blur">
          <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-end gap-3 px-4 sm:px-6 lg:px-8">
            <select
              aria-label="언어 선택"
              className="h-9 rounded-xl border border-[#e0cfc0] bg-white px-3 text-sm font-semibold text-slate-700 outline-none"
              defaultValue="ko"
            >
              <option value="ko">KR KO</option>
              <option value="en">EN</option>
            </select>

            <div className="relative">
              <button
                type="button"
                onClick={() => setIsNotificationOpen((previous) => !previous)}
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#e0cfc0] bg-white text-slate-700 shadow-sm transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                aria-label="알림 열기"
                aria-expanded={isNotificationOpen}
              >
                <BellIcon />

                {notificationState.unreadCount > 0 && (
                  <span className="absolute -right-2 -top-2 min-w-6 rounded-full bg-[#b85c3d] px-1.5 py-0.5 text-xs font-bold text-white">
                    {notificationState.unreadCount}
                  </span>
                )}
              </button>

              {isNotificationOpen && (
                <section className="absolute right-0 mt-3 w-[360px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-2xl">
                  <header className="flex items-center justify-between border-b border-[#ead7c8] px-4 py-3">
                    <div>
                      <h2 className="font-bold text-slate-900">알림</h2>

                      <p className="mt-1 text-xs text-slate-400">
                        미확인 {notificationState.unreadCount}건
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="rounded-lg border border-[#ead7c8] px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                    >
                      모두 읽음
                    </button>
                  </header>

                  <div className="max-h-[420px] overflow-y-auto p-2">
                    {notificationState.recentItems.map((notification) => (
                      <Link
                        key={notification.id}
                        href={notification.href}
                        onClick={() => {
                          markNotificationRead(notification.id);
                          setIsNotificationOpen(false);
                        }}
                        className={`block rounded-2xl px-3 py-3 transition hover:bg-[#fff6ef] ${
                          notification.isRead ? "opacity-75" : "bg-[#fffaf6]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span
                            className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${getCategoryClassName(
                              notification.category,
                            )}`}
                          >
                            {notification.category}
                          </span>

                          <span className="text-xs text-slate-400">
                            {formatNotificationTime(notification.createdAt)}
                          </span>
                        </div>

                        <p className="mt-2 line-clamp-2 text-sm font-bold text-slate-800">
                          {notification.title}
                        </p>

                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                          {notification.description}
                        </p>
                      </Link>
                    ))}
                  </div>

                  <footer className="border-t border-[#ead7c8] p-3">
                    <Link
                      href="/guardian/messages"
                      onClick={() => setIsNotificationOpen(false)}
                      className="flex w-full items-center justify-center rounded-xl bg-[#b85c3d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
                    >
                      메시지함 전체 보기
                    </Link>
                  </footer>
                </section>
              )}
            </div>

            <Link
              href="/guardian/profile"
              className="flex items-center gap-2 rounded-full px-2 py-1 transition hover:bg-[#f3eee7]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#a67c3d] font-bold text-white">
                {profileInitial}
              </span>

              <span className="hidden text-sm font-semibold text-slate-800 sm:inline">
                {accountTitle}
              </span>
            </Link>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </div>
      </section>
    </main>
  );
}

function getFallbackNameFromEmail(email: string) {
  return email.split("@")[0] || "보호자";
}

function getInitial(name: string) {
  return name.trim()[0] || "보";
}
