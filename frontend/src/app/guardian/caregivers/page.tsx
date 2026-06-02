"use client";

import { useState } from "react";
import { caregivers as initialCaregivers } from "../_data/mock";

export default function GuardianCaregiversPage() {
  const [searchText, setSearchText] = useState("");

  const filteredCaregivers = initialCaregivers.filter((caregiver) => {
    return (
      caregiver.name.includes(searchText) ||
      caregiver.phone.includes(searchText) ||
      caregiver.specialty.includes(searchText)
    );
  });

  return (
    <main className="px-6 py-8">
      <section className="mx-auto max-w-7xl">
        <div className="mb-6">
          <p className="text-sm font-semibold text-blue-600">Caregiver</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">케어기버 관리</h1>
          <p className="mt-2 text-sm text-slate-500">
            환자에게 배정 가능한 케어기버 정보를 확인합니다.
          </p>
        </div>

        <div className="mb-5 rounded-2xl bg-white p-4 shadow-sm">
          <input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="이름, 연락처, 전문 분야로 검색"
            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {filteredCaregivers.map((caregiver) => (
            <article key={caregiver.id} className="rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">{caregiver.name}</h2>
                <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-700">
                  {caregiver.status}
                </span>
              </div>

              <div className="mt-4 space-y-2 text-sm text-slate-600">
                <p>연락처: {caregiver.phone}</p>
                <p>근무시간: {caregiver.workTime}</p>
                <p>전문분야: {caregiver.specialty}</p>
              </div>

              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => alert("현재는 프론트엔드 임시 기능입니다.")}
                  className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  상세
                </button>
                <button
                  type="button"
                  onClick={() => alert("백엔드 연결 후 연락 기능을 연결할 예정입니다.")}
                  className="flex-1 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  연락
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}