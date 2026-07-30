"use client";

import Link from "next/link";
import {
  usePathname,
} from "next/navigation";
import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  IN_APP_NOTIFICATION_UPDATED_EVENT,
  formatInAppNotificationTime,
  getInAppNotifications,
  getNotificationCategoryClass,
  getNotificationCategoryLabel,
  markAllInAppNotificationsRead,
  markInAppNotificationRead,
  type InAppNotificationList,
} from "@/lib/inAppNotifications";


type NotificationBellProps = {
  allHref: string;
};


const emptyNotificationList:
  InAppNotificationList = {
    items: [],
    total: 0,
    unread_count: 0,
  };


export default function NotificationBell({
  allHref,
}: NotificationBellProps) {
  const pathname = usePathname();

  const [
    isOpen,
    setIsOpen,
  ] = useState(false);

  const [
    notificationList,
    setNotificationList,
  ] = useState<
    InAppNotificationList
  >(
    emptyNotificationList
  );

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState("");


  const refreshNotifications =
    useCallback(
      async () => {
        try {
          const result =
            await getInAppNotifications({
              limit: 5,
            });

          setNotificationList(
            result
          );

          setErrorMessage("");
        } catch (error) {
          console.error(
            "[IN_APP_NOTIFICATION_"
            + "LOAD_FAILED]",
            error
          );

          setErrorMessage(
            "알림을 불러오지 "
            + "못했습니다."
          );
        } finally {
          setIsLoading(false);
        }
      },
      []
    );


  useEffect(() => {
    void refreshNotifications();

    const intervalId =
      window.setInterval(
        () => {
          void refreshNotifications();
        },
        30_000
      );

    const handleFocus = () => {
      void refreshNotifications();
    };

    const handleUpdated = () => {
      void refreshNotifications();
    };

    window.addEventListener(
      "focus",
      handleFocus
    );

    window.addEventListener(
      IN_APP_NOTIFICATION_UPDATED_EVENT,
      handleUpdated
    );

    return () => {
      window.clearInterval(
        intervalId
      );

      window.removeEventListener(
        "focus",
        handleFocus
      );

      window.removeEventListener(
        IN_APP_NOTIFICATION_UPDATED_EVENT,
        handleUpdated
      );
    };
  }, [refreshNotifications]);


  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);


  async function handleRead(
    notificationId: string
  ) {
    setNotificationList(
      (previous) => ({
        ...previous,

        unread_count:
          Math.max(
            0,
            previous.unread_count
            - (
                previous.items.some(
                  (item) =>
                    item.id
                    === notificationId
                    && !item.is_read
                )
                  ? 1
                  : 0
              )
          ),

        items:
          previous.items.map(
            (item) =>
              item.id
              === notificationId
                ? {
                    ...item,
                    is_read: true,
                  }
                : item
          ),
      })
    );

    try {
      await (
        markInAppNotificationRead(
          notificationId
        )
      );
    } catch (error) {
      console.error(
        "[IN_APP_NOTIFICATION_"
        + "READ_FAILED]",
        error
      );

      void refreshNotifications();
    }
  }


  async function handleReadAll() {
    setNotificationList(
      (previous) => ({
        ...previous,
        unread_count: 0,

        items:
          previous.items.map(
            (item) => ({
              ...item,
              is_read: true,
            })
          ),
      })
    );

    try {
      await (
        markAllInAppNotificationsRead()
      );
    } catch (error) {
      console.error(
        "[IN_APP_NOTIFICATION_"
        + "READ_ALL_FAILED]",
        error
      );

      void refreshNotifications();
    }
  }


  return (
    <div className="relative">
      <button
        type="button"
        onClick={() =>
          setIsOpen(
            (previous) =>
              !previous
          )
        }
        className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#e0cfc0] bg-white text-slate-700 shadow-sm transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
        aria-label="알림 열기"
        aria-expanded={isOpen}
      >
        <svg
          className="h-[17px] w-[17px]"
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

        {notificationList
          .unread_count > 0 && (
          <span className="absolute -right-2 -top-2 min-w-6 rounded-full bg-[#b85c3d] px-1.5 py-0.5 text-xs font-bold text-white">
            {notificationList
              .unread_count > 99
              ? "99+"
              : notificationList
                  .unread_count}
          </span>
        )}
      </button>

      {isOpen && (
        <section className="absolute right-0 z-50 mt-3 w-[360px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-2xl">
          <header className="flex items-center justify-between border-b border-[#ead7c8] px-4 py-3">
            <div>
              <h2 className="font-bold text-slate-900">
                알림
              </h2>

              <p className="mt-1 text-xs text-slate-400">
                미확인{" "}
                {
                  notificationList
                    .unread_count
                }
                건
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                void handleReadAll()
              }
              disabled={
                notificationList
                  .unread_count === 0
              }
              className="rounded-lg border border-[#ead7c8] px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-40"
            >
              모두 읽음
            </button>
          </header>

          <div className="max-h-[420px] overflow-y-auto p-2">
            {isLoading ? (
              <p className="px-4 py-10 text-center text-sm text-slate-400">
                알림을 불러오는 중입니다.
              </p>
            ) : errorMessage ? (
              <p className="px-4 py-10 text-center text-sm text-red-500">
                {errorMessage}
              </p>
            ) : notificationList
                .items.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-slate-400">
                도착한 알림이 없습니다.
              </p>
            ) : (
              notificationList
                .items.map(
                  (notification) => (
                    <Link
                      key={
                        notification.id
                      }
                      href={
                        notification
                          .action_url
                      }
                      onClick={() => {
                        void handleRead(
                          notification.id
                        );

                        setIsOpen(false);
                      }}
                      className={
                        "block rounded-2xl "
                        + "px-3 py-3 "
                        + "transition "
                        + "hover:bg-[#fff6ef] "
                        + (
                          notification
                            .is_read
                            ? "opacity-70"
                            : "bg-[#fffaf6]"
                        )
                      }
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span
                          className={
                            "rounded-md border "
                            + "px-2 py-1 "
                            + "text-[11px] "
                            + "font-semibold "
                            + getNotificationCategoryClass(
                              notification
                                .category
                            )
                          }
                        >
                          {
                            getNotificationCategoryLabel(
                              notification
                                .category
                            )
                          }
                        </span>

                        <span className="text-xs text-slate-400">
                          {
                            formatInAppNotificationTime(
                              notification
                                .created_at
                            )
                          }
                        </span>
                      </div>

                      <p className="mt-2 line-clamp-2 text-sm font-bold text-slate-800">
                        {
                          notification
                            .title
                        }
                      </p>

                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                        {
                          notification
                            .description
                        }
                      </p>
                    </Link>
                  )
                )
            )}
          </div>

          <footer className="border-t border-[#ead7c8] p-3">
            <Link
              href={allHref}
              onClick={() =>
                setIsOpen(false)
              }
              className="flex w-full items-center justify-center rounded-xl bg-[#b85c3d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              메시지함 전체 보기
            </Link>
          </footer>
        </section>
      )}
    </div>
  );
}