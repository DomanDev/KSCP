"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { getMe } from "@/lib/auth";

const coordinatorMenuItems = [
  { label: "대시보드", href: "/coordinator", icon: "⌂" },
  { label: "환자관리", href: "/coordinator/patients", icon: "♙" },
  { label: "내 스케줄", href: "/coordinator/schedules", icon: "▣" },
  { label: "오늘의 체크리스트", href: "/coordinator/checklists", icon: "☑" },
  { label: "돌봄 기록", href: "/coordinator/care-records", icon: "▤" },
  { label: "내 프로필", href: "/coordinator/profile", icon: "▧" },
  { label: "메시지함", href: "/coordinator/messages", icon: "☵" },
  { label: "커뮤니티", href: "/coordinator/community", icon: "▤" },
  { label: "관심사 그룹", href: "/coordinator/groups", icon: "♧" },
];

function getFallbackNameFromEmail(email: string) {
  return email.split("@")[0] || "간병인";
}

export default function CoordinatorSidebar() {
  const pathname = usePathname();

  const [caregiverName, setCaregiverName] = useState("간병인");
  const [isUserLoading, setIsUserLoading] = useState(true);
  const [hasUserInfoError, setHasUserInfoError] = useState(false);

  useEffect(() => {
    async function fetchCurrentUser() {
      try {
        setIsUserLoading(true);
        setHasUserInfoError(false);

        const me = await getMe();

        setCaregiverName(
          me.name?.trim() || getFallbackNameFromEmail(me.email)
        );
      } catch (error) {
        console.error(error);

        setCaregiverName("간병인");
        setHasUserInfoError(true);
      } finally {
        setIsUserLoading(false);
      }
    }

    function handleProfileUpdated() {
      void fetchCurrentUser();
    }

    void fetchCurrentUser();

    window.addEventListener(
      "user-profile-updated",
      handleProfileUpdated
    );

    return () => {
      window.removeEventListener(
        "user-profile-updated",
        handleProfileUpdated
      );
    };
  }, []);

  return (
    <aside className="fixed left-0 top-0 flex h-screen w-64 flex-col border-r border-[#e7d8c9] bg-[#fbf6ee]">
      <div className="flex h-16 items-center border-b border-[#e7d8c9] px-6">
        <Link
          href="/coordinator"
          className="text-xl font-bold text-slate-900"
        >
          CareAdvisor
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {coordinatorMenuItems.map((item) => {
            const isActive =
              item.href === "/coordinator"
                ? pathname === "/coordinator"
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${
                    isActive
                      ? "bg-[#f3ded3] text-[#b85c3d]"
                      : "text-slate-700 hover:bg-[#f3eee7] hover:text-[#b85c3d]"
                  }`}
                >
                  <span className="w-5 text-center text-base">
                    {item.icon}
                  </span>

                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-[#e7d8c9] p-3">
        <div className="mb-3 rounded-2xl border border-[#ead7c8] bg-white p-4">
          <p className="text-xs font-semibold text-slate-400">
            간병인 계정
          </p>

          <p className="mt-1 truncate font-bold text-slate-800">
            {isUserLoading
              ? "사용자 정보 불러오는 중"
              : `${caregiverName} 간병인님`}
          </p>

          <p
            className={`mt-1 text-xs ${
              hasUserInfoError
                ? "text-red-500"
                : "text-slate-500"
            }`}
          >
            {hasUserInfoError
              ? "로그인 정보를 불러오지 못했습니다"
              : "간병 업무 관리 계정"}
          </p>

          <Link
            href="/coordinator/profile"
            className="mt-3 flex w-full items-center justify-center rounded-xl border border-[#ead7c8] px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
          >
            프로필 수정
          </Link>
        </div>

        <Link
          href="/"
          className="flex items-center justify-center gap-2 rounded-xl border border-[#e0cfc0] bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
        >
          ↻ 로그아웃
        </Link>

        <button
          type="button"
          className="mt-3 flex w-full items-center justify-center rounded-xl px-4 py-2 text-slate-400 transition hover:text-slate-700"
        >
          ‹
        </button>
      </div>
    </aside>
  );
}