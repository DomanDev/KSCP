"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { label: "감사 로그", href: "/dashboard/audit" },
  { label: "운영 이벤트", href: "/dashboard/audit/operations" },
];

export function LogViewTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="로그 화면 선택"
      className="mt-3 flex w-fit rounded-lg border border-[#ddcdbd] bg-white p-1"
    >
      {tabs.map((tab) => {
        const isActive = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={`rounded-md px-4 py-2 text-sm font-semibold transition ${
              isActive
                ? "bg-[#b85c3d] text-white"
                : "text-slate-600 hover:bg-[#f8f1eb] hover:text-[#b85c3d]"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
