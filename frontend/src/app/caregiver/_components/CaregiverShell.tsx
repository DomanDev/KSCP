"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { logout } from "@/lib/auth";

import {
  CAREGIVER_PROFILE_UPDATED_EVENT,
  getMyCaregiverProfile,
} from "../_lib/caregiverApi";

const caregiverMenuItems = [
  { label: "대시보드", href: "/caregiver", icon: "⌂" },
  { label: "환자관리", href: "/caregiver/patients", icon: "♙" },
  {  label: "배정 요청",href: "/caregiver/requests",icon: "✉"},
  { label: "내 스케줄", href: "/caregiver/schedule", icon: "▦" },
  { label: "오늘의 체크리스트", href: "/caregiver/checklist", icon: "☑" },
  { label: "돌봄 기록", href: "/caregiver/care-records", icon: "▤" },
  { label: "내 프로필", href: "/caregiver/profile", icon: "▧" },
  { label: "메시지함", href: "/caregiver/messages", icon: "☵" },
];

export default function CaregiverShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [
  caregiverName,
    setCaregiverName,
  ] = useState("간병인");

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      try {
        const profile =
          await getMyCaregiverProfile();

        if (isMounted) {
          setCaregiverName(
            profile.name.trim() ||
              "간병인"
          );
        }
      } catch (error) {
        console.error(error);
      }
    }

    void loadProfile();

    window.addEventListener(
      CAREGIVER_PROFILE_UPDATED_EVENT,
      loadProfile
    );

    return () => {
      isMounted = false;

      window.removeEventListener(
        CAREGIVER_PROFILE_UPDATED_EVENT,
        loadProfile
      );
    };
  }, []);

  const profileInitial =
    caregiverName.trim()[0] || "간";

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
                    className={`flex items-center rounded-xl px-4 py-3 text-sm font-medium transition ${
                      isCollapsed ? "justify-center" : "gap-3"
                    } ${
                      isActive
                        ? "bg-[#f3ded3] text-[#b85c3d]"
                        : "text-slate-700 hover:bg-[#f3eee7] hover:text-[#b85c3d]"
                    }`}
                  >
                    <span className="w-5 text-center text-base">{item.icon}</span>
                    {!isCollapsed && <span className="whitespace-nowrap">{item.label}</span>}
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
            <span>↻</span>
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
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#e0cfc0] bg-white text-lg text-slate-700 shadow-sm transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                aria-label="알림 열기"
              >
                🔔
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
