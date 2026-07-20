"use client";

import Link from "next/link";
import {
  usePathname,
  useRouter,
} from "next/navigation";
import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  getMe,
  logout,
  type UserRole,
} from "@/lib/auth";

import {
  GUARDIAN_NOTIFICATION_UPDATED_EVENT,
  formatNotificationTime,
  getCategoryClassName,
  guardianNotifications,
  readGuardianNotificationReadIds,
  saveGuardianNotificationReadIds,
} from "../_lib/guardianNotifications";


const guardianMenuItems = [
  {
    label: "홈",
    href: "/guardian",
    icon: "⌂",
  },
  {
    label: "환자 관리",
    href: "/guardian/patients",
    icon: "♙",
  },
  {
    label: "AI 케어 스케줄",
    href: "/guardian/ai-schedule",
    icon: "▣",
  },
  {
    label: "간병인 배정",
    href: "/guardian/caregivers",
    icon: "♟",
  },
  {
    label: "청구",
    href: "/guardian/billing",
    icon: "ⓢ",
  },
  {
    label: "시니어 건강 테스트",
    href: "/guardian/health-test",
    icon: "♡",
  },
  {
    label: "메시지함",
    href: "/guardian/messages",
    icon: "☵",
  },
];


type UserMeResponse =
  Awaited<
    ReturnType<typeof getMe>
  >;


const roleLabelMap: Record<
  UserRole,
  string
> = {
  USER: "일반",
  ADMIN: "관리자",
  GUARDIAN: "보호자",
  CAREGIVER: "간병인",
};


const roleDescriptionMap: Record<
  UserRole,
  string
> = {
  USER: "일반 사용자 계정",
  ADMIN: "서비스 관리 계정",
  GUARDIAN: "가족 돌봄 관리 계정",
  CAREGIVER: "간병 업무 관리 계정",
};


export default function GuardianShell({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [
    isCollapsed,
    setIsCollapsed,
  ] = useState(false);

  const [
    isNotificationOpen,
    setIsNotificationOpen,
  ] = useState(false);

  const [
    readIds,
    setReadIds,
  ] = useState<string[]>([]);

  const [
    currentUser,
    setCurrentUser,
  ] = useState<
    UserMeResponse | null
  >(null);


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

    window.addEventListener(
      "user-profile-updated",
      fetchCurrentUser
    );

    return () => {
      isMounted = false;

      window.removeEventListener(
        "user-profile-updated",
        fetchCurrentUser
      );
    };
  }, []);


  useEffect(() => {
    function syncReadIds() {
      setReadIds(
        readGuardianNotificationReadIds()
      );
    }

    syncReadIds();

    window.addEventListener(
      "storage",
      syncReadIds
    );

    window.addEventListener(
      GUARDIAN_NOTIFICATION_UPDATED_EVENT,
      syncReadIds
    );

    return () => {
      window.removeEventListener(
        "storage",
        syncReadIds
      );

      window.removeEventListener(
        GUARDIAN_NOTIFICATION_UPDATED_EVENT,
        syncReadIds
      );
    };
  }, []);


  useEffect(() => {
    setIsNotificationOpen(false);
  }, [pathname]);


  const notificationState =
    useMemo(() => {
      const readIdSet =
        new Set(readIds);

      const items =
        guardianNotifications.map(
          (notification) => ({
            ...notification,

            isRead:
              notification.read ||
              readIdSet.has(
                notification.id
              ),
          })
        );

      return {
        items,

        unreadCount:
          items.filter(
            (notification) =>
              !notification.isRead
          ).length,

        recentItems:
          items.slice(0, 5),
      };
    }, [readIds]);


  const displayName =
    currentUser?.name?.trim() ||
    (
      currentUser
        ? getFallbackNameFromEmail(
            currentUser.email
          )
        : "보호자"
    );


  const roleLabel =
    currentUser
      ? roleLabelMap[
          currentUser.role
        ]
      : "보호자";


  const roleDescription =
    currentUser
      ? roleDescriptionMap[
          currentUser.role
        ]
      : "로그인 정보를 불러오는 중";


  const accountTitle =
    currentUser
      ? `${displayName} ${roleLabel}님`
      : "보호자님";


  const profileInitial =
    getInitial(displayName);


  function markNotificationRead(
    notificationId: string
  ) {
    saveGuardianNotificationReadIds([
      ...readIds,
      notificationId,
    ]);
  }


  function markAllNotificationsRead() {
    saveGuardianNotificationReadIds(
      guardianNotifications.map(
        (notification) =>
          notification.id
      )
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
          isCollapsed
            ? "w-20"
            : "w-64"
        }`}
      >
        <div
          className={`flex h-16 items-center border-b border-[#e7d8c9] px-3 ${
            isCollapsed
              ? "justify-center gap-1"
              : "justify-between"
          }`}
        >
          <Link
            href="/guardian"
            className={`font-bold text-slate-900 ${
              isCollapsed
                ? "text-base"
                : "text-xl"
            }`}
          >
            {isCollapsed
              ? "CA"
              : "CareAdvisor"}
          </Link>

          <button
            type="button"
            onClick={() =>
              setIsCollapsed(
                (previous) =>
                  !previous
              )
            }
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e7d8c9] bg-white text-lg font-bold text-slate-500 shadow-sm transition hover:border-[#b85c3d] hover:bg-[#fff1e8] hover:text-[#b85c3d]"
            aria-label={
              isCollapsed
                ? "사이드바 열기"
                : "사이드바 접기"
            }
          >
            {isCollapsed
              ? "›"
              : "‹"}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="space-y-1">
            {guardianMenuItems.map(
              (item) => {
                const isActive =
                  item.href ===
                  "/guardian"
                    ? pathname ===
                      "/guardian"
                    : pathname ===
                        item.href ||
                      pathname.startsWith(
                        `${item.href}/`
                      );

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={
                        isCollapsed
                          ? item.label
                          : undefined
                      }
                      className={`flex items-center rounded-xl px-4 py-3 text-sm font-medium transition ${
                        isCollapsed
                          ? "justify-center"
                          : "gap-3"
                      } ${
                        isActive
                          ? "bg-[#f3ded3] text-[#b85c3d]"
                          : "text-slate-700 hover:bg-[#f3eee7] hover:text-[#b85c3d]"
                      }`}
                    >
                      <span className="w-5 text-center text-base">
                        {item.icon}
                      </span>

                      {!isCollapsed && (
                        <span className="whitespace-nowrap">
                          {item.label}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              }
            )}
          </ul>
        </nav>

        <div className="border-t border-[#e7d8c9] p-3">
          {!isCollapsed ? (
            <div className="mb-3 rounded-2xl border border-[#ead7c8] bg-white p-4">
              <p className="text-xs font-semibold text-slate-400">
                {roleLabel} 계정
              </p>

              <p className="mt-1 truncate font-bold text-slate-800">
                {accountTitle}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                {roleDescription}
              </p>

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
            title={
              isCollapsed
                ? "로그아웃"
                : undefined
            }
            className={`flex w-full items-center justify-center gap-2 rounded-xl border border-[#e0cfc0] bg-white py-3 text-sm font-medium text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] ${
              isCollapsed
                ? "px-2"
                : "px-4"
            }`}
          >
            <span>↻</span>

            {!isCollapsed && (
              <span>로그아웃</span>
            )}
          </button>
        </div>
      </aside>

      <section
        className={`min-h-screen transition-all duration-300 ${
          isCollapsed
            ? "pl-20"
            : "pl-64"
        }`}
      >
        <header className="sticky top-0 z-30 border-b border-[#e7d8c9] bg-[#fbf6ee]/95 backdrop-blur">
          <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-end gap-3 px-4 sm:px-6 lg:px-8">
            <select
              aria-label="언어 선택"
              className="h-9 rounded-xl border border-[#e0cfc0] bg-white px-3 text-sm font-semibold text-slate-700 outline-none"
              defaultValue="ko"
            >
              <option value="ko">
                KR KO
              </option>

              <option value="en">
                EN
              </option>
            </select>

            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setIsNotificationOpen(
                    (previous) =>
                      !previous
                  )
                }
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#e0cfc0] bg-white text-lg text-slate-700 shadow-sm transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                aria-label="알림 열기"
                aria-expanded={
                  isNotificationOpen
                }
              >
                🔔

                {notificationState
                  .unreadCount > 0 && (
                  <span className="absolute -right-2 -top-2 min-w-6 rounded-full bg-[#b85c3d] px-1.5 py-0.5 text-xs font-bold text-white">
                    {
                      notificationState
                        .unreadCount
                    }
                  </span>
                )}
              </button>

              {isNotificationOpen && (
                <section className="absolute right-0 mt-3 w-[360px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-2xl">
                  <header className="flex items-center justify-between border-b border-[#ead7c8] px-4 py-3">
                    <div>
                      <h2 className="font-bold text-slate-900">
                        알림
                      </h2>

                      <p className="mt-1 text-xs text-slate-400">
                        미확인{" "}
                        {
                          notificationState
                            .unreadCount
                        }
                        건
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={
                        markAllNotificationsRead
                      }
                      className="rounded-lg border border-[#ead7c8] px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                    >
                      모두 읽음
                    </button>
                  </header>

                  <div className="max-h-[420px] overflow-y-auto p-2">
                    {notificationState
                      .recentItems
                      .map(
                        (
                          notification
                        ) => (
                          <Link
                            key={
                              notification.id
                            }
                            href={
                              notification.href
                            }
                            onClick={() => {
                              markNotificationRead(
                                notification.id
                              );

                              setIsNotificationOpen(
                                false
                              );
                            }}
                            className={`block rounded-2xl px-3 py-3 transition hover:bg-[#fff6ef] ${
                              notification.isRead
                                ? "opacity-75"
                                : "bg-[#fffaf6]"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <span
                                className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${getCategoryClassName(
                                  notification.category
                                )}`}
                              >
                                {
                                  notification.category
                                }
                              </span>

                              <span className="text-xs text-slate-400">
                                {formatNotificationTime(
                                  notification.createdAt
                                )}
                              </span>
                            </div>

                            <p className="mt-2 line-clamp-2 text-sm font-bold text-slate-800">
                              {
                                notification.title
                              }
                            </p>

                            <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                              {
                                notification.description
                              }
                            </p>
                          </Link>
                        )
                      )}
                  </div>

                  <footer className="border-t border-[#ead7c8] p-3">
                    <Link
                      href="/guardian/messages"
                      onClick={() =>
                        setIsNotificationOpen(
                          false
                        )
                      }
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


function getFallbackNameFromEmail(
  email: string
) {
  return (
    email.split("@")[0] ||
    "보호자"
  );
}


function getInitial(
  name: string
) {
  return (
    name.trim()[0] ||
    "보"
  );
}