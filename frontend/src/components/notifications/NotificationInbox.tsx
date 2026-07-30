"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  IN_APP_NOTIFICATION_UPDATED_EVENT,
  formatInAppNotificationTime,
  getInAppNotifications,
  getNotificationCategoryClass,
  getNotificationCategoryLabel,
  getNotificationPriorityLabel,
  markAllInAppNotificationsRead,
  markInAppNotificationRead,
  type InAppNotification,
  type InAppNotificationCategory,
  type InAppNotificationList,
  type InAppNotificationPriority,
} from "@/lib/inAppNotifications";


type NotificationInboxProps = {
  title: string;
  description: string;
  backHref: string;
  backLabel: string;
};


type NotificationFilter =
  | "ALL"
  | "UNREAD"
  | InAppNotificationCategory;


const notificationFilters: Array<{
  value: NotificationFilter;
  label: string;
}> = [
  {
    value: "ALL",
    label: "전체",
  },
  {
    value: "UNREAD",
    label: "미확인",
  },
  {
    value: "ASSIGNMENT",
    label: "배정",
  },
  {
    value: "AI_PLAN",
    label: "AI 계획",
  },
  {
    value: "CARE_RECORD",
    label: "케어 기록",
  },
  {
    value: "SYSTEM",
    label: "시스템",
  },
];


const emptyNotificationList:
  InAppNotificationList = {
    items: [],
    total: 0,
    unread_count: 0,
  };


const priorityClassMap: Record<
  InAppNotificationPriority,
  string
> = {
  HIGH:
    "border-red-200 bg-red-50 text-red-700",
  NORMAL:
    "border-slate-200 bg-slate-50 text-slate-600",
  LOW:
    "border-slate-200 bg-white text-slate-400",
};


export default function NotificationInbox({
  title,
  description,
  backHref,
  backLabel,
}: NotificationInboxProps) {
  const [
    notificationList,
    setNotificationList,
  ] = useState<InAppNotificationList>(
    emptyNotificationList
  );

  const [
    filter,
    setFilter,
  ] = useState<NotificationFilter>(
    "ALL"
  );

  const [
    query,
    setQuery,
  ] = useState("");

  const [
    selectedId,
    setSelectedId,
  ] = useState("");

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    isRefreshing,
    setIsRefreshing,
  ] = useState(false);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState("");


  const refreshNotifications =
    useCallback(
      async (
        showInitialLoading = false
      ) => {
        if (showInitialLoading) {
          setIsLoading(true);
        } else {
          setIsRefreshing(true);
        }

        try {
          const result =
            await getInAppNotifications({
              limit: 100,
            });

          setNotificationList(
            result
          );

          setSelectedId(
            (previousId) => {
              const previousStillExists =
                result.items.some(
                  (item) =>
                    item.id
                    === previousId
                );

              if (
                previousStillExists
              ) {
                return previousId;
              }

              return (
                result.items[0]?.id
                ?? ""
              );
            }
          );

          setErrorMessage("");
        } catch (error) {
          console.error(
            "[IN_APP_NOTIFICATION_"
            + "INBOX_LOAD_FAILED]",
            error
          );

          setErrorMessage(
            "알림을 불러오지 "
            + "못했습니다. 잠시 후 "
            + "다시 시도해 주세요."
          );
        } finally {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      },
      []
    );


  useEffect(() => {
    void refreshNotifications(true);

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

    const handleNotificationUpdated =
      () => {
        void refreshNotifications();
      };

    window.addEventListener(
      "focus",
      handleFocus
    );

    window.addEventListener(
      IN_APP_NOTIFICATION_UPDATED_EVENT,
      handleNotificationUpdated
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
        handleNotificationUpdated
      );
    };
  }, [refreshNotifications]);


  const notificationState =
    useMemo(
      () => {
        const normalizedQuery =
          query
            .trim()
            .toLowerCase();

        const filteredItems =
          notificationList.items.filter(
            (notification) => {
              const matchesFilter =
                filter === "ALL"
                  ? true
                  : filter
                      === "UNREAD"
                    ? !notification
                        .is_read
                    : notification
                        .category
                      === filter;

              const searchableText =
                [
                  notification.title,
                  notification.description,
                  getNotificationCategoryLabel(
                    notification.category
                  ),
                  getNotificationPriorityLabel(
                    notification.priority
                  ),
                ]
                  .join(" ")
                  .toLowerCase();

              const matchesQuery =
                normalizedQuery
                  ? searchableText.includes(
                      normalizedQuery
                    )
                  : true;

              return (
                matchesFilter
                && matchesQuery
              );
            }
          );

        const highPriorityCount =
          notificationList.items.filter(
            (notification) =>
              notification.priority
              === "HIGH"
          ).length;

        const todayCount =
          notificationList.items.filter(
            (notification) =>
              isToday(
                notification.created_at
              )
          ).length;

        return {
          filteredItems,
          highPriorityCount,
          todayCount,
        };
      },
      [
        filter,
        notificationList.items,
        query,
      ]
    );


  const selectedNotification =
    notificationState
      .filteredItems.find(
        (notification) =>
          notification.id
          === selectedId
      )
    ?? notificationState
      .filteredItems[0];


  async function handleRead(
    notificationId: string
  ) {
    let shouldUpdate = false;

    setNotificationList(
      (previous) => {
        const target =
          previous.items.find(
            (item) =>
              item.id
              === notificationId
          );

        if (
          target === undefined
          || target.is_read
        ) {
          return previous;
        }

        shouldUpdate = true;

        return {
          ...previous,

          unread_count:
            Math.max(
              0,
              previous.unread_count - 1
            ),

          items:
            previous.items.map(
              (item) =>
                item.id
                === notificationId
                  ? {
                      ...item,
                      is_read: true,
                      read_at:
                        new Date()
                          .toISOString(),
                    }
                  : item
            ),
        };
      }
    );

    if (!shouldUpdate) {
      return;
    }

    try {
      await markInAppNotificationRead(
        notificationId
      );
    } catch (error) {
      console.error(
        "[IN_APP_NOTIFICATION_"
        + "INBOX_READ_FAILED]",
        error
      );

      setErrorMessage(
        "읽음 상태를 저장하지 "
        + "못했습니다."
      );

      void refreshNotifications();
    }
  }


  async function handleReadAll() {
    if (
      notificationList.unread_count
      === 0
    ) {
      return;
    }

    const readAt =
      new Date().toISOString();

    setNotificationList(
      (previous) => ({
        ...previous,
        unread_count: 0,

        items:
          previous.items.map(
            (item) => ({
              ...item,
              is_read: true,
              read_at:
                item.read_at
                ?? readAt,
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
        + "INBOX_READ_ALL_FAILED]",
        error
      );

      setErrorMessage(
        "전체 읽음 상태를 "
        + "저장하지 못했습니다."
      );

      void refreshNotifications();
    }
  }


  async function handleSelect(
    notification:
      InAppNotification
  ) {
    setSelectedId(
      notification.id
    );

    if (
      !notification.is_read
    ) {
      await handleRead(
        notification.id
      );
    }
  }


  return (
    <div className="space-y-5">
      <header className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#0f3d2e]">
              메시지함
            </h1>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              {title}
            </p>

            <p className="mt-1 text-xs leading-5 text-slate-400">
              {description}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                void refreshNotifications()
              }
              disabled={isRefreshing}
              className="rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isRefreshing
                ? "새로고침 중"
                : "새로고침"}
            </button>

            <button
              type="button"
              onClick={() =>
                void handleReadAll()
              }
              disabled={
                notificationList
                  .unread_count === 0
              }
              className="rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-40"
            >
              모두 읽음 처리
            </button>

            <Link
              href={backHref}
              className="rounded-xl bg-[#b85c3d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              {backLabel}
            </Link>
          </div>
        </div>
      </header>

      {errorMessage && (
        <section className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
          <p>
            {errorMessage}
          </p>

          <button
            type="button"
            onClick={() =>
              void refreshNotifications()
            }
            className="shrink-0 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700"
          >
            다시 시도
          </button>
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="전체 알림"
          value={
            `${notificationList.total}건`
          }
        />

        <SummaryCard
          label="미확인"
          value={
            `${notificationList.unread_count}건`
          }
          accent="text-[#b85c3d]"
        />

        <SummaryCard
          label="중요 알림"
          value={
            `${
              notificationState
                .highPriorityCount
            }건`
          }
          accent="text-red-600"
        />

        <SummaryCard
          label="오늘 발생"
          value={
            `${
              notificationState
                .todayCount
            }건`
          }
          accent="text-emerald-600"
        />
      </section>

      <section className="rounded-3xl border border-[#ead7c8] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap gap-2">
            {notificationFilters.map(
              (item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() =>
                    setFilter(
                      item.value
                    )
                  }
                  className={
                    "rounded-xl border "
                    + "px-4 py-2 "
                    + "text-sm font-semibold "
                    + "transition "
                    + (
                      filter
                      === item.value
                        ? "border-[#b85c3d] "
                          + "bg-[#b85c3d] "
                          + "text-white"
                        : "border-[#ead7c8] "
                          + "bg-white "
                          + "text-slate-600 "
                          + "hover:border-[#b85c3d] "
                          + "hover:text-[#b85c3d]"
                    )
                  }
                >
                  {item.label}
                </button>
              )
            )}
          </div>

          <input
            value={query}
            onChange={(event) =>
              setQuery(
                event.target.value
              )
            }
            placeholder="알림 제목이나 내용으로 검색"
            className="w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20 xl:max-w-md"
          />
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <header className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
            <div>
              <h2 className="font-bold text-slate-800">
                알림 목록
              </h2>

              <p className="mt-1 text-xs text-slate-400">
                조건에 맞는 알림{" "}
                {
                  notificationState
                    .filteredItems
                    .length
                }
                건
              </p>
            </div>

            {notificationList
              .unread_count > 0 && (
              <span className="rounded-full bg-[#fff0e7] px-3 py-1 text-xs font-bold text-[#b85c3d]">
                미확인{" "}
                {
                  notificationList
                    .unread_count
                }
                건
              </span>
            )}
          </header>

          {isLoading ? (
            <div className="py-20 text-center">
              <p className="text-sm text-slate-400">
                알림을 불러오는 중입니다.
              </p>
            </div>
          ) : notificationState
              .filteredItems
              .length === 0 ? (
            <div className="py-16 text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-slate-100 text-4xl text-slate-300">
                ▱
              </div>

              <p className="mt-5 text-sm text-slate-500">
                조건에 맞는 알림이
                없습니다.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#f0e2d6]">
              {notificationState
                .filteredItems
                .map(
                  (notification) => (
                    <button
                      key={
                        notification.id
                      }
                      type="button"
                      onClick={() => {
                        void handleSelect(
                          notification
                        );
                      }}
                      className={
                        "w-full px-5 py-4 "
                        + "text-left transition "
                        + "hover:bg-[#fff6ef] "
                        + (
                          selectedNotification
                            ?.id
                          === notification.id
                            ? "bg-[#fff8f2]"
                            : notification
                                .is_read
                              ? "bg-white"
                              : "bg-[#fffdfb]"
                        )
                      }
                    >
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {!notification
                              .is_read && (
                              <span className="h-2.5 w-2.5 rounded-full bg-[#b85c3d]" />
                            )}

                            <span
                              className={
                                "rounded-md "
                                + "border "
                                + "px-2 py-1 "
                                + "text-xs "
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

                            <span
                              className={
                                "rounded-md "
                                + "border "
                                + "px-2 py-1 "
                                + "text-xs "
                                + "font-semibold "
                                + priorityClassMap[
                                  notification
                                    .priority
                                ]
                              }
                            >
                              {
                                getNotificationPriorityLabel(
                                  notification
                                    .priority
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

                          <h3 className="mt-3 font-bold text-slate-900">
                            {
                              notification
                                .title
                            }
                          </h3>

                          <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
                            {
                              notification
                                .description
                            }
                          </p>
                        </div>

                        <span
                          className={
                            "shrink-0 "
                            + "rounded-full "
                            + "px-3 py-1 "
                            + "text-xs "
                            + "font-semibold "
                            + (
                              notification
                                .is_read
                                ? "bg-slate-100 "
                                  + "text-slate-400"
                                : "bg-[#fff0e7] "
                                  + "text-[#b85c3d]"
                            )
                          }
                        >
                          {notification
                            .is_read
                            ? "읽음"
                            : "미확인"}
                        </span>
                      </div>
                    </button>
                  )
                )}
            </div>
          )}
        </div>

        <NotificationDetail
          notification={
            selectedNotification
          }
          onRead={handleRead}
        />
      </section>
    </div>
  );
}


function SummaryCard({
  label,
  value,
  accent = "text-slate-900",
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-400">
        {label}
      </p>

      <p
        className={
          `mt-3 text-2xl font-bold ${accent}`
        }
      >
        {value}
      </p>
    </article>
  );
}


function NotificationDetail({
  notification,
  onRead,
}: {
  notification:
    InAppNotification | undefined;

  onRead:
    (
      notificationId: string
    ) => Promise<void>;
}) {
  if (!notification) {
    return (
      <aside className="h-fit rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-500">
          알림을 선택해 주세요.
        </p>
      </aside>
    );
  }

  return (
    <aside className="h-fit rounded-3xl border border-[#ead7c8] bg-white shadow-sm xl:sticky xl:top-8">
      <header className="border-b border-[#ead7c8] p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={
              "rounded-md border "
              + "px-2 py-1 "
              + "text-xs font-semibold "
              + getNotificationCategoryClass(
                notification.category
              )
            }
          >
            {
              getNotificationCategoryLabel(
                notification.category
              )
            }
          </span>

          <span
            className={
              "rounded-md border "
              + "px-2 py-1 "
              + "text-xs font-semibold "
              + priorityClassMap[
                notification.priority
              ]
            }
          >
            {
              getNotificationPriorityLabel(
                notification.priority
              )
            }
          </span>

          <span
            className={
              "rounded-md px-2 py-1 "
              + "text-xs font-semibold "
              + (
                notification.is_read
                  ? "bg-slate-100 "
                    + "text-slate-400"
                  : "bg-[#fff0e7] "
                    + "text-[#b85c3d]"
              )
            }
          >
            {notification.is_read
              ? "읽음"
              : "미확인"}
          </span>
        </div>

        <h2 className="mt-4 text-lg font-bold leading-7 text-slate-900">
          {notification.title}
        </h2>

        <p className="mt-2 text-xs text-slate-400">
          {
            formatInAppNotificationTime(
              notification.created_at
            )
          }
        </p>
      </header>

      <div className="space-y-5 p-5">
        <p className="text-sm leading-7 text-slate-600">
          {notification.description}
        </p>

        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-[#fffaf6] p-3">
            <dt className="text-xs text-slate-400">
              알림 분류
            </dt>

            <dd className="mt-1 font-bold text-slate-800">
              {
                getNotificationCategoryLabel(
                  notification.category
                )
              }
            </dd>
          </div>

          <div className="rounded-2xl bg-[#fffaf6] p-3">
            <dt className="text-xs text-slate-400">
              중요도
            </dt>

            <dd className="mt-1 font-bold text-slate-800">
              {
                getNotificationPriorityLabel(
                  notification.priority
                )
              }
            </dd>
          </div>
        </dl>

        <div className="rounded-2xl border border-[#ead7c8] bg-[#fffdfb] p-4">
          <p className="text-xs font-semibold text-slate-400">
            알림 상태
          </p>

          <p className="mt-2 text-sm font-semibold text-slate-700">
            {notification.is_read
              ? "확인한 알림입니다."
              : "아직 확인하지 않은 알림입니다."}
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              void onRead(
                notification.id
              );
            }}
            disabled={
              notification.is_read
            }
            className="flex-1 rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {notification.is_read
              ? "읽음 처리 완료"
              : "읽음 처리"}
          </button>

          <Link
            href={
              notification.action_url
            }
            onClick={() => {
              if (
                !notification.is_read
              ) {
                void onRead(
                  notification.id
                );
              }
            }}
            className="flex-1 rounded-xl bg-[#b85c3d] px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#a64f34]"
          >
            관련 화면 열기
          </Link>
        </div>
      </div>
    </aside>
  );
}


function isToday(
  value: string
) {
  const date = new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return false;
  }

  const today = new Date();

  return (
    date.getFullYear()
      === today.getFullYear()
    && date.getMonth()
      === today.getMonth()
    && date.getDate()
      === today.getDate()
  );
}