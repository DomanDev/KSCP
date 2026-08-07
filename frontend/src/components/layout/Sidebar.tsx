"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { AppIcon, type AppIconName } from "@/components/icons/AppIcon";
import { logout } from "@/lib/auth";

type SidebarIconName = Extract<
  AppIconName,
  | "home"
  | "users"
  | "patients"
  | "assignments"
  | "notifications"
  | "aiApprovals"
  | "caregiverMatching"
  | "audit"
>;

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
  { label: "감사·운영", href: "/dashboard/audit", icon: "audit" },
  { label: "메시지함", href: "/dashboard/notifications", icon: "notifications" },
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
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center text-current transition">
                    <AppIcon
                      name={item.icon}
                      size={17}
                      strokeWidth={2}
                    />
                  </span>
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
          <AppIcon
            name="logout"
            size={17}
            strokeWidth={2}
          />
          <span>로그아웃</span>
        </Link>
      </div>
    </>
  );
}
