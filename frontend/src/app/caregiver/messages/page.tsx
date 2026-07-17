"use client";

import { useEffect, useMemo, useState } from "react";

type Message = {
  id: string;
  category: string;
  title: string;
  description: string;
  time: string;
  caregiverId?: string;
  source?: string;
};

const caregiverNotificationStorageKey = "careadvisor:caregiver:messages:v1";

const defaultMessages: Message[] = [
  {
    id: "message-1",
    category: "일정",
    title: "오늘 09:00 송영수 환자 방문 일정이 있습니다.",
    description: "방문 전 특이사항과 보호자 공유 메모를 확인해 주세요.",
    time: "오늘 08:10",
  },
  {
    id: "message-2",
    category: "기록",
    title: "장성민 환자 돌봄 기록 작성이 필요합니다.",
    description: "방문 완료 후 식사, 복약, 안전 확인 내용을 기록해 주세요.",
    time: "오늘 16:00",
  },
  {
    id: "message-3",
    category: "시스템",
    title: "이번 주 근무시간은 32시간으로 집계되었습니다.",
    description: "정산 내역은 추후 청구/정산 페이지와 연동됩니다.",
    time: "어제 18:20",
  },
];

export default function CaregiverMessagesPage() {
  const [adminMessages, setAdminMessages] = useState<Message[]>([]);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(caregiverNotificationStorageKey);
      if (!stored) {
        return;
      }

      const parsed = JSON.parse(stored) as Message[];
      if (Array.isArray(parsed)) {
        setAdminMessages(parsed);
      }
    } catch {
      setAdminMessages([]);
    }
  }, []);

  const messages = useMemo(() => [...adminMessages, ...defaultMessages], [adminMessages]);

  return (
    <>
      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2">
          <span className="text-2xl text-[#b85c3d]">☵</span>
          <h1 className="text-2xl font-bold text-blue-900">메시지함</h1>
        </div>
        <p className="mt-2 text-sm text-slate-500">
          일정, 기록, 보호자 공유 요청, 관리자 수정 알림을 확인합니다.
        </p>
      </header>

      <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="divide-y divide-[#f0e2d6]">
          {messages.map((message) => (
            <article key={message.id} className="p-5 transition hover:bg-[#fffaf6]">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-[#ead7c8] bg-[#fffaf6] px-2 py-1 text-xs font-semibold text-[#b85c3d]">
                      {message.category}
                    </span>
                    {message.source && (
                      <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
                        {message.source}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-3 font-bold text-slate-900">{message.title}</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-500">{message.description}</p>
                </div>
                <span className="shrink-0 text-xs font-semibold text-slate-400">{message.time}</span>
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
