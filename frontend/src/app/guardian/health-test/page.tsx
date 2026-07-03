"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  SENIOR_CARE_UPDATED_EVENT,
  SENIOR_TEST_DEFINITIONS,
  getSeniorCareOverallScore,
  getSeniorResultLabel,
  getSeniorTestDefinition,
  getSeniorTestResults,
  isSeniorTestId,
  saveSeniorTestResult,
  type SeniorTestDefinition,
  type SeniorTestId,
  type SeniorTestResult,
} from "../_lib/seniorCare";

type ViewMode = "dashboard" | "history";

type PatientOption = {
  id: string;
  name: string;
  age: string;
  gender: string;
  condition: string;
};

const patients: PatientOption[] = [
  {
    id: "jin",
    name: "진OO",
    age: "69세",
    gender: "여자",
    condition: "중증 치매",
  },
  {
    id: "park",
    name: "박OO",
    age: "68세",
    gender: "남자",
    condition: "정상",
  },
  {
    id: "kim",
    name: "김OO",
    age: "85세",
    gender: "남자",
    condition: "경도 치매",
  },
  {
    id: "hwang",
    name: "황OO",
    age: "83세",
    gender: "남자",
    condition: "중증 치매",
  },
];

const evaluationOptions = [
  {
    value: 0,
    label: "수행하지 못함",
  },
  {
    value: 1,
    label: "많은 도움이 필요함",
  },
  {
    value: 2,
    label: "일부 도움이 필요함",
  },
  {
    value: 3,
    label: "거의 독립적으로 수행함",
  },
  {
    value: 4,
    label: "독립적으로 정확히 수행함",
  },
];

export default function GuardianHealthTestPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("dashboard");
  const [activeTestId, setActiveTestId] =
    useState<SeniorTestId | null>(null);
  const [results, setResults] = useState<SeniorTestResult[]>([]);

  const selectedPatient = patients.find(
    (patient) => patient.id === selectedPatientId
  );

  const completedTestCount = results.length;

  const overallScore = useMemo(
    () => getSeniorCareOverallScore(results),
    [results]
  );

  useEffect(() => {
    const patientIdFromUrl = searchParams.get("patientId");
    const testIdFromUrl = searchParams.get("test");

    if (
      patientIdFromUrl &&
      patients.some(
        (patient) => patient.id === patientIdFromUrl
      )
    ) {
      setSelectedPatientId(patientIdFromUrl);

      if (testIdFromUrl === "go-no-go") {
        router.replace(
          `/guardian/health-test/go-no-go?patientId=${patientIdFromUrl}`
        );
        return;
      }

      if (isSeniorTestId(testIdFromUrl)) {
        setActiveTestId(testIdFromUrl);
      }
    }
  }, [router, searchParams]);

  useEffect(() => {
    if (!selectedPatientId) {
      setResults([]);
      return;
    }

    const synchronizeResults = () => {
      setResults(getSeniorTestResults(selectedPatientId));
    };

    synchronizeResults();

    const handleStorage = () => {
      synchronizeResults();
    };

    const handleSeniorCareUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{
        patientId?: string;
      }>;

      if (
        !customEvent.detail?.patientId ||
        customEvent.detail.patientId === selectedPatientId
      ) {
        synchronizeResults();
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(
      SENIOR_CARE_UPDATED_EVENT,
      handleSeniorCareUpdated
    );

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(
        SENIOR_CARE_UPDATED_EVENT,
        handleSeniorCareUpdated
      );
    };
  }, [selectedPatientId]);

  const handlePatientChange = (patientId: string) => {
    setSelectedPatientId(patientId);
    setActiveTestId(null);
    setViewMode("dashboard");

    if (!patientId) {
      router.replace("/guardian/health-test");
      return;
    }

    router.replace(
      `/guardian/health-test?patientId=${patientId}`
    );
  };

  const handleOpenTest = (testId: SeniorTestId) => {
    if (!selectedPatientId) {
      return;
    }

    if (testId === "go-no-go") {
      router.push(
        `/guardian/health-test/go-no-go?patientId=${selectedPatientId}`
      );
      return;
    }

    setActiveTestId(testId);

    router.replace(
      `/guardian/health-test?patientId=${selectedPatientId}&test=${testId}`
    );
  };

  const handleCloseTest = () => {
    setActiveTestId(null);

    if (selectedPatientId) {
      router.replace(
        `/guardian/health-test?patientId=${selectedPatientId}`
      );
    }
  };

  const handleTestComplete = (
    result: SeniorTestResult
  ) => {
    if (!selectedPatientId) {
      return;
    }

    saveSeniorTestResult(selectedPatientId, result);
    setResults(
      getSeniorTestResults(selectedPatientId)
    );
    setActiveTestId(null);
    setViewMode("dashboard");

    router.replace(
      `/guardian/health-test?patientId=${selectedPatientId}`
    );
  };

  return (
    <>
      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <span className="text-3xl">🧠</span>

            <div>
              <h1 className="text-2xl font-bold text-purple-800">
                시니어케어
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                가족의 인지 건강 상태를 정기적으로 체크하고
                변화를 추적하세요.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!selectedPatient}
              onClick={() => setViewMode("dashboard")}
              className={`whitespace-nowrap rounded-xl px-5 py-3 text-sm font-semibold transition ${
                !selectedPatient
                  ? "cursor-not-allowed bg-slate-200 text-slate-400"
                  : viewMode === "dashboard"
                    ? "bg-[#b85c3d] text-white"
                    : "border border-[#ead7c8] bg-white text-slate-700 hover:text-[#b85c3d]"
              }`}
            >
              ◉ 대시보드
            </button>

            <button
              type="button"
              disabled={!selectedPatient}
              onClick={() => setViewMode("history")}
              className={`whitespace-nowrap rounded-xl px-5 py-3 text-sm font-semibold transition ${
                !selectedPatient
                  ? "cursor-not-allowed bg-slate-100 text-slate-300"
                  : viewMode === "history"
                    ? "bg-[#b85c3d] text-white"
                    : "border border-[#ead7c8] bg-white text-slate-700 hover:text-[#b85c3d]"
              }`}
            >
              ⟳ 검사 기록
            </button>
          </div>
        </div>
      </header>

      <section className="mb-5 rounded-3xl border border-amber-200 bg-amber-50 p-5">
        <div className="flex items-start gap-4">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500 font-bold text-white">
            !
          </span>

          <div>
            <h2 className="font-bold text-slate-800">
              본 도구는 의료 진단 기기가 아닙니다.
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-600">
              시니어케어 검사는 일상생활에서 인지 건강
              상태를 참고할 수 있는 셀프체크 도구입니다.
              결과는 의학적 판단이 아니며, 증상이 우려되면
              신경과 또는 치매안심센터 등 전문기관에 상담을
              받아야 합니다.
            </p>
          </div>
        </div>
      </section>

      <section className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label
            htmlFor="health-test-patient"
            className="shrink-0 font-bold text-slate-800"
          >
            검사 대상
          </label>

          <select
            id="health-test-patient"
            value={selectedPatientId}
            onChange={(event) =>
              handlePatientChange(event.target.value)
            }
            className="w-full max-w-2xl rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
          >
            <option value="">환자 선택</option>

            {patients.map((patient) => (
              <option
                key={patient.id}
                value={patient.id}
              >
                {patient.name} ({patient.age})
              </option>
            ))}
          </select>

          {selectedPatient && (
            <span className="text-sm text-slate-400">
              총 {completedTestCount}개 검사 완료
            </span>
          )}
        </div>
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-800">
            ⚡ 인지 건강 체크
          </h2>

          <p className="mt-1 text-sm text-slate-400">
            시공간·실행·주의·기억을 확인하는 6종 검사를
            진행합니다.
          </p>
        </div>

        {!selectedPatient ? (
          <EmptyPatientState />
        ) : viewMode === "dashboard" ? (
          <DashboardView
            patient={selectedPatient}
            results={results}
            overallScore={overallScore}
            onOpenTest={handleOpenTest}
          />
        ) : (
          <HistoryView
            patient={selectedPatient}
            results={results}
            onOpenTest={handleOpenTest}
          />
        )}
      </section>

      <section className="mt-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="text-xl">💡</span>

          <div>
            <h2 className="font-bold text-slate-800">
              일상에서 인지 건강을 지키는 방법
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              규칙적인 신체활동 · 충분한 수면 · 사회적 교류
              · 균형 잡힌 식단 · 새로운 것 배우기 · 혈압과
              혈당 관리 · 금연과 절주 · 정기 건강검진
            </p>
          </div>
        </div>
      </section>

      {activeTestId &&
        activeTestId !== "go-no-go" &&
        selectedPatient && (
          <TestSessionModal
            key={`${selectedPatient.id}-${activeTestId}`}
            patient={selectedPatient}
            testId={activeTestId}
            previousResult={results.find(
              (result) =>
                result.testId === activeTestId
            )}
            onClose={handleCloseTest}
            onComplete={handleTestComplete}
          />
        )}
    </>
  );
}

function DashboardView({
  patient,
  results,
  overallScore,
  onOpenTest,
}: {
  patient: PatientOption;
  results: SeniorTestResult[];
  overallScore: number | null;
  onOpenTest: (testId: SeniorTestId) => void;
}) {
  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-slate-400">
              검사 대상
            </p>

            <h2 className="mt-1 text-xl font-bold text-slate-900">
              {patient.name}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {patient.age} · {patient.gender} ·{" "}
              {patient.condition}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <SummaryBox
              label="완료 검사"
              value={`${results.length}/6`}
            />

            <SummaryBox
              label="남은 검사"
              value={`${6 - results.length}개`}
            />

            <SummaryBox
              label="종합 점수"
              value={
                overallScore === null
                  ? "미확정"
                  : `${overallScore}점`
              }
            />
          </div>
        </div>

        <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all"
            style={{
              width: `${(results.length / 6) * 100}%`,
            }}
          />
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {SENIOR_TEST_DEFINITIONS.map((test) => {
          const result = results.find(
            (testResult) =>
              testResult.testId === test.id
          );

          return (
            <TestCard
              key={test.id}
              test={test}
              result={result}
              onStart={() => onOpenTest(test.id)}
            />
          );
        })}
      </div>
    </div>
  );
}

function HistoryView({
  patient,
  results,
  onOpenTest,
}: {
  patient: PatientOption;
  results: SeniorTestResult[];
  onOpenTest: (testId: SeniorTestId) => void;
}) {
  return (
    <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <header className="border-b border-[#ead7c8] px-5 py-4">
        <h2 className="font-bold text-slate-800">
          검사 기록
        </h2>

        <p className="mt-1 text-sm text-slate-400">
          {patient.name}님의 최근 검사 결과입니다.
        </p>
      </header>

      {results.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-5xl text-slate-200">
            ▱
          </p>

          <p className="mt-4 text-sm text-slate-500">
            아직 완료된 검사 기록이 없습니다.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto p-5">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">
                  검사
                </th>
                <th className="px-4 py-3 font-semibold">
                  영역
                </th>
                <th className="px-4 py-3 font-semibold">
                  점수
                </th>
                <th className="px-4 py-3 font-semibold">
                  평가
                </th>
                <th className="px-4 py-3 font-semibold">
                  완료일
                </th>
                <th className="px-4 py-3 font-semibold">
                  관리
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#f0e2d6]">
              {results.map((result) => {
                const definition =
                  getSeniorTestDefinition(
                    result.testId
                  );

                if (!definition) {
                  return null;
                }

                return (
                  <tr key={result.testId}>
                    <td className="px-4 py-4 font-bold text-slate-800">
                      {definition.name}
                    </td>

                    <td className="px-4 py-4 text-slate-500">
                      {definition.domain}
                    </td>

                    <td className="px-4 py-4 font-bold text-blue-600">
                      {result.score}/{result.maxScore}
                    </td>

                    <td className="px-4 py-4">
                      <ResultBadge
                        score={result.score}
                        label={result.resultLabel}
                      />
                    </td>

                    <td className="px-4 py-4 text-slate-500">
                      {formatDateTime(
                        result.completedAt
                      )}
                    </td>

                    <td className="px-4 py-4">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenTest(result.testId)
                        }
                        className="rounded-lg border border-[#ddcdbd] bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:text-[#b85c3d]"
                      >
                        다시 검사
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function TestCard({
  test,
  result,
  onStart,
}: {
  test: SeniorTestDefinition;
  result: SeniorTestResult | undefined;
  onStart: () => void;
}) {
  return (
    <article className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div
        className={`flex h-24 items-center justify-center text-5xl text-slate-900 ${test.headerClassName}`}
      >
        {test.icon}
      </div>

      <div className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-slate-800">
            {test.name}
          </h3>

          <span
            className={`rounded-md border px-2 py-1 text-xs font-semibold ${
              result
                ? "border-green-200 bg-green-50 text-green-600"
                : "border-orange-200 bg-orange-50 text-orange-600"
            }`}
          >
            {result ? "완료" : "미완료"}
          </span>
        </div>

        <p className="mt-2 min-h-10 text-sm leading-5 text-slate-400">
          {test.description}
        </p>

        {result && (
          <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">
                최근 결과
              </span>

              <span className="font-bold text-blue-600">
                {result.score}점
              </span>
            </div>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between">
          <div className="flex gap-2">
            <span
              className={`rounded-md border px-2 py-1 text-xs font-semibold ${test.badgeClassName}`}
            >
              {test.domain}
            </span>

            <span className="rounded-md border border-[#ddcdbd] bg-white px-2 py-1 text-xs text-slate-500">
              ◷ {test.duration}
            </span>
          </div>

          <button
            type="button"
            onClick={onStart}
            className="text-sm font-semibold text-[#1f3b2d] transition hover:text-[#b85c3d]"
          >
            {result
              ? "다시 검사 →"
              : "시작 →"}
          </button>
        </div>
      </div>
    </article>
  );
}

function TestSessionModal({
  patient,
  testId,
  previousResult,
  onClose,
  onComplete,
}: {
  patient: PatientOption;
  testId: SeniorTestId;
  previousResult: SeniorTestResult | undefined;
  onClose: () => void;
  onComplete: (result: SeniorTestResult) => void;
}) {
  const test = getSeniorTestDefinition(testId);

  const [step, setStep] =
    useState<"guide" | "evaluation">("guide");

  const [scores, setScores] = useState<
    (number | null)[]
  >(test?.criteria.map(() => null) ?? []);

  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const startedAtRef = useRef(Date.now());

  if (!test) {
    return null;
  }

  const handleSubmit = (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (scores.some((score) => score === null)) {
      setError("모든 평가 항목을 선택해 주세요.");
      return;
    }

    const selectedScores = scores as number[];

    const rawScore = selectedScores.reduce(
      (sum, score) => sum + score,
      0
    );

    const maximumRawScore =
      selectedScores.length * 4;

    const finalScore = Math.round(
      (rawScore / maximumRawScore) * 100
    );

    onComplete({
      testId: test.id,
      score: finalScore,
      maxScore: 100,
      resultLabel:
        getSeniorResultLabel(finalScore),
      completedAt: new Date().toISOString(),
      durationSeconds: Math.max(
        1,
        Math.round(
          (Date.now() - startedAtRef.current) /
            1000
        )
      ),
      note: note.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="senior-test-modal-title"
    >
      <button
        type="button"
        aria-label="검사 창 닫기"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <section className="relative z-10 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#ead7c8] bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-[#ead7c8] p-5">
          <div>
            <p className="text-sm font-semibold text-purple-600">
              {patient.name} · {test.domain}
            </p>

            <h2
              id="senior-test-modal-title"
              className="mt-1 text-2xl font-bold text-slate-900"
            >
              {test.name}
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              예상 소요 시간 {test.duration}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-2xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="닫기"
          >
            ×
          </button>
        </header>

        {step === "guide" ? (
          <div className="p-5 sm:p-6">
            {previousResult && (
              <div className="mb-5 rounded-2xl border border-blue-200 bg-blue-50 p-4">
                <p className="font-bold text-blue-700">
                  이전 검사 결과{" "}
                  {previousResult.score}점
                </p>

                <p className="mt-1 text-sm text-blue-600">
                  다시 완료하면 이전 결과가 최신
                  결과로 교체됩니다.
                </p>
              </div>
            )}

            <section className="rounded-2xl bg-slate-50 p-5">
              <h3 className="font-bold text-slate-800">
                검사 방법
              </h3>

              <ol className="mt-4 list-inside list-decimal space-y-3 text-sm leading-6 text-slate-600">
                {test.instructions.map(
                  (instruction) => (
                    <li key={instruction}>
                      {instruction}
                    </li>
                  )
                )}
              </ol>
            </section>

            <section className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm leading-6 text-amber-800">
                현재 화면은 프론트엔드
                프로토타입으로, 보호자가 검사 수행
                상태를 관찰한 뒤 항목별 평가를
                기록하는 방식입니다.
              </p>
            </section>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#ddcdbd] bg-white px-5 py-3 text-sm font-semibold text-slate-600"
              >
                취소
              </button>

              <button
                type="button"
                onClick={() =>
                  setStep("evaluation")
                }
                className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
              >
                검사 시작
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="p-5 sm:p-6"
          >
            <div className="space-y-5">
              {test.criteria.map(
                (criterion, criterionIndex) => (
                  <section
                    key={criterion}
                    className="rounded-2xl border border-[#ead7c8] p-4"
                  >
                    <p className="font-bold text-slate-800">
                      {criterionIndex + 1}.{" "}
                      {criterion}
                    </p>

                    <div className="mt-4 grid gap-2 sm:grid-cols-5">
                      {evaluationOptions.map(
                        (option) => {
                          const isSelected =
                            scores[
                              criterionIndex
                            ] === option.value;

                          return (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() => {
                                setScores(
                                  (
                                    previousScores
                                  ) =>
                                    previousScores.map(
                                      (
                                        previousScore,
                                        scoreIndex
                                      ) =>
                                        scoreIndex ===
                                        criterionIndex
                                          ? option.value
                                          : previousScore
                                    )
                                );

                                setError("");
                              }}
                              className={`rounded-xl border px-2 py-3 text-xs font-semibold transition ${
                                isSelected
                                  ? "border-[#1f3b2d] bg-[#1f3b2d] text-white"
                                  : "border-[#ddcdbd] bg-white text-slate-500 hover:border-[#b85c3d]"
                              }`}
                            >
                              <span className="block text-base">
                                {option.value}
                              </span>

                              <span className="mt-1 block leading-4">
                                {option.label}
                              </span>
                            </button>
                          );
                        }
                      )}
                    </div>
                  </section>
                )
              )}
            </div>

            <label className="mt-5 block">
              <span className="text-sm font-bold text-slate-700">
                검사 메모
              </span>

              <textarea
                value={note}
                onChange={(event) =>
                  setNote(event.target.value)
                }
                placeholder="검사 중 관찰한 반응이나 특이사항을 입력하세요."
                className="mt-2 h-28 w-full resize-none rounded-xl border border-[#ddcdbd] bg-white p-4 text-sm outline-none focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
              />
            </label>

            {error && (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                {error}
              </div>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setStep("guide");
                  setError("");
                }}
                className="rounded-xl border border-[#ddcdbd] bg-white px-5 py-3 text-sm font-semibold text-slate-600"
              >
                이전
              </button>

              <button
                type="submit"
                className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
              >
                검사 완료
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

function EmptyPatientState() {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white py-16 text-center shadow-sm">
      <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-slate-100 text-4xl text-slate-300">
        ▱
      </div>

      <p className="mt-5 text-sm text-slate-500">
        먼저 환자를 선택해 주세요.
      </p>
    </section>
  );
}

function SummaryBox({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-24 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-3 text-center">
      <p className="text-xs text-slate-400">
        {label}
      </p>

      <p className="mt-1 font-bold text-slate-800">
        {value}
      </p>
    </div>
  );
}

function ResultBadge({
  score,
  label,
}: {
  score: number;
  label: string;
}) {
  const className =
    score >= 80
      ? "border-green-200 bg-green-50 text-green-600"
      : score >= 60
        ? "border-amber-200 bg-amber-50 text-amber-600"
        : "border-red-200 bg-red-50 text-red-600";

  return (
    <span
      className={`inline-flex rounded-md border px-2 py-1 text-xs font-semibold ${className}`}
    >
      {label}
    </span>
  );
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
