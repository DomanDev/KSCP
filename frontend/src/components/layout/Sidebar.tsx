"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { ReactNode } from "react";

import { logout } from "@/lib/auth";

type SidebarIconName =
  | "home"
  | "users"
  | "patients"
  | "assignments"
  | "notifications"
  | "aiApprovals"
  | "caregiverMatching"
  | "billing"
  | "revenue"
  | "audit";

type SidebarItem = {
  label: string;
  href: string;
  icon: SidebarIconName;
};

const adminMenuItems: SidebarItem[] = [
  { label: "홈", href: "/dashboard", icon: "home" },
  { label: "사용자", href: "/dashboard/users", icon: "users" },
  { label: "환자 관리", href: "/dashboard/patients", icon: "patients" },
  { label: "배정 관리", href: "/dashboard/assignments", icon: "assignments" },
  { label: "AI 승인", href: "/dashboard/ai-approvals", icon: "aiApprovals" },
  { label: "청구", href: "/dashboard/billing", icon: "billing" },
  { label: "매출", href: "/dashboard/revenue", icon: "revenue" },
  { label: "감사", href: "/dashboard/audit", icon: "audit" },
  {  label: "메시지함",  href: "/dashboard/notifications",  icon: "notifications"},
];

export default function Sidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between border-b border-[#e7d8c9] bg-[#fbf6ee] px-4 xl:hidden">
        <Link href="/dashboard" className="text-xl font-bold text-slate-900">
          CareAdvisor
        </Link>
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="관리자 메뉴 열기"
          aria-expanded={isOpen}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#e0cfc0] bg-white text-xl text-slate-700"
        >
          ☰
        </button>
      </header>

      {isOpen && (
        <button
          type="button"
          aria-label="관리자 메뉴 닫기"
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/35 xl:hidden"
        />
      )}

      <aside className="fixed left-0 top-0 z-20 hidden h-screen w-64 flex-col border-r border-[#e7d8c9] bg-[#fbf6ee] xl:flex">
        <SidebarContent pathname={pathname} />
      </aside>

      <aside
        className={`fixed left-0 top-0 z-40 flex h-screen w-64 flex-col border-r border-[#e7d8c9] bg-[#fbf6ee] shadow-xl transition-transform duration-200 xl:hidden ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <SidebarContent
          pathname={pathname}
          onNavigate={() => setIsOpen(false)}
          onClose={() => setIsOpen(false)}
        />
      </aside>
    </>
  );
}

function SidebarContent({
  pathname,
  onNavigate,
  onClose,
}: {
  pathname: string;
  onNavigate?: () => void;
  onClose?: () => void;
}) {
  return (
    <>
      <div className="flex h-16 items-center justify-between border-b border-[#e7d8c9] px-6">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="text-xl font-bold text-slate-900"
        >
          CareAdvisor
        </Link>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="관리자 메뉴 닫기"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-xl text-slate-500 hover:bg-[#f3eee7]"
          >
            ×
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {adminMenuItems.map((item) => {
            const isActive =
              item.href === "/dashboard"
                ? pathname === item.href
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                    isActive
                      ? "bg-[#f3eee7] text-slate-700"
                      : "text-slate-500 hover:bg-[#f3eee7] hover:text-slate-700"
                  }`}
                  aria-current={isActive ? "page" : undefined}
                >
                  <SidebarIcon name={item.icon} />
                  <span className="text-current">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-[#e7d8c9] p-3">
        <Link
          href="/"
          onClick={() => {
            logout();
            onNavigate?.();
          }}
          className="flex items-center justify-center gap-2 rounded-xl border border-[#e0cfc0] bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
        >
          <LogoutIcon />
          <span>로그아웃</span>
        </Link>
      </div>
    </>
  );
}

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

function SidebarIcon({ name }: { name: SidebarIconName }) {
  const iconMap: Record<SidebarIconName, ReactNode> = {
    home: (
      <IconSvg>
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5.5 9.5V20h13V9.5" />
        <path d="M9.5 20v-6h5v6" />
      </IconSvg>
    ),
    users: (
      <IconSvg>
        <circle cx="9" cy="7.5" r="3.5" />
        <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
        <path d="M16 10.5a3 3 0 1 0-1.4-5.65" />
        <path d="M15.5 15.5A5 5 0 0 1 20.5 20" />
      </IconSvg>
    ),
    patients: (
      <IconSvg>
        <circle cx="9" cy="7.5" r="3.5" />
        <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
        <path d="M17.5 8.5v5" />
        <path d="M15 11h5" />
      </IconSvg>
    ),
    assignments: (
      <IconSvg>
        <rect x="4" y="4.5" width="16" height="15" rx="2" />
        <path d="M8 8h8" />
        <path d="M8 12h5" />
        <path d="m8 16 1.5 1.5L13 14" />
      </IconSvg>
    ),
    notifications: (
      <IconSvg>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </IconSvg>
    ),
    aiApprovals: (
      <IconSvg>
        <path d="M12 3.5 14.3 9l5.7.5-4.3 3.8 1.3 5.7-5-3-5 3 1.3-5.7L4 9.5 9.7 9 12 3.5Z" />
        <path d="m9.5 12.5 1.6 1.6 3.4-3.6" />
      </IconSvg>
    ),
    caregiverMatching: (
      <IconSvg>
        <circle cx="8" cy="8" r="3.2" />
        <path d="M3.5 20a4.7 4.7 0 0 1 9.4 0" />
        <circle cx="17" cy="8" r="3.2" />
        <path d="M13.5 20a4.7 4.7 0 0 1 7 0" />
        <path d="M11.5 12h1" />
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
    revenue: (
      <IconSvg>
        <path d="M4 19.5h16" />
        <path d="M6.5 16.5v-4" />
        <path d="M12 16.5v-8" />
        <path d="M17.5 16.5v-11" />
        <path d="m6.5 11.5 5.5-4 5.5-2" />
      </IconSvg>
    ),
    audit: (
      <IconSvg>
        <path d="M12 3.5 19 6v5.5c0 4.2-2.8 7.3-7 9-4.2-1.7-7-4.8-7-9V6z" />
        <path d="m9 12 2 2 4-4" />
      </IconSvg>
    ),
  };

  return (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center text-current transition">
      {iconMap[name]}
    </span>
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
