"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  GUARDIAN_NOTIFICATION_UPDATED_EVENT,
  formatNotificationTime,
  getCategoryClassName,
  getPriorityClassName,
  guardianNotifications,
  readGuardianNotificationReadIds,
  saveGuardianNotificationReadIds,
  type GuardianNotification,
  type GuardianNotificationCategory,
} from "../_lib/guardianNotifications";

type FilterType = "전체" | "미확인" | GuardianNotificationCategory;

const filters: FilterType[] = [
  "전체",
  "미확인",
  "배정",
  "AI 계획",
  "청구",
  "케어 기록",
  "시니어케어",
  "시스템",
];

export default function GuardianMessagesPage() {
  const [readIds, setReadIds] = useState<string[]>([]);
  const [filter, setFilter] = useState<FilterType>("전체");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(guardianNotifications[0]?.id ?? "");

  useEffect(() => {
    const syncReadIds = () => setReadIds(readGuardianNotificationReadIds());
    syncReadIds();

    window.addEventListener("storage", syncReadIds);
    window.addEventListener(GUARDIAN_NOTIFICATION_UPDATED_EVENT, syncReadIds);

    return () => {
      window.removeEventListener("storage", syncReadIds);
      window.removeEventListener(GUARDIAN_NOTIFICATION_UPDATED_EVENT, syncReadIds);
    };
  }, []);

  const notificationState = useMemo(() => {
    const readIdSet = new Set(readIds);
    const items = guardianNotifications.map((notification) => ({
      ...notification,
      isRead: notification.read || readIdSet.has(notification.id),
    }));

    const normalizedQuery = query.trim().toLowerCase();
    const filteredItems = items.filter((notification) => {
      const matchesFilter =
        filter === "전체"
          ? true
          : filter === "미확인"
            ? !notification.isRead
            : notification.category === filter;

      const matchesQuery =
        !normalizedQuery ||
        [
          notification.title,
          notification.description,
          notification.actor,
          notification.targetName,
          notification.category,
          notification.priority,
          ...notification.tags,
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery);

      return matchesFilter && matchesQuery;
    });

    return {
      items,
      filteredItems,
      unreadCount: items.filter((notification) => !notification.isRead).length,
      highPriorityCount: items.filter((notification) => notification.priority === "높음").length,
      todayCount: items.filter((notification) => notification.createdAt.startsWith("2026-07-09")).length,
    };
  }, [filter, query, readIds]);

  const selectedNotification =
    notificationState.items.find((notification) => notification.id === selectedId) ??
    notificationState.filteredItems[0] ??
    notificationState.items[0];

  function markRead(notificationId: string) {
    saveGuardianNotificationReadIds([...readIds, notificationId]);
  }

  function markAllRead() {
    saveGuardianNotificationReadIds(
      guardianNotifications.map((notification) => notification.id)
    );
  }

  function handleSelect(notification: GuardianNotification & { isRead: boolean }) {
    setSelectedId(notification.id);
    markRead(notification.id);
  }

  return (
    <div className="space-y-5">
      <header className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#0f3d2e]">☵ 메시지함</h1>
            <p className="mt-2 text-sm text-slate-500">
              배정 수락, AI 돌봄 계획 승인, 청구서 생성, 케어 기록 등록 같은 보호자 알림을 한곳에서 확인합니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={markAllRead}
              className="rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              모두 읽음 처리
            </button>
            <Link
              href="/guardian"
              className="rounded-xl bg-[#b85c3d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              대시보드로 이동
            </Link>
          </div>
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="전체 알림" value={`${notificationState.items.length}건`} />
        <SummaryCard label="미확인" value={`${notificationState.unreadCount}건`} accent="text-[#b85c3d]" />
        <SummaryCard label="중요 알림" value={`${notificationState.highPriorityCount}건`} accent="text-red-600" />
        <SummaryCard label="오늘 발생" value={`${notificationState.todayCount}건`} accent="text-emerald-600" />
      </section>

      <section className="rounded-3xl border border-[#ead7c8] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap gap-2">
            {filters.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                className={`rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                  filter === item
                    ? "border-[#b85c3d] bg-[#b85c3d] text-white"
                    : "border-[#ead7c8] bg-white text-slate-600 hover:border-[#b85c3d] hover:text-[#b85c3d]"
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="환자명, 간병인, 승인, 청구 등으로 검색"
            className="w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20 xl:max-w-md"
          />
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <header className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
            <div>
              <h2 className="font-bold text-slate-800">알림 목록</h2>
              <p className="mt-1 text-xs text-slate-400">
                조건에 맞는 알림 {notificationState.filteredItems.length}건
              </p>
            </div>
          </header>

          {notificationState.filteredItems.length === 0 ? (
            <div className="py-16 text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-slate-100 text-4xl text-slate-300">
                ▱
              </div>
              <p className="mt-5 text-sm text-slate-500">조건에 맞는 알림이 없습니다.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#f0e2d6]">
              {notificationState.filteredItems.map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => handleSelect(notification)}
                  className={`w-full px-5 py-4 text-left transition hover:bg-[#fff6ef] ${
                    selectedNotification?.id === notification.id ? "bg-[#fff8f2]" : "bg-white"
                  }`}
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!notification.isRead && (
                          <span className="h-2.5 w-2.5 rounded-full bg-[#b85c3d]" />
                        )}
                        <span
                          className={`rounded-md border px-2 py-1 text-xs font-semibold ${getCategoryClassName(
                            notification.category
                          )}`}
                        >
                          {notification.category}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-1 text-xs font-semibold ${getPriorityClassName(
                            notification.priority
                          )}`}
                        >
                          {notification.priority}
                        </span>
                        <span className="text-xs text-slate-400">
                          {formatNotificationTime(notification.createdAt)}
                        </span>
                      </div>
                      <h3 className="mt-3 font-bold text-slate-900">{notification.title}</h3>
                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
                        {notification.description}
                      </p>
                    </div>
                    <div className="shrink-0 text-xs text-slate-400">
                      <p>발신: {notification.actor}</p>
                      <p className="mt-1">대상: {notification.targetName}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <NotificationDetail notification={selectedNotification} onRead={markRead} />
      </section>
    </div>
  );
}

function SummaryCard({ label, value, accent = "text-slate-900" }: { label: string; value: string; accent?: string }) {
  return (
    <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-400">{label}</p>
      <p className={`mt-3 text-2xl font-bold ${accent}`}>{value}</p>
    </article>
  );
}

function NotificationDetail({ notification, onRead }: { notification: (GuardianNotification & { isRead?: boolean }) | undefined; onRead: (notificationId: string) => void }) {
  if (!notification) {
    return (
      <aside className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-500">알림을 선택해 주세요.</p>
      </aside>
    );
  }

  return (
    <aside className="h-fit rounded-3xl border border-[#ead7c8] bg-white shadow-sm xl:sticky xl:top-24">
      <header className="border-b border-[#ead7c8] p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-md border px-2 py-1 text-xs font-semibold ${getCategoryClassName(
              notification.category
            )}`}
          >
            {notification.category}
          </span>
          <span
            className={`rounded-md border px-2 py-1 text-xs font-semibold ${getPriorityClassName(
              notification.priority
            )}`}
          >
            {notification.priority}
          </span>
        </div>
        <h2 className="mt-4 text-lg font-bold leading-7 text-slate-900">{notification.title}</h2>
        <p className="mt-2 text-xs text-slate-400">
          {formatNotificationTime(notification.createdAt)} · {notification.actor}
        </p>
      </header>

      <div className="space-y-5 p-5">
        <p className="text-sm leading-7 text-slate-600">{notification.description}</p>

        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-[#fffaf6] p-3">
            <dt className="text-xs text-slate-400">대상 환자/계정</dt>
            <dd className="mt-1 font-bold text-slate-800">{notification.targetName}</dd>
          </div>
          <div className="rounded-2xl bg-[#fffaf6] p-3">
            <dt className="text-xs text-slate-400">발신자</dt>
            <dd className="mt-1 font-bold text-slate-800">{notification.actor}</dd>
          </div>
        </dl>

        <div>
          <p className="mb-2 text-xs font-semibold text-slate-400">태그</p>
          <div className="flex flex-wrap gap-2">
            {notification.tags.map((tag) => (
              <span key={tag} className="rounded-md border border-[#ead7c8] bg-white px-2 py-1 text-xs text-slate-500">
                #{tag}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#738178] p-4 text-white">
          <p className="text-sm font-bold">연동 예정</p>
          <p className="mt-2 text-xs leading-5 text-white/80">
            추후 DB와 연동하면 배정 상태 변경, AI 계획 승인, 청구서 생성, 케어 기록 등록 시 서버 이벤트를 받아 자동 알림으로 저장할 수 있습니다.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => onRead(notification.id)}
            className="flex-1 rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
          >
            읽음 처리
          </button>
          <Link
            href={notification.href}
            onClick={() => onRead(notification.id)}
            className="flex-1 rounded-xl bg-[#b85c3d] px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#a64f34]"
          >
            {notification.actionLabel}
          </Link>
        </div>
      </div>
    </aside>
  );
}
