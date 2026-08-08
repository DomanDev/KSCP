"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { getMe, logout, type UserRole } from "@/lib/auth";
import NotificationBell
  from "@/components/notifications/NotificationBell";
import {
  AppIcon,
  type AppIconName,
} from "@/components/icons/AppIcon";

type GuardianSidebarIconName =
  Extract<
    AppIconName,
    | "home"
    | "patients"
    | "aiSchedule"
    | "caregivers"
    | "billing"
    | "healthTest"
    | "messages"
  >;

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

export default function GuardianShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isCollapsed, setIsCollapsed] = useState(false);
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

  const displayName =
    currentUser?.name?.trim() ||
    (currentUser ? getFallbackNameFromEmail(currentUser.email) : "보호자");

  const roleLabel = currentUser ? roleLabelMap[currentUser.role] : "보호자";

  const roleDescription = currentUser
    ? roleDescriptionMap[currentUser.role]
    : "로그인 정보를 불러오는 중";

  const accountTitle = currentUser ? `${displayName} ${roleLabel}님` : "보호자님";

  const profileInitial = getInitial(displayName);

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
            <AppIcon
              name={isCollapsed ? "chevronRight" : "chevronLeft"}
              size={18}
              strokeWidth={2.5}
            />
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
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center text-current transition">
                      <AppIcon
                        name={item.icon}
                        size={17}
                        strokeWidth={2}
                      />
                    </span>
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
            <AppIcon
              name="logout"
              size={17}
              strokeWidth={2}
            />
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

            <NotificationBell
              allHref="/guardian/messages"
            />
            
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
