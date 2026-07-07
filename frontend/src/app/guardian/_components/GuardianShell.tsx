"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { apiClient } from "@/lib/apiClient";

const guardianMenuItems = [
  { label: "홈", href: "/guardian", icon: "⌂" },
  { label: "환자 관리", href: "/guardian/patients", icon: "♙" },
  { label: "AI 케어 스케줄", href: "/guardian/ai-schedule", icon: "▣" },
  { label: "간병인 배정", href: "/guardian/caregivers", icon: "♟" },
  { label: "청구", href: "/guardian/billing", icon: "ⓢ" },
  { label: "시니어 건강 테스트", href: "/guardian/health-test", icon: "♡" },
  { label: "메시지함", href: "/guardian/messages", icon: "☵" },
  { label: "커뮤니티", href: "/guardian/community", icon: "▤" },
  { label: "관심사 그룹", href: "/guardian/groups", icon: "♧" },
];

type UserRole = "USER" | "ADMIN" | "GUARDIAN" | "CAREGIVER";

type UserMeResponse = {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  birth_date: string | null;
  gender: string | null;
  address: string | null;
  role: UserRole;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
};

const roleLabelMap: Record<UserRole, string> = {
  USER: "일반",
  ADMIN: "관리자",
  GUARDIAN: "보호자",
  CAREGIVER: "간병인",
};

const roleDescriptionMap: Record<UserRole, string> = {
  USER: "일반 사용자 계정",
  ADMIN: "서비스 관리 계정",
  GUARDIAN: "가족 돌봄 관리 계정",
  CAREGIVER: "간병 업무 관리 계정",
};

function getFallbackNameFromEmail(email: string) {
  return email.split("@")[0] || "사용자";
}

function getInitial(name: string) {
  return name.trim()[0] ?? "사";
}

export default function GuardianShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserMeResponse | null>(null);

  useEffect(() => {
    async function fetchCurrentUser() {
      try {
        const me = await apiClient<UserMeResponse>("/api/auth/me");
        setCurrentUser(me);
      } catch (error) {
        console.error(error);
        setCurrentUser(null);
      }
    }

    void fetchCurrentUser();

    window.addEventListener("user-profile-updated", fetchCurrentUser);

    return () => {
      window.removeEventListener("user-profile-updated", fetchCurrentUser);
    };
  }, []);

  const displayName =
    currentUser?.name?.trim() ||
    (currentUser ? getFallbackNameFromEmail(currentUser.email) : "사용자");

  const roleLabel = currentUser ? roleLabelMap[currentUser.role] : "계정";
  const roleDescription = currentUser
    ? roleDescriptionMap[currentUser.role]
    : "로그인 정보를 불러오는 중";

  return (
    <main className="min-h-screen bg-[#f7f3eb] text-slate-900">
      <aside
        className={`fixed left-0 top-0 flex h-screen flex-col border-r border-[#e7d8c9] bg-[#fbf6ee] transition-all duration-300 ${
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
            className={`font-bold text-slate-900 ${
              isCollapsed ? "text-base" : "text-xl"
            }`}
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
            {guardianMenuItems.map((item) => {
              const isActive =
                item.href === "/guardian"
                  ? pathname === "/guardian"
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);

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
                    <span className="w-5 text-center text-base">
                      {item.icon}
                    </span>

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
              <p className="text-xs font-semibold text-slate-400">
                {roleLabel} 계정
              </p>

              <p className="mt-1 truncate font-bold text-slate-800">
                {displayName} {roleLabel}님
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
              프로필
            </Link>
          )}

          <Link
            href="/"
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
        className={`min-h-screen transition-all duration-300 ${
          isCollapsed ? "pl-20" : "pl-64"
        }`}
      >
        <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </section>
    </main>
  );
}