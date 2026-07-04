"use client";

import { useState } from "react";

export default function GuardianSettingsPage() {
  const [guardianName, setGuardianName] = useState("보호자");
  const [phone, setPhone] = useState("010-0000-0000");
  const [receiveAlert, setReceiveAlert] = useState(true);
  const [receiveSurvey, setReceiveSurvey] = useState(true);

  const saveSettings = () => {
    alert("현재는 프론트엔드 임시 저장입니다. 백엔드 연결 후 실제 저장됩니다.");
  };

  return (
    <main className="px-6 py-8">
      <section className="mx-auto max-w-3xl">
        <div className="mb-6">
          <p className="text-sm font-semibold text-blue-600">Settings</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">보호자 설정</h1>
          <p className="mt-2 text-sm text-slate-500">
            보호자 기본 정보와 알림 수신 여부를 관리합니다.
          </p>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="grid gap-5">
            <label className="grid gap-2 text-sm font-semibold text-slate-700">
              보호자 이름
              <input
                value={guardianName}
                onChange={(event) => setGuardianName(event.target.value)}
                className="rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue-500"
              />
            </label>

            <label className="grid gap-2 text-sm font-semibold text-slate-700">
              연락처
              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className="rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue-500"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-4">
              <div>
                <p className="font-semibold text-slate-900">환자 상태 알림 수신</p>
                <p className="mt-1 text-sm text-slate-500">
                  주의/위험 상태 발생 시 알림을 받습니다.
                </p>
              </div>
              <input
                type="checkbox"
                checked={receiveAlert}
                onChange={(event) => setReceiveAlert(event.target.checked)}
                className="h-5 w-5"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-4">
              <div>
                <p className="font-semibold text-slate-900">설문 알림 수신</p>
                <p className="mt-1 text-sm text-slate-500">
                  새 설문 등록 시 알림을 받습니다.
                </p>
              </div>
              <input
                type="checkbox"
                checked={receiveSurvey}
                onChange={(event) => setReceiveSurvey(event.target.checked)}
                className="h-5 w-5"
              />
            </label>

            <button
              type="button"
              onClick={saveSettings}
              className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              설정 저장
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}