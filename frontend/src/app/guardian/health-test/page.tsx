"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useMemo,
  useState,
} from "react";

import { apiClient } from "@/lib/apiClient";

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
type PatientOption = { id: string; name: string; age: string; gender: string; condition: string };

type PatientApiResponse = {
  id: string;
  name: string;
  birth_date: string | null;
  gender: string | null;
  diagnosis: string | null;
  cognitive_status: string | null;
};

const dedicatedTestRoutes: Partial<Record<SeniorTestId, string>> = {
  "go-no-go": "/guardian/health-test/go-no-go",
  corsi: "/guardian/health-test/corsi",
  "trail-making": "/guardian/health-test/trail-making",
  "shape-copy": "/guardian/health-test/shape-copy",
  clock: "/guardian/health-test/clock",
  maze: "/guardian/health-test/maze",
};

function mapPatientToOption(
  patient: PatientApiResponse
): PatientOption {
  return {
    id: patient.id,
    name: patient.name,
    age: getAgeText(patient.birth_date),
    gender: getGenderText(patient.gender),
    condition:
      patient.diagnosis?.trim() ||
      getCognitiveStatusText(
        patient.cognitive_status
      ),
  };
}


function getAgeText(
  birthDate: string | null
) {
  if (!birthDate) {
    return "나이 미입력";
  }

  const birth = new Date(
    `${birthDate}T00:00:00`
  );

  if (
    Number.isNaN(
      birth.getTime()
    )
  ) {
    return "나이 미입력";
  }

  const today = new Date();

  let age =
    today.getFullYear() -
    birth.getFullYear();

  const hasNotHadBirthday =
    today.getMonth() <
      birth.getMonth() ||
    (
      today.getMonth() ===
        birth.getMonth() &&
      today.getDate() <
        birth.getDate()
    );

  if (hasNotHadBirthday) {
    age -= 1;
  }

  return `만 ${Math.max(
    age,
    0
  )}세`;
}


function getGenderText(
  gender: string | null
) {
  switch (gender) {
    case "MALE":
    case "남자":
      return "남자";

    case "FEMALE":
    case "여자":
      return "여자";

    case "OTHER":
    case "기타":
      return "기타";

    default:
      return "성별 미입력";
  }
}


function getCognitiveStatusText(
  status: string | null
) {
  switch (status) {
    case "NORMAL":
      return "정상";

    case "MILD_COGNITIVE_IMPAIRMENT":
      return "경도 인지장애";

    case "MILD_DEMENTIA":
      return "경도 치매";

    case "MODERATE_DEMENTIA":
      return "중등도 치매";

    case "SEVERE_DEMENTIA":
      return "중증 치매";

    case "OTHER":
      return "기타";

    default:
      return "진단 정보 없음";
  }
}

function getTestHref(testId: SeniorTestId, patientId: string) {
  const route = dedicatedTestRoutes[testId];
  return route ? `${route}?patientId=${patientId}` : `/guardian/health-test?patientId=${patientId}&test=${testId}`;
}

function GuardianHealthTestContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [
  patients,
    setPatients,
  ] = useState<PatientOption[]>([]);

  const [
    isPatientsLoading,
    setIsPatientsLoading,
  ] = useState(true);

  const [
    patientsErrorMessage,
    setPatientsErrorMessage,
  ] = useState("");
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("dashboard");
  const [activeTestId, setActiveTestId] = useState<SeniorTestId | null>(null);
  const [results, setResults] = useState<SeniorTestResult[]>([]);

  const selectedPatient = patients.find((patient) => patient.id === selectedPatientId);
  const overallScore = useMemo(() => getSeniorCareOverallScore(results), [results]);

  useEffect(() => {
    let isMounted = true;

    async function loadPatients() {
      try {
        setIsPatientsLoading(true);
        setPatientsErrorMessage("");

        const patientRows =
          await apiClient<
            PatientApiResponse[]
          >(
            "/api/patients/"
          );

        if (!isMounted) {
          return;
        }

        setPatients(
          patientRows.map(
            mapPatientToOption
          )
        );

      } catch (error) {
        console.error(error);

        if (!isMounted) {
          return;
        }

        setPatients([]);

        setPatientsErrorMessage(
          "환자 목록을 불러오지 못했습니다. 로그인 상태와 백엔드 서버를 확인해 주세요."
        );

      } finally {
        if (isMounted) {
          setIsPatientsLoading(false);
        }
      }
    }

    void loadPatients();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (isPatientsLoading) {
      return;
    }

    const patientId =
      searchParams.get(
        "patientId"
      );

    const testId =
      searchParams.get(
        "test"
      );

    if (!patientId) {
      setSelectedPatientId("");
      setActiveTestId(null);
      return;
    }

    const patientExists =
      patients.some(
        (patient) =>
          patient.id ===
          patientId
      );

    if (!patientExists) {
      setSelectedPatientId("");
      setActiveTestId(null);

      router.replace(
        "/guardian/health-test"
      );

      return;
    }

    setSelectedPatientId(
      patientId
    );

    if (
      isSeniorTestId(testId)
    ) {
      const route =
        dedicatedTestRoutes[
          testId
        ];

      if (route) {
        setActiveTestId(null);

        router.replace(
          `${route}?patientId=${patientId}`
        );

        return;
      }

      setActiveTestId(testId);
      return;
    }

    setActiveTestId(null);
  }, [
    isPatientsLoading,
    patients,
    router,
    searchParams,
  ]);

  useEffect(() => {
    if (!selectedPatientId) {
      setResults([]);
      return;
    }
    const sync = () => setResults(getSeniorTestResults(selectedPatientId));
    sync();
    const handleStorage = () => sync();
    const handleUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ patientId?: string }>).detail;
      if (!detail?.patientId || detail.patientId === selectedPatientId) sync();
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener(SENIOR_CARE_UPDATED_EVENT, handleUpdated);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(SENIOR_CARE_UPDATED_EVENT, handleUpdated);
    };
  }, [selectedPatientId]);

  function handlePatientChange(patientId: string) {
    setSelectedPatientId(patientId);
    setActiveTestId(null);
    setViewMode("dashboard");
    router.replace(patientId ? `/guardian/health-test?patientId=${patientId}` : "/guardian/health-test");
  }

  function handleOpenTest(testId: SeniorTestId) {
    if (!selectedPatientId) return;
    const route = dedicatedTestRoutes[testId];
    if (route) {
      setActiveTestId(null);
      router.push(`${route}?patientId=${selectedPatientId}`);
      return;
    }
    setActiveTestId(testId);
    router.replace(`/guardian/health-test?patientId=${selectedPatientId}&test=${testId}`);
  }

  function closeTest() {
    setActiveTestId(null);
    if (selectedPatientId) router.replace(`/guardian/health-test?patientId=${selectedPatientId}`);
  }

  function saveMockResult(testId: SeniorTestId) {
    if (!selectedPatientId) return;
    const score = 70;
    saveSeniorTestResult(selectedPatientId, { testId, score, maxScore: 100, resultLabel: getSeniorResultLabel(score), completedAt: new Date().toISOString(), durationSeconds: 1, note: "전용 검사 화면 구축 전 임시 완료 데이터입니다." });
    setResults(getSeniorTestResults(selectedPatientId));
    closeTest();
  }

  return (
    <>
      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between"><div className="flex items-center gap-3"><span className="text-3xl">🧠</span><div><h1 className="text-2xl font-bold text-purple-800">시니어케어</h1><p className="mt-1 text-sm text-slate-500">가족의 인지 건강 상태를 정기적으로 체크하고 변화를 추적하세요.</p></div></div><div className="flex flex-wrap gap-2"><ModeButton disabled={!selectedPatient} active={viewMode === "dashboard"} onClick={() => setViewMode("dashboard")}>◉ 대시보드</ModeButton><ModeButton disabled={!selectedPatient} active={viewMode === "history"} onClick={() => setViewMode("history")}>⟳ 검사 기록</ModeButton></div></div></header>
      <section className="mb-5 rounded-3xl border border-amber-200 bg-amber-50 p-5"><div className="flex items-start gap-4"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500 font-bold text-white">!</span><div><h2 className="font-bold text-slate-800">본 도구는 의료 진단 기기가 아닙니다.</h2><p className="mt-2 text-sm leading-6 text-slate-600">시니어케어 검사는 일상생활에서 인지 건강 상태를 참고할 수 있는 셀프체크 도구입니다. 결과는 의학적 판단이 아니며, 증상이 우려되면 전문기관에 상담을 받아야 합니다.</p></div></div></section>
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
            disabled={
              isPatientsLoading ||
              Boolean(
                patientsErrorMessage
              )
            }
            onChange={(event) =>
              handlePatientChange(
                event.target.value
              )
            }
            className="w-full max-w-2xl rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
          >
            <option value="">
              {isPatientsLoading
                ? "환자 목록 불러오는 중"
                : patients.length === 0
                  ? "등록된 환자가 없습니다"
                  : "환자 선택"}
            </option>

            {patients.map(
              (patient) => (
                <option
                  key={patient.id}
                  value={patient.id}
                >
                  {patient.name} (
                  {patient.age})
                </option>
              )
            )}
          </select>

          {selectedPatient && (
            <span className="text-sm text-slate-400">
              총 {results.length}개 검사
              완료
            </span>
          )}
        </div>

        {patientsErrorMessage && (
          <p
            role="alert"
            className="mt-3 text-sm font-semibold text-red-600"
          >
            {patientsErrorMessage}
          </p>
        )}

        {!isPatientsLoading &&
          !patientsErrorMessage &&
          patients.length === 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <p className="text-sm text-slate-500">
                검사를 진행하려면 환자를
                먼저 등록해 주세요.
              </p>

              <Link
                href="/guardian/patients/new"
                className="text-sm font-semibold text-[#b85c3d] hover:underline"
              >
                환자 등록
              </Link>
            </div>
          )}
      </section>
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-800">⚡ 인지 건강 체크</h2>
          <p className="mt-1 text-sm text-slate-400">시공간·실행·주의·기억을 확인하는 6종 검사를 진행합니다.</p>
        </div>{isPatientsLoading ? (
  <section className="rounded-3xl border border-[#ead7c8] bg-white p-12 text-center shadow-sm">
    <p className="font-semibold text-slate-500">
      환자 정보를 불러오는
      중입니다.
    </p>
  </section>
) : patientsErrorMessage ? (
  <section className="rounded-3xl border border-red-200 bg-red-50 p-12 text-center">
    <p className="font-semibold text-red-600">
      환자 정보를 불러올 수
      없습니다.
    </p>
  </section>
) : !selectedPatient ? (
  <EmptyPatientState />
) : viewMode === "dashboard" ? 
          <DashboardView patient={selectedPatient} results={results} overallScore={overallScore} onOpenTest={handleOpenTest} /> : 
          <HistoryView patient={selectedPatient} results={results} />}
      </section>
      <section className="mt-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm"><div className="flex items-start gap-3"><span className="text-xl">💡</span><div><h2 className="font-bold text-slate-800">일상에서 인지 건강을 지키는 방법</h2><p className="mt-2 text-sm leading-6 text-slate-500">규칙적인 신체활동 · 충분한 수면 · 사회적 교류 · 균형 잡힌 식단 · 새로운 것 배우기 · 혈압과 혈당 관리 · 정기 건강검진</p></div></div></section>
      {activeTestId && !dedicatedTestRoutes[activeTestId] && selectedPatient && <PlaceholderTestModal patient={selectedPatient} testId={activeTestId} previousResult={results.find((result) => result.testId === activeTestId)} onClose={closeTest} onComplete={() => saveMockResult(activeTestId)} />}
    </>
  );
}

export default function GuardianHealthTestPage() {
  return (
    <Suspense
      fallback={
        <section className="rounded-3xl border border-[#ead7c8] bg-white p-12 text-center shadow-sm">
          <p className="font-semibold text-slate-500">
            시니어케어 화면을
            불러오는 중입니다.
          </p>
        </section>
      }
    >
      <GuardianHealthTestContent />
    </Suspense>
  );
}

function ModeButton({ active, disabled, onClick, children }: { active: boolean; disabled: boolean; onClick: () => void; children: React.ReactNode }) { return <button type="button" disabled={disabled} onClick={onClick} className={`whitespace-nowrap rounded-xl px-5 py-3 text-sm font-semibold transition ${disabled ? "cursor-not-allowed bg-slate-100 text-slate-300" : active ? "bg-[#b85c3d] text-white" : "border border-[#ead7c8] bg-white text-slate-700 hover:text-[#b85c3d]"}`}>{children}</button>; }
function DashboardView({ patient, results, overallScore, onOpenTest }: { patient: PatientOption; results: SeniorTestResult[]; overallScore: number | null; onOpenTest: (testId: SeniorTestId) => void }) { return <div className="space-y-5"><section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm text-slate-400">검사 대상</p><h2 className="mt-1 text-xl font-bold text-slate-900">{patient.name}</h2><p className="mt-1 text-sm text-slate-500">{patient.age} · {patient.gender} · {patient.condition}</p></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3"><SummaryBox label="완료 검사" value={`${results.length}/6`} /><SummaryBox label="남은 검사" value={`${6 - results.length}개`} /><SummaryBox label="종합 점수" value={overallScore === null ? "미확정" : `${overallScore}점`} /></div></div><div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all" style={{ width: `${(results.length / 6) * 100}%` }} /></div></section><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{SENIOR_TEST_DEFINITIONS.map((test) => { const result = results.find((item) => item.testId === test.id); return <TestCard key={test.id} test={test} patientId={patient.id} result={result} onStart={() => onOpenTest(test.id)} />; })}</div></div>; }
function HistoryView({ patient, results }: { patient: PatientOption; results: SeniorTestResult[] }) { return <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm"><header className="border-b border-[#ead7c8] px-5 py-4"><h2 className="font-bold text-slate-800">검사 기록</h2><p className="mt-1 text-sm text-slate-400">{patient.name}님의 최근 검사 결과입니다.</p></header>{results.length === 0 ? <div className="py-16 text-center"><p className="text-5xl text-slate-200">▱</p><p className="mt-4 text-sm text-slate-500">아직 완료된 검사 기록이 없습니다.</p></div> : <div className="overflow-x-auto p-5"><table className="w-full min-w-[780px] text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="px-4 py-3 font-semibold">검사</th><th className="px-4 py-3 font-semibold">영역</th><th className="px-4 py-3 font-semibold">점수</th><th className="px-4 py-3 font-semibold">평가</th><th className="px-4 py-3 font-semibold">완료일</th><th className="px-4 py-3 font-semibold">관리</th></tr></thead><tbody className="divide-y divide-[#f0e2d6]">{results.map((result) => { const definition = getSeniorTestDefinition(result.testId); if (!definition) return null; return <tr key={result.testId}><td className="px-4 py-4 font-bold text-slate-800">{definition.name}</td><td className="px-4 py-4 text-slate-500">{definition.domain}</td><td className="px-4 py-4 font-bold text-blue-600">{result.score}/{result.maxScore}</td><td className="px-4 py-4"><ResultBadge score={result.score} label={result.resultLabel} /></td><td className="px-4 py-4 text-slate-500">{formatDateTime(result.completedAt)}</td><td className="px-4 py-4"><Link href={getTestHref(result.testId, patient.id)} className="inline-flex rounded-lg border border-[#ddcdbd] bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:text-[#b85c3d]">다시 검사</Link></td></tr>; })}</tbody></table></div>}</section>; }
function TestCard({ test, patientId, result, onStart }: { test: SeniorTestDefinition; patientId: string; result: SeniorTestResult | undefined; onStart: () => void }) { const isDedicated = Boolean(dedicatedTestRoutes[test.id]); const actionClassName = "text-sm font-semibold text-[#1f3b2d] transition hover:text-[#b85c3d]"; return <article className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm"><div className={`flex h-24 items-center justify-center text-5xl text-slate-900 ${test.headerClassName}`}>{test.icon}</div><div className="p-4"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-slate-800">{test.name}</h3><span className={`rounded-md border px-2 py-1 text-xs font-semibold ${result ? "border-green-200 bg-green-50 text-green-600" : "border-orange-200 bg-orange-50 text-orange-600"}`}>{result ? "완료" : "미완료"}</span></div><p className="mt-2 min-h-10 text-sm leading-5 text-slate-400">{test.description}</p>{result && <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2"><div className="flex items-center justify-between"><span className="text-xs text-slate-400">최근 결과</span><span className="font-bold text-blue-600">{result.score}점</span></div></div>}<div className="mt-4 flex items-center justify-between"><div className="flex gap-2"><span className={`rounded-md border px-2 py-1 text-xs font-semibold ${test.badgeClassName}`}>{test.domain}</span><span className="rounded-md border border-[#ddcdbd] bg-white px-2 py-1 text-xs text-slate-500">◷ {test.duration}</span></div>{isDedicated ? <Link href={getTestHref(test.id, patientId)} className={actionClassName}>{result ? "다시 검사 →" : "시작 →"}</Link> : <button type="button" onClick={onStart} className={actionClassName}>{result ? "다시 검사 →" : "시작 →"}</button>}</div></div></article>; }
function PlaceholderTestModal({ patient, testId, previousResult, onClose, onComplete }: { patient: PatientOption; testId: SeniorTestId; previousResult: SeniorTestResult | undefined; onClose: () => void; onComplete: () => void }) { const test = getSeniorTestDefinition(testId); if (!test || dedicatedTestRoutes[test.id]) return null; return <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true"><button type="button" aria-label="검사 창 닫기" onClick={onClose} className="absolute inset-0 h-full w-full cursor-default" /><section className="relative z-10 w-full max-w-xl rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-2xl"><div className="flex items-start justify-between gap-4"><div><p className="text-sm font-semibold text-purple-600">{patient.name} · {test.domain}</p><h2 className="mt-1 text-2xl font-bold text-slate-900">{test.name}</h2><p className="mt-2 text-sm text-slate-400">예상 소요 시간 {test.duration}</p></div><button type="button" onClick={onClose} className="text-2xl text-slate-400">×</button></div>{previousResult && <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-700">이전 검사 결과 {previousResult.score}점이 있습니다.</div>}<div className="mt-5 rounded-2xl bg-slate-50 p-5"><p className="font-bold text-slate-800">전용 검사 화면 준비 중</p><p className="mt-2 text-sm leading-6 text-slate-500">이 검사는 아직 전용 인터랙션 화면을 작성하기 전입니다. 임시 완료 저장으로 결과 연동만 확인할 수 있습니다.</p></div><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-xl border border-[#ddcdbd] bg-white px-5 py-3 text-sm font-semibold text-slate-600">취소</button><button type="button" onClick={onComplete} className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]">임시 완료 저장</button></div></section></div>; }
function EmptyPatientState() { return <section className="rounded-3xl border border-[#ead7c8] bg-white py-16 text-center shadow-sm"><div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-slate-100 text-4xl text-slate-300">▱</div><p className="mt-5 text-sm text-slate-500">먼저 환자를 선택해 주세요.</p></section>; }
function SummaryBox({ label, value }: { label: string; value: string }) { return <div className="min-w-24 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-3 text-center"><p className="text-xs text-slate-400">{label}</p><p className="mt-1 font-bold text-slate-800">{value}</p></div>; }
function ResultBadge({ score, label }: { score: number; label: string }) { const className = score >= 80 ? "border-green-200 bg-green-50 text-green-600" : score >= 60 ? "border-amber-200 bg-amber-50 text-amber-600" : "border-red-200 bg-red-50 text-red-600"; return <span className={`inline-flex rounded-md border px-2 py-1 text-xs font-semibold ${className}`}>{label}</span>; }
function formatDateTime(value: string) { const date = new Date(value); if (Number.isNaN(date.getTime())) return value; return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(date); }
