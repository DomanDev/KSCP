"use client";

import {
  useEffect,
  useState,
} from "react";
import {
  usePathname,
} from "next/navigation";

import NotificationBell
  from "@/components/notifications/NotificationBell";
import {
  getMe,
  type MeResponse,
} from "@/lib/auth";


const pageTitles: Array<{
  href: string;
  title: string;
}> = [
  {
    href:
      "/dashboard/notifications",
    title: "알림함",
  },
  {
    href:
      "/dashboard/ai-approvals",
    title: "AI 승인",
  },
  {
    href:
      "/dashboard/assignments",
    title: "배정 관리",
  },
  {
    href:
      "/dashboard/patients",
    title: "환자 관리",
  },
  {
    href:
      "/dashboard/users",
    title: "사용자 관리",
  },
  {
    href:
      "/dashboard/billing",
    title: "청구 관리",
  },
  {
    href:
      "/dashboard/revenue",
    title: "매출 관리",
  },
  {
    href:
      "/dashboard/audit",
    title: "감사 로그",
  },
];


export default function AdminTopHeader() {
  const pathname = usePathname();

  const [
    currentUser,
    setCurrentUser,
  ] = useState<MeResponse | null>(
    null
  );

  useEffect(() => {
    let isMounted = true;

    async function loadCurrentUser() {
      try {
        const result =
          await getMe();

        if (isMounted) {
          setCurrentUser(result);
        }
      } catch (error) {
        console.error(
          "[ADMIN_TOP_HEADER_"
          + "USER_LOAD_FAILED]",
          error
        );

        if (isMounted) {
          setCurrentUser(null);
        }
      }
    }

    void loadCurrentUser();

    window.addEventListener(
      "user-profile-updated",
      loadCurrentUser
    );

    return () => {
      isMounted = false;

      window.removeEventListener(
        "user-profile-updated",
        loadCurrentUser
      );
    };
  }, []);

  const displayName =
    currentUser?.name?.trim()
    || (
      currentUser
        ? getFallbackNameFromEmail(
            currentUser.email
          )
        : "관리자"
    );

  const accountTitle =
    `${displayName} 관리자님`;

  const pageTitle =
    getAdminPageTitle(pathname);

  const profileInitial =
    displayName.trim()[0]
    || "관";

  return (
    <header className="sticky top-16 z-20 border-b border-[#e7d8c9] bg-[#fbf6ee]/95 backdrop-blur xl:top-0">
      <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#b85c3d]">
            관리자
          </p>

          <p className="truncate text-sm font-bold text-slate-800">
            {pageTitle}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            aria-label="언어 선택"
            className="hidden h-9 rounded-xl border border-[#e0cfc0] bg-white px-3 text-sm font-semibold text-slate-700 outline-none sm:block"
            defaultValue="ko"
          >
            <option value="ko">
              KR KO
            </option>

            <option value="en">
              EN
            </option>
          </select>

          <NotificationBell
            allHref={
              "/dashboard/notifications"
            }
          />

          <div
            className="flex items-center gap-2 rounded-full px-2 py-1"
            title={
              currentUser?.email
              ?? accountTitle
            }
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#a67c3d] font-bold text-white">
              {profileInitial}
            </span>

            <span className="hidden text-sm font-semibold text-slate-800 md:inline">
              {accountTitle}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}


function getAdminPageTitle(
  pathname: string
) {
  if (pathname === "/dashboard") {
    return "운영 대시보드";
  }

  const matchedPage =
    pageTitles.find(
      (item) =>
        pathname === item.href
        || pathname.startsWith(
          `${item.href}/`
        )
    );

  return (
    matchedPage?.title
    ?? "관리자 페이지"
  );
}


function getFallbackNameFromEmail(
  email: string
) {
  return (
    email.split("@")[0]
    || "관리자"
  );
}