"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { logout } from "@/lib/auth";

import { getMyCaregiverProfile } from "../_lib/caregiverApi";

type SidebarIconName =
  | "home"
  | "requests"
  | "patients"
  | "records"
  | "schedule"
  | "carePlan"
  | "checklist"
  | "profile"
  | "messages";

const caregiverMenuItems: {
  label: string;
  href: string;
  icon: SidebarIconName;
}[] = [
  { label: "대시보드", href: "/caregiver", icon: "home" },
  { label: "배정 요청", href: "/caregiver/requests", icon: "requests" },
  { label: "환자관리", href: "/caregiver/patients", icon: "patients" },
  { label: "케어 계획", href: "/caregiver/care-plans", icon: "carePlan" },
  { label: "돌봄 기록", href: "/caregiver/care-records", icon: "records" },
  { label: "내 스케줄", href: "/caregiver/schedule", icon: "schedule" },
  { label: "체크리스트", href: "/caregiver/checklist", icon: "checklist" },
  { label: "간병인 프로필", href: "/caregiver/profile", icon: "profile" },
  { label: "메시지함", href: "/caregiver/messages", icon: "messages" },
];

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

function SidebarIcon({
  name,
  isActive,
}: {
  name: SidebarIconName;
  isActive: boolean;
}) {
  const iconMap: Record<SidebarIconName, ReactNode> = {
    home: (
      <IconSvg>
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5.5 9.5V20h13V9.5" />
        <path d="M9.5 20v-6h5v6" />
      </IconSvg>
    ),
    requests: (
      <IconSvg>
        <path d="M4 6.5h16v11H4z" />
        <path d="m4 7 8 6 8-6" />
        <path d="M17.5 18.5 20 21" />
        <path d="M20 18.5 17.5 21" />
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
    records: (
      <IconSvg>
        <path d="M6 3.5h8l4 4V20.5H6z" />
        <path d="M14 3.5v4h4" />
        <path d="M8.5 12h7" />
        <path d="M8.5 15.5h7" />
      </IconSvg>
    ),
    schedule: (
      <IconSvg>
        <rect x="4" y="5" width="16" height="15" rx="2" />
        <path d="M8 3.5v3" />
        <path d="M16 3.5v3" />
        <path d="M4 9h16" />
        <path d="M8 13h2" />
        <path d="M14 13h2" />
        <path d="M8 17h2" />
      </IconSvg>
    ),
    carePlan: (
      <IconSvg>
        <rect
          x="5"
          y="4"
          width="14"
          height="17"
          rx="2"
        />
        <path d="M9 4.5V3h6v1.5" />
        <path d="M12 17.5s-4-2.4-4-5.2a2.2 2.2 0 0 1 4-1.4 2.2 2.2 0 0 1 4 1.4c0 2.8-4 5.2-4 5.2Z" />
      </IconSvg>
    ),
    checklist: (
      <IconSvg>
        <path d="M9 6h11" />
        <path d="M9 12h11" />
        <path d="M9 18h11" />
        <path d="m4 6 1.3 1.3L7.5 5" />
        <path d="m4 12 1.3 1.3L7.5 11" />
        <path d="m4 18 1.3 1.3L7.5 17" />
      </IconSvg>
    ),
    profile: (
      <IconSvg>
        <circle cx="12" cy="8" r="4" />
        <path d="M5 20a7 7 0 0 1 14 0" />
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
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
      <path d="M10 21h4" />
    </svg>
  );
}

function LogoutIcon() {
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
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

export default function CaregiverShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [caregiverName, setCaregiverName] = useState("간병인");

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      try {
        const profile = await getMyCaregiverProfile();

        if (isMounted) {
          setCaregiverName(profile.name.trim() || "간병인");
        }
      } catch (error) {
        console.error(error);
      }
    }

    void loadProfile();

    return () => {
      isMounted = false;
    };
  }, []);

  const profileInitial = caregiverName.trim()[0] || "간";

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
            href="/caregiver"
            className={`font-bold text-slate-900 ${isCollapsed ? "text-base" : "text-xl"}`}
          >
            {isCollapsed ? "CA" : "CareAdvisor"}
          </Link>

          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e7d8c9] bg-white text-lg font-bold text-slate-500 shadow-sm transition hover:border-[#b85c3d] hover:bg-[#fff1e8] hover:text-[#b85c3d]"
            aria-label={isCollapsed ? "사이드바 열기" : "사이드바 접기"}
          >
            {isCollapsed ? "›" : "‹"}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="space-y-1">
            {caregiverMenuItems.map((item) => {
              const isActive =
                item.href === "/caregiver"
                  ? pathname === "/caregiver"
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
                    <SidebarIcon name={item.icon} isActive={isActive} />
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
              <p className="text-xs font-semibold text-slate-400">간병인 계정</p>
              <p className="mt-1 font-bold text-slate-800">{caregiverName} 간병인님</p>
              <p className="mt-1 text-xs text-slate-500">비의료 재가 돌봄 담당자</p>
              <Link
                href="/caregiver/profile/edit"
                className="mt-3 flex w-full items-center justify-center rounded-xl border border-[#ead7c8] px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
              >
                프로필 수정
              </Link>
            </div>
          ) : (
            <Link
              href="/caregiver/profile/edit"
              title="프로필 수정"
              className="mb-3 flex h-11 w-full items-center justify-center rounded-xl border border-[#ead7c8] bg-white text-sm font-bold text-[#b85c3d] transition hover:border-[#b85c3d]"
            >
              {profileInitial}
            </Link>
          )}

          <Link
            href="/"
            onClick={logout}
            title={isCollapsed ? "로그아웃" : undefined}
            className={`flex items-center justify-center gap-2 rounded-xl border border-[#e0cfc0] bg-white py-3 text-sm font-medium text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] ${
              isCollapsed ? "px-2" : "px-4"
            }`}
          >
            <LogoutIcon />
            {!isCollapsed && <span>로그아웃</span>}
          </Link>
        </div>
      </aside>

      <section
        className={`min-h-screen transition-all duration-300 ${isCollapsed ? "pl-20" : "pl-64"}`}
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
                onClick={() => setIsNotificationOpen((prev) => !prev)}
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#e0cfc0] bg-white text-slate-700 shadow-sm transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                aria-label="알림 열기"
              >
                <BellIcon />
                <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-[#b85c3d] ring-2 ring-white" />
              </button>

              {isNotificationOpen && (
                <section className="absolute right-0 mt-3 w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-2xl">
                  <header className="border-b border-[#ead7c8] px-4 py-3">
                    <h2 className="font-bold text-slate-900">알림</h2>
                    <p className="mt-1 text-xs text-slate-400">오늘 방문 일정과 기록 요청을 확인합니다.</p>
                  </header>
                  <div className="p-3">
                    <Link
                      href="/caregiver/messages"
                      onClick={() => setIsNotificationOpen(false)}
                      className="block rounded-2xl bg-[#fffaf6] px-4 py-3 transition hover:bg-[#fff1e8]"
                    >
                      <p className="text-sm font-bold text-slate-800">오늘 돌봄 기록 작성이 필요합니다.</p>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        방문 후 돌봄 기록을 작성하면 보호자에게 공유됩니다.
                      </p>
                    </Link>
                  </div>
                  <footer className="border-t border-[#ead7c8] p-3">
                    <Link
                      href="/caregiver/messages"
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
              href="/caregiver/profile"
              className="flex items-center gap-2 rounded-full px-2 py-1 transition hover:bg-[#f3eee7]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#a67c3d] font-bold text-white">
                {profileInitial}
              </span>
              <span className="hidden text-sm font-semibold text-slate-800 sm:inline">
                {caregiverName} 간병인님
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
