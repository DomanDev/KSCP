"use client";

import { useState } from "react";
import { surveys as initialSurveys, type Survey } from "../_data/mock";

export default function GuardianSurveysPage() {
  const [surveys, setSurveys] = useState<Survey[]>(initialSurveys);
  const [selectedSurvey, setSelectedSurvey] = useState<Survey | null>(null);
  const [answer, setAnswer] = useState("");

  const submitSurvey = () => {
    if (!selectedSurvey) return;

    if (!answer.trim()) {
      alert("응답 내용을 입력해주세요.");
      return;
    }

    setSurveys((prev) =>
      prev.map((survey) =>
        survey.id === selectedSurvey.id ? { ...survey, status: "완료" } : survey
      )
    );

    setSelectedSurvey(null);
    setAnswer("");
  };

  return (
    <main className="px-6 py-8">
      <section className="mx-auto max-w-6xl">
        <div className="mb-6">
          <p className="text-sm font-semibold text-blue-600">Survey</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">설문 관리</h1>
          <p className="mt-2 text-sm text-slate-500">
            보호자가 응답해야 하는 설문과 완료 상태를 확인합니다.
          </p>
        </div>

        <div className="grid gap-4">
          {surveys.map((survey) => (
            <article
              key={survey.id}
              className="rounded-2xl bg-white p-5 shadow-sm"
            >
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{survey.title}</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    대상 환자: {survey.patientName}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    생성일: {survey.createdAt} · 마감일: {survey.dueDate}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                    {survey.status}
                  </span>

                  <button
                    type="button"
                    disabled={survey.status === "완료"}
                    onClick={() => setSelectedSurvey(survey)}
                    className="rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    응답하기
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {selectedSurvey && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900">설문 응답</h3>
              <button
                type="button"
                onClick={() => setSelectedSurvey(null)}
                className="rounded-lg px-3 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100"
              >
                닫기
              </button>
            </div>

            <p className="font-semibold text-slate-900">{selectedSurvey.title}</p>
            <p className="mt-1 text-sm text-slate-500">
              대상 환자: {selectedSurvey.patientName}
            </p>

            <label className="mt-5 block text-sm font-semibold text-slate-700">
              응답 내용
              <textarea
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                rows={5}
                className="mt-2 w-full resize-none rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue-500"
                placeholder="환자 상태, 특이사항, 보호자 의견 등을 입력하세요."
              />
            </label>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedSurvey(null)}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                취소
              </button>
              <button
                type="button"
                onClick={submitSurvey}
                className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                제출
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}