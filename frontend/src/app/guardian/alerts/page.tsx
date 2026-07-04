"use client";

import { useState } from "react";
import { alerts as initialAlerts, type GuardianAlert } from "../_data/mock";

export default function GuardianAlertsPage() {
  const [alerts, setAlerts] = useState<GuardianAlert[]>(initialAlerts);
  const [filter, setFilter] = useState<"전체" | "미확인">("전체");

  const filteredAlerts = alerts.filter((alert) => {
    if (filter === "미확인") return !alert.isRead;
    return true;
  });

  const markAsRead = (id: number) => {
    setAlerts((prev) =>
      prev.map((alert) => (alert.id === id ? { ...alert, isRead: true } : alert))
    );
  };

  const markAllAsRead = () => {
    setAlerts((prev) => prev.map((alert) => ({ ...alert, isRead: true })));
  };

  return (
    <main className="px-6 py-8">
      <section className="mx-auto max-w-5xl">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-semibold text-blue-600">Alerts</p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900">알림</h1>
            <p className="mt-2 text-sm text-slate-500">
              환자 상태 변화와 케어기버 확인 내용을 확인합니다.
            </p>
          </div>

          <button
            type="button"
            onClick={markAllAsRead}
            className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            모두 읽음 처리
          </button>
        </div>

        <div className="mb-5 flex gap-2">
          <button
            type="button"
            onClick={() => setFilter("전체")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${
              filter === "전체" ? "bg-slate-900 text-white" : "bg-white text-slate-700"
            }`}
          >
            전체
          </button>
          <button
            type="button"
            onClick={() => setFilter("미확인")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${
              filter === "미확인" ? "bg-slate-900 text-white" : "bg-white text-slate-700"
            }`}
          >
            미확인
          </button>
        </div>

        <div className="space-y-3">
          {filteredAlerts.map((alert) => (
            <article
              key={alert.id}
              className="rounded-2xl bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-slate-900">{alert.title}</h2>
                    {!alert.isRead && (
                      <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-bold text-red-600">
                        NEW
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-500">{alert.patientName}</p>
                  <p className="mt-3 text-sm text-slate-600">{alert.message}</p>
                  <p className="mt-3 text-xs text-slate-400">{alert.createdAt}</p>
                </div>

                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                  {alert.level}
                </span>
              </div>

              {!alert.isRead && (
                <button
                  type="button"
                  onClick={() => markAsRead(alert.id)}
                  className="mt-4 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  읽음 처리
                </button>
              )}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}