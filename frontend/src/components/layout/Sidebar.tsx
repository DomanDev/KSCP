"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type SidebarItem = {
  label: string;
  href: string;
  icon: string;
};

const adminMenuItems: SidebarItem[] = [
  { label: "홈", href: "/dashboard", icon: "⌂" },
  { label: "환자 관리", href: "/dashboard/patients", icon: "♙" },
  { label: "AI 케어 스케줄", href: "/dashboard/ai-schedule", icon: "▣" },
  { label: "케어기버 배정", href: "/dashboard/caregiver-matching", icon: "♟" },
  { label: "스케줄", href: "/dashboard/schedules", icon: "▦" },
  { label: "오늘의 체크리스트", href: "/dashboard/checklists", icon: "☑" },
  { label: "돌봄 기록", href: "/dashboard/care-records", icon: "▤" },
  { label: "내 프로필", href: "/dashboard/profile", icon: "▧" },
  { label: "사용자", href: "/dashboard/users", icon: "♙" },
  { label: "배정 관리", href: "/dashboard/assignments", icon: "☷" },
  { label: "청구", href: "/dashboard/billing", icon: "▩" },
  { label: "매출", href: "/dashboard/revenue", icon: "⌁" },
  { label: "AI 승인", href: "/dashboard/ai-approvals", icon: "▥" },
  { label: "메시지함", href: "/dashboard/messages", icon: "☵" },
  { label: "감사", href: "/dashboard/audit", icon: "▧" },
  { label: "관리자 커뮤니티", href: "/dashboard/admin-community", icon: "▤" },
  { label: "모더레이션", href: "/dashboard/moderation", icon: "◇" },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 flex h-screen w-64 flex-col border-r border-[#e7d8c9] bg-[#fbf6ee]">
      <div className="flex h-16 items-center border-b border-[#e7d8c9] px-6">
        <Link href="/dashboard" className="text-xl font-bold text-slate-900">
          CareAdvisor
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {adminMenuItems.map((item) => {
            const isActive =
              item.href === "/dashboard"
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${
                    isActive
                      ? "bg-[#f3ded3] text-[#b85c3d]"
                      : "text-slate-700 hover:bg-[#f3eee7] hover:text-[#b85c3d]"
                  }`}
                  aria-current={isActive ? "page" : undefined}
                >
                  <span className="w-5 text-center text-base">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-[#e7d8c9] p-3">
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
