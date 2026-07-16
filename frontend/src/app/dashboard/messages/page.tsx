"use client";

import { useEffect, useMemo, useState } from "react";

type MessageCategory =
  | "all"
  | "billing"
  | "ai-schedule"
  | "matching"
  | "care-record"
  | "health-result"
  | "system";

type MessagePriority = "높음" | "보통" | "낮음";
type MessageStatus = "unread" | "read";

type AdminMessage = {
  id: string;
  category: Exclude<MessageCategory, "all">;
  title: string;
  summary: string;
  body: string;
  targetLabel: string;
  actorLabel: string;
  createdAt: string;
  status: MessageStatus;
  priority: MessagePriority;
  actionLabel?: string;
  actionPath?: string;
};

const storageKey = "careadvisor:admin:messages:read-ids:v1";

const categories: {
  id: MessageCategory;
  label: string;
  description: string;
  icon: string;
}[] = [
  { id: "all", label: "전체", description: "모든 관리자 알림", icon: "▦" },
  { id: "billing", label: "청구", description: "청구서 생성·결제·연체", icon: "₩" },
  { id: "ai-schedule", label: "AI 스케줄 요청", description: "보호자 AI 계획 요청·승인 흐름", icon: "AI" },
  { id: "matching", label: "보호자-간병인 매칭", description: "배정 요청·수락·거절", icon: "↔" },
  { id: "care-record", label: "돌봄 기록", description: "간병인 기록 작성·관리자 수정 알림", icon: "▤" },
  { id: "health-result", label: "시니어 건강 결과", description: "건강 테스트 결과 등록", icon: "♡" },
  { id: "system", label: "시스템", description: "공지·운영 알림", icon: "i" },
];

const initialMessages: AdminMessage[] = [
  {
    id: "msg-billing-001",
    category: "billing",
    title: "청구서 생성 대기",
    summary: "송영수 환자 7월 2주차 돌봄 배정에 대한 청구서 생성이 필요합니다.",
    body: "간병인 권수진의 돌봄 기록이 제출되었고, 체크아웃 완료 상태입니다. 관리자 청구 페이지에서 배정 기반 청구서를 생성할 수 있습니다.",
    targetLabel: "송영수 · 보호자 강영우",
    actorLabel: "시스템 자동 알림",
    createdAt: "2026.07.16 10:24",
    status: "unread",
    priority: "높음",
    actionLabel: "청구 확인",
    actionPath: "/dashboard/billing",
  },
  {
    id: "msg-ai-001",
    category: "ai-schedule",
    title: "보호자 AI 케어 스케줄 승인 요청",
    summary: "박인호 보호자가 새 AI 돌봄 계획서 승인을 요청했습니다.",
    body: "보호자가 환자 상태 변경 내용을 반영해 AI 케어 스케줄을 새로 생성했습니다. 관리자 승인 또는 반려 처리가 필요합니다.",
    targetLabel: "박인호 · 보호자 홍수호",
    actorLabel: "보호자 요청",
    createdAt: "2026.07.16 09:50",
    status: "unread",
    priority: "높음",
    actionLabel: "AI 승인으로 이동",
    actionPath: "/dashboard/ai-approvals",
  },
  {
    id: "msg-matching-001",
    category: "matching",
    title: "간병인 배정 요청 수락",
    summary: "권수진 간병인이 송영수 환자 배정 요청을 수락했습니다.",
    body: "보호자-간병인 매칭 요청이 수락되었습니다. 스케줄 생성 및 첫 방문 체크인 상태를 확인하세요.",
    targetLabel: "송영수 · 간병인 권수진",
    actorLabel: "간병인 응답",
    createdAt: "2026.07.16 09:12",
    status: "read",
    priority: "보통",
    actionLabel: "배정 관리",
    actionPath: "/dashboard/assignments",
  },
  {
    id: "msg-matching-002",
    category: "matching",
    title: "신규 매칭 요청 등록",
    summary: "황희수 환자에게 한옥자 간병인 배정 요청이 등록되었습니다.",
    body: "보호자가 새 매칭을 요청했습니다. 간병인 응답 전까지 요청 상태로 유지됩니다.",
    targetLabel: "황희수 · 보호자 홍수진",
    actorLabel: "보호자 요청",
    createdAt: "2026.07.16 08:40",
    status: "unread",
    priority: "보통",
    actionLabel: "케어기버 배정",
    actionPath: "/dashboard/caregiver-matching",
  },
  {
    id: "msg-care-record-001",
    category: "care-record",
    title: "돌봄 기록 수정 알림 전송 완료",
    summary: "관리자 수정사항이 권수진 간병인에게 알림으로 전송되었습니다.",
    body: "송영수 환자 돌봄 기록의 인수인계 메모가 수정되었고, 해당 수정 알림이 간병인에게 전송되었습니다.",
    targetLabel: "송영수 · 간병인 권수진",
    actorLabel: "관리자 수정",
    createdAt: "2026.07.16 08:15",
    status: "read",
    priority: "낮음",
    actionLabel: "돌봄 기록 보기",
    actionPath: "/dashboard/care-records",
  },
  {
    id: "msg-health-001",
    category: "health-result",
    title: "시니어 건강 테스트 결과 등록",
    summary: "박현진 환자의 Go / No-Go 검사 결과가 등록되었습니다.",
    body: "보호자 페이지에서 진행한 시니어 건강 테스트 결과가 저장되었습니다. 관리자 결과 조회 페이지에서 검사별 이력을 확인할 수 있습니다.",
    targetLabel: "박현진 · 보호자 홍수진",
    actorLabel: "보호자 제출",
    createdAt: "2026.07.15 17:42",
    status: "unread",
    priority: "보통",
    actionLabel: "결과 확인",
    actionPath: "/dashboard/health-results",
  },
  {
    id: "msg-billing-002",
    category: "billing",
    title: "결제 확인 완료",
    summary: "강수진 보호자의 7월 1주차 청구 결제가 확인되었습니다.",
    body: "청구서 결제 상태가 결제 완료로 변경되었습니다. 매출 현황에 해당 수수료가 반영됩니다.",
    targetLabel: "강수진 · 보호자 계정",
    actorLabel: "결제 시스템",
    createdAt: "2026.07.15 14:05",
    status: "read",
    priority: "낮음",
    actionLabel: "매출 확인",
    actionPath: "/dashboard/revenue",
  },
  {
    id: "msg-system-001",
    category: "system",
    title: "운영 공지 초안 필요",
    summary: "이번 주 플랫폼 점검 공지를 보호자와 간병인에게 발송해야 합니다.",
    body: "관리자 메시지함은 현재 mock 기반입니다. 추후 공지 발송 API와 연결하면 이 항목에서 전체/보호자/간병인 대상 공지를 발송할 수 있습니다.",
    targetLabel: "전체 사용자",
    actorLabel: "운영 관리",
    createdAt: "2026.07.15 09:00",
    status: "unread",
    priority: "보통",
  },
];

const priorityClassName: Record<MessagePriority, string> = {
  높음: "border-red-200 bg-red-50 text-red-600",
  보통: "border-blue-200 bg-blue-50 text-blue-700",
  낮음: "border-slate-200 bg-slate-50 text-slate-600",
};

export default function AdminMessagesPage() {
  const [selectedCategory, setSelectedCategory] = useState<MessageCategory>("all");
  const [searchText, setSearchText] = useState("");
  const [readIds, setReadIds] = useState<string[]>([]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    try {
      const stored = window.localStorage.getItem(storageKey);
      const parsed = stored ? JSON.parse(stored) : [];

      if (Array.isArray(parsed)) {
        setReadIds(parsed.filter((id) => typeof id === "string"));
      }
    } catch {
      setReadIds([]);
    }
  }, []);

  const messages = useMemo(() => {
    return initialMessages.map((message) => ({
      ...message,
      status: readIds.includes(message.id) ? "read" as const : message.status,
    }));
  }, [readIds]);

  const filteredMessages = useMemo(() => {
    const normalizedSearch = searchText.trim().toLowerCase();

    return messages.filter((message) => {
      const categoryMatched = selectedCategory === "all" || message.category === selectedCategory;
      const searchMatched =
        !normalizedSearch ||
        [message.title, message.summary, message.body, message.targetLabel, message.actorLabel]
          .join(" ")
          .toLowerCase()
          .includes(normalizedSearch);

      return categoryMatched && searchMatched;
    });
  }, [messages, searchText, selectedCategory]);

  const unreadCount = messages.filter((message) => message.status === "unread").length;
  const selectedCategoryLabel = categories.find((category) => category.id === selectedCategory)?.label ?? "전체";

  function markAsRead(messageId: string) {
    const nextReadIds = Array.from(new Set([...readIds, messageId]));
    setReadIds(nextReadIds);
    persistReadIds(nextReadIds);
  }

  function markAllAsRead() {
    const nextReadIds = Array.from(new Set([...readIds, ...filteredMessages.map((message) => message.id)]));
    setReadIds(nextReadIds);
    persistReadIds(nextReadIds);
  }

  return (
    <>
      <section className="mb-5 rounded-2xl border border-blue-300 bg-blue-50 px-5 py-3 text-sm font-semibold text-slate-700">
        <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1f3b2d] text-xs text-white">i</span>
        관리자 뷰 · 청구, AI 스케줄 요청, 보호자-간병인 매칭, 돌봄 기록 등 플랫폼 주요 알림을 분류해 확인합니다.
      </section>

      <header className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">메시지함</h1>
          <p className="mt-2 text-sm text-slate-500">
            보호자·간병인·시스템에서 발생한 알림을 카테고리별로 확인합니다.
          </p>
        </div>
        <button
          type="button"
          onClick={markAllAsRead}
          className="w-fit rounded-xl border border-[#ead7c8] bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
        >
          현재 목록 모두 읽음
        </button>
      </header>

      <section className="grid gap-5 xl:grid-cols-[280px_1fr]">
        <aside className="rounded-3xl border border-[#ead7c8] bg-white p-3 shadow-sm">
          <div className="border-b border-[#ead7c8] px-3 py-3">
            <p className="text-sm font-bold text-slate-900">알림 분류</p>
            <p className="mt-1 text-xs text-slate-400">읽지 않은 알림 {unreadCount}건</p>
          </div>

          <nav className="mt-3 space-y-2">
            {categories.map((category) => {
              const categoryMessages = messages.filter(
                (message) => category.id === "all" || message.category === category.id
              );
              const categoryUnreadCount = categoryMessages.filter((message) => message.status === "unread").length;
              const isActive = selectedCategory === category.id;

              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setSelectedCategory(category.id)}
                  className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                    isActive
                      ? "border-[#b85c3d] bg-[#fff1e8]"
                      : "border-transparent bg-white hover:border-[#ead7c8] hover:bg-[#fffaf6]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f7f3eb] text-sm font-black text-[#b85c3d]">
                        {category.icon}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-800">{category.label}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-400">{category.description}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-[#ead7c8] bg-white px-2 py-0.5 text-xs font-bold text-slate-500">
                      {categoryMessages.length}
                    </span>
                  </div>
                  {categoryUnreadCount > 0 && (
                    <p className="mt-2 text-xs font-semibold text-[#b85c3d]">읽지 않음 {categoryUnreadCount}건</p>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="border-b border-[#ead7c8] p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{selectedCategoryLabel} 알림</h2>
                <p className="mt-1 text-sm text-slate-500">총 {filteredMessages.length}건</p>
              </div>
              <input
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="제목, 환자, 보호자, 간병인으로 검색"
                className="w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20 lg:max-w-md"
              />
            </div>
          </div>

          <div className="divide-y divide-[#ead7c8]">
            {filteredMessages.length === 0 ? (
              <div className="px-5 py-16 text-center text-sm text-slate-400">조건에 맞는 알림이 없습니다.</div>
            ) : (
              filteredMessages.map((message) => (
                <article
                  key={message.id}
                  className={`px-5 py-5 transition hover:bg-[#fffaf6] ${message.status === "unread" ? "bg-white" : "bg-slate-50/50"}`}
                >
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {message.status === "unread" && <span className="h-2.5 w-2.5 rounded-full bg-[#b85c3d]" />}
                        <span className={`rounded-md border px-2 py-1 text-xs font-bold ${priorityClassName[message.priority]}`}>
                          {message.priority}
                        </span>
                        <span className="rounded-md border border-[#ead7c8] bg-[#fffaf6] px-2 py-1 text-xs font-bold text-slate-500">
                          {categories.find((category) => category.id === message.category)?.label}
                        </span>
                        <span className="text-xs font-semibold text-slate-400">{message.createdAt}</span>
                      </div>

                      <h3 className="mt-3 text-base font-bold text-slate-900">{message.title}</h3>
                      <p className="mt-2 text-sm font-semibold text-slate-600">{message.summary}</p>
                      <p className="mt-2 text-sm leading-6 text-slate-500">{message.body}</p>

                      <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                        <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-blue-700">
                          대상 {message.targetLabel}
                        </span>
                        <span className="rounded-full border border-[#ead7c8] bg-white px-3 py-1 text-slate-500">
                          발생 {message.actorLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2 xl:flex-col xl:items-end">
                      {message.actionPath && message.actionLabel && (
                        <a
                          href={message.actionPath}
                          className="rounded-xl bg-[#b85c3d] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
                        >
                          {message.actionLabel}
                        </a>
                      )}
                      {message.status === "unread" ? (
                        <button
                          type="button"
                          onClick={() => markAsRead(message.id)}
                          className="rounded-xl border border-[#ead7c8] bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                        >
                          읽음 처리
                        </button>
                      ) : (
                        <span className="rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm font-semibold text-green-700">
                          읽음
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      </section>
    </>
  );
}

function persistReadIds(readIds: string[]) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(storageKey, JSON.stringify(readIds));
}
