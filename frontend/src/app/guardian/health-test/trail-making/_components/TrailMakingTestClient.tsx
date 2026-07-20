"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  getSeniorResultLabel,
  saveSeniorTestResult,
} from "../../../_lib/seniorCare";

type Phase = "guide" | "practice" | "practiceDone" | "partA" | "partB" | "result";
type Mode = "practice" | "number" | "mixed";

type Target = {
  id: string;
  label: string;
  x: number;
  y: number;
};

type Trial = {
  name: string;
  mode: Mode;
  count: number;
  seconds: number;
  errors: number;
};

const practiceTargets: Target[] = [
  { id: "p1", label: "1", x: 82, y: 36 },
  { id: "p2", label: "2", x: 84, y: 73 },
  { id: "p3", label: "3", x: 36, y: 70 },
  { id: "p4", label: "4", x: 19, y: 52 },
  { id: "p5", label: "5", x: 52, y: 24 },
];

const partATargets: Target[] = [
  { id: "a1", label: "1", x: 20, y: 30 },
  { id: "a2", label: "2", x: 62, y: 16 },
  { id: "a3", label: "3", x: 64, y: 55 },
  { id: "a4", label: "4", x: 31, y: 61 },
  { id: "a5", label: "5", x: 55, y: 81 },
  { id: "a6", label: "6", x: 84, y: 55 },
  { id: "a7", label: "7", x: 50, y: 48 },
  { id: "a8", label: "8", x: 12, y: 44 },
  { id: "a9", label: "9", x: 16, y: 18 },
  { id: "a10", label: "10", x: 39, y: 28 },
  { id: "a11", label: "11", x: 73, y: 35 },
  { id: "a12", label: "12", x: 88, y: 18 },
  { id: "a13", label: "13", x: 36, y: 84 },
  { id: "a14", label: "14", x: 12, y: 75 },
  { id: "a15", label: "15", x: 78, y: 82 },
];

const partBTargets: Target[] = [
  { id: "b1", label: "1", x: 24, y: 30 },
  { id: "b2", label: "ㄱ", x: 41, y: 28 },
  { id: "b3", label: "2", x: 68, y: 20 },
  { id: "b4", label: "ㄴ", x: 90, y: 34 },
  { id: "b5", label: "3", x: 64, y: 54 },
  { id: "b6", label: "ㄷ", x: 84, y: 55 },
  { id: "b7", label: "4", x: 31, y: 60 },
  { id: "b8", label: "ㄹ", x: 88, y: 78 },
  { id: "b9", label: "5", x: 54, y: 80 },
  { id: "b10", label: "ㅁ", x: 76, y: 79 },
  { id: "b11", label: "6", x: 12, y: 43 },
  { id: "b12", label: "ㅂ", x: 38, y: 90 },
  { id: "b13", label: "7", x: 49, y: 49 },
  { id: "b14", label: "ㅅ", x: 24, y: 85 },
  { id: "b15", label: "8", x: 14, y: 70 },
  { id: "b16", label: "ㅇ", x: 12, y: 20 },
];

export default function TrailMakingTestClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const patientId = searchParams.get("patientId") ?? "";
  const returnHref = patientId
    ? `/guardian/health-test?patientId=${patientId}`
    : "/guardian/health-test";

  const [phase, setPhase] = useState<Phase>("guide");
  const [targets, setTargets] = useState<Target[]>(practiceTargets);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [errors, setErrors] = useState(0);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [trials, setTrials] = useState<Trial[]>([]);

  const startedAtRef = useRef<number | null>(null);
  const selectedRef = useRef<string[]>([]);
  const errorsRef = useRef(0);
  const trialsRef = useRef<Trial[]>([]);

  const expected = targets[selectedIds.length];
  const progress = targets.length ? (selectedIds.length / targets.length) * 100 : 0;
  const totalSeconds = trials.reduce((sum, trial) => sum + trial.seconds, 0);
  const totalErrors = trials.reduce((sum, trial) => sum + trial.errors, 0);
  const score = Math.max(0, Math.min(100, Math.round(100 - Math.max(0, totalSeconds - 90) * 0.6 - totalErrors * 6)));

  useEffect(() => {
    if (startedAt === null) return;

    const timer = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 250);

    return () => window.clearInterval(timer);
  }, [startedAt]);

  function reset(nextTargets: Target[]) {
    setTargets(nextTargets);
    setSelectedIds([]);
    selectedRef.current = [];
    setErrors(0);
    errorsRef.current = 0;
    setWrongId(null);
    setSeconds(0);
    const now = Date.now();
    setStartedAt(now);
    startedAtRef.current = now;
  }

  function startPractice() {
    reset(practiceTargets);
    setPhase("practice");
  }

  function startPartA() {
    setTrials([]);
    trialsRef.current = [];
    reset(partATargets);
    setPhase("partA");
  }

  function startPartB() {
    reset(partBTargets);
    setPhase("partB");
  }

  function handleClick(target: Target) {
    if (!isPlaying(phase)) return;

    const current = selectedRef.current;
    const nextTarget = targets[current.length];

    if (!nextTarget) return;

    if (target.id !== nextTarget.id) {
      setWrongId(target.id);
      setErrors((value) => value + 1);
      errorsRef.current += 1;
      window.setTimeout(() => setWrongId(null), 350);
      return;
    }

    const nextSelected = [...current, target.id];
    selectedRef.current = nextSelected;
    setSelectedIds(nextSelected);

    if (nextSelected.length === targets.length) {
      finishTrial();
    }
  }

  function finishTrial() {
    const elapsed = Math.max(
      1,
      Math.round((Date.now() - (startedAtRef.current ?? Date.now())) / 1000)
    );
    setStartedAt(null);
    startedAtRef.current = null;
    setSeconds(elapsed);

    if (phase === "practice") {
      window.setTimeout(() => setPhase("practiceDone"), 500);
      return;
    }

    const trial: Trial = {
      name: phase === "partA" ? "A단계: 숫자 순서" : "B단계: 숫자·한글 교대",
      mode: phase === "partA" ? "number" : "mixed",
      count: targets.length,
      seconds: elapsed,
      errors: errorsRef.current,
    };

    const nextTrials = [...trialsRef.current, trial];
    trialsRef.current = nextTrials;
    setTrials(nextTrials);

    if (phase === "partA") {
      window.setTimeout(startPartB, 700);
      return;
    }

    if (patientId) {
      const finalSeconds = nextTrials.reduce((sum, item) => sum + item.seconds, 0);
      const finalErrors = nextTrials.reduce((sum, item) => sum + item.errors, 0);
      const finalScore = Math.max(
        0,
        Math.min(100, Math.round(100 - Math.max(0, finalSeconds - 90) * 0.6 - finalErrors * 6))
      );

      saveSeniorTestResult(patientId, {
        testId: "trail-making",
        score: finalScore,
        maxScore: 100,
        resultLabel: getSeniorResultLabel(finalScore),
        completedAt: new Date().toISOString(),
        durationSeconds: finalSeconds,
        note: JSON.stringify({ totalSeconds: finalSeconds, totalErrors: finalErrors, trials: nextTrials }),
      });
    }

    window.setTimeout(() => setPhase("result"), 500);
  }

  return (
    <>
      <header className="mb-4 rounded-3xl border border-[#ead7c8] bg-white px-5 py-4 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => router.push(returnHref)}
              className="whitespace-nowrap text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
            >
              ← 나가기
            </button>
            <div>
              <h1 className="font-bold text-slate-900">Trail Making</h1>
              <p className="mt-1 text-xs text-slate-400">{getPhaseLabel(phase)}</p>
            </div>
          </div>
          <button
            type="button"
            className="rounded-xl border border-transparent px-4 py-2 text-sm font-semibold text-slate-500"
          >
            ⓘ 검사 정보
          </button>
        </div>
      </header>

      {phase === "guide" && <GuideView onStart={startPractice} />}

      {phase === "practice" && (
        <SessionView
          title="▶ 연습해봅시다"
          description="숫자 1부터 순서대로 클릭하세요. 1→2→3→... 연습 5개로 익히십시오."
          mode="practice"
          targets={targets}
          selectedIds={selectedIds}
          expected={expected}
          wrongId={wrongId}
          progress={progress}
          seconds={seconds}
          errors={errors}
          onClickTarget={handleClick}
          onSkip={startPartA}
        />
      )}

      {phase === "practiceDone" && (
        <section className="rounded-3xl border border-[#ead7c8] bg-white px-5 py-12 text-center shadow-sm">
          <h2 className="text-2xl font-bold text-slate-900">연습 완료</h2>
          <p className="mt-3 text-sm text-slate-500">A단계 숫자 15개를 완료한 뒤 B단계 숫자·한글 교대 검사로 이어집니다.</p>
          <div className="mt-7 flex justify-center gap-3">
            <button type="button" onClick={startPractice} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-600">연습 다시하기</button>
            <button type="button" onClick={startPartA} className="rounded-xl bg-[#b85c3d] px-8 py-4 font-bold text-white">본 검사 시작 →</button>
          </div>
        </section>
      )}

      {phase === "partA" && (
        <SessionView
          title="● 실제 검사 진행 중"
          description="A단계: 1부터 15까지 숫자를 순서대로 클릭하세요."
          mode="number"
          targets={targets}
          selectedIds={selectedIds}
          expected={expected}
          wrongId={wrongId}
          progress={progress}
          seconds={seconds}
          errors={errors}
          onClickTarget={handleClick}
        />
      )}

      {phase === "partB" && (
        <SessionView
          title="● 실제 검사 진행 중"
          description="B단계: 1→ㄱ→2→ㄴ→3→ㄷ 순서로 번갈아 클릭하세요."
          mode="mixed"
          targets={targets}
          selectedIds={selectedIds}
          expected={expected}
          wrongId={wrongId}
          progress={progress}
          seconds={seconds}
          errors={errors}
          onClickTarget={handleClick}
        />
      )}

      {phase === "result" && (
        <ResultView patientId={patientId} score={score} trials={trials} totalSeconds={totalSeconds} totalErrors={totalErrors} onRestart={startPractice} />
      )}
    </>
  );
}

function GuideView({ onStart }: { onStart: () => void }) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-2xl font-bold text-slate-900">Trail Making 안내</h2>
      <p className="mt-2 text-sm leading-6 text-slate-500">검사를 시작하기 전에 어떤 검사인지, 무엇을 측정하는지 확인하세요.</p>
      <section className="mt-5 rounded-2xl border border-[#ead7c8] p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-slate-800">🧪 이 검사는 다음을 측정합니다</h3>
          <span className="rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-600">실행 기능</span>
        </div>
        <ul className="mt-4 list-inside list-disc space-y-2 text-sm text-slate-600">
          <li>실행 기능과 순차 처리 능력</li>
          <li>주의 전환과 인지적 유연성</li>
          <li>정신 운동 속도와 시각 탐색</li>
        </ul>
        <div className="mt-5 border-l-2 border-blue-500 bg-slate-50 px-4 py-3">
          <p className="font-semibold text-blue-800">Trail Making Test (TMT-A / TMT-B)</p>
          <p className="mt-2 text-sm leading-6 text-slate-500">A단계는 숫자를 순서대로, B단계는 숫자와 한글을 번갈아 연결합니다.</p>
        </div>
      </section>
      <section className="mt-4 rounded-2xl border border-[#ead7c8] p-5">
        <h3 className="font-bold text-slate-800">진행 순서</h3>
        <ol className="mt-4 list-inside list-decimal space-y-3 text-sm leading-6 text-slate-600">
          <li>연습에서는 1부터 5까지 순서대로 클릭합니다.</li>
          <li>본 검사 A단계에서는 1부터 15까지 순서대로 클릭합니다.</li>
          <li>본 검사 B단계에서는 1→ㄱ→2→ㄴ 순서로 클릭합니다.</li>
        </ol>
      </section>
      <button type="button" onClick={onStart} className="mt-6 rounded-xl bg-[#b85c3d] px-6 py-3 text-sm font-semibold text-white">→ 연습 시작</button>
    </section>
  );
}

function SessionView({
  title,
  description,
  mode,
  targets,
  selectedIds,
  expected,
  wrongId,
  progress,
  seconds,
  errors,
  onClickTarget,
  onSkip,
}: {
  title: string;
  description: string;
  mode: Mode;
  targets: Target[];
  selectedIds: string[];
  expected: Target | undefined;
  wrongId: string | null;
  progress: number;
  seconds: number;
  errors: number;
  onClickTarget: (target: Target) => void;
  onSkip?: () => void;
}) {
  const selectedTargets = selectedIds
    .map((id) => targets.find((target) => target.id === id))
    .filter((target): target is Target => Boolean(target));

  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-[#738178] p-5 text-white">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-bold">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-white/85">{description}</p>
          </div>
          {onSkip && <button type="button" onClick={onSkip} className="w-fit rounded-xl border border-white/30 px-4 py-2 text-sm font-semibold text-white">⏭ 연습 건너뛰기</button>}
        </div>
      </section>

      <RuleCard mode={mode} />

      <section className="rounded-3xl border border-[#ead7c8] bg-white px-4 py-3 shadow-sm">
        <div className="grid gap-3 lg:grid-cols-[auto_1fr_auto] lg:items-center">
          <span className="w-fit rounded-lg border border-purple-200 bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-600">{getModeBadge(mode)}</span>
          <div className="flex items-center gap-3">
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-purple-500 to-emerald-400" style={{ width: `${progress}%` }} /></div>
            <span className="min-w-20 text-center text-xs font-semibold text-slate-500">{selectedIds.length} / {targets.length} 완료</span>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            <Stat label="남은 일" value={`${targets.length - selectedIds.length}`} className="text-purple-600" />
            <Stat label="경과 시간" value={`${seconds}초`} className="text-orange-500" />
            <Stat label="오클릭" value={`${errors}회`} className={errors > 0 ? "text-red-500" : "text-slate-500"} />
            <Stat label="다음 목표" value={expected?.label ?? "완료"} className="text-emerald-600" />
          </div>
        </div>
      </section>

      <section className="flex justify-center rounded-3xl border border-dashed border-[#ead7c8] bg-[#fffaf6] p-4 sm:p-8">
        <div className="relative h-[520px] w-full max-w-3xl rounded-3xl bg-white shadow-sm">
          <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
            {selectedTargets.slice(1).map((target, index) => {
              const previous = selectedTargets[index];
              return <line key={`${previous.id}-${target.id}`} x1={`${previous.x}%`} y1={`${previous.y}%`} x2={`${target.x}%`} y2={`${target.y}%`} stroke="#8b5cf6" strokeWidth="3" strokeLinecap="round" opacity="0.75" />;
            })}
          </svg>
          {targets.map((target) => {
            const selectedIndex = selectedIds.indexOf(target.id);
            const isSelected = selectedIndex !== -1;
            const isExpected = expected?.id === target.id;
            const isWrong = wrongId === target.id;
            return (
              <button
                key={target.id}
                type="button"
                onClick={() => onClickTarget(target)}
                className={`absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 bg-white text-lg font-black shadow-md transition ${isWrong ? "border-red-400 text-red-600 shadow-red-200" : isSelected ? "border-purple-500 bg-purple-50 text-purple-600 shadow-purple-200" : isExpected ? "border-emerald-500 text-slate-900 shadow-emerald-200" : "border-slate-300 text-slate-900 hover:border-[#b85c3d]"}`}
                style={{ left: `${target.x}%`, top: `${target.y}%` }}
              >
                {target.label}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function RuleCard({ mode }: { mode: Mode }) {
  const mixed = mode === "mixed";
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-4 shadow-sm">
      <h2 className="font-bold text-purple-700">💡 🎯 연결 규칙</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border-l-4 border-blue-400 bg-blue-50 px-4 py-3"><p className="font-bold text-blue-600">{mixed ? "숫자 → 한글 → 숫자" : "숫자 순서대로"}</p><p className="text-sm text-slate-500">{mixed ? "1→ㄱ→2→ㄴ→3→ㄷ" : "1→2→3→4→5"}</p></div>
        <div className="rounded-xl border-l-4 border-emerald-400 bg-emerald-50 px-4 py-3"><p className="font-bold text-emerald-600">초록색 테두리</p><p className="text-sm text-slate-500">다음에 클릭할 원입니다.</p></div>
      </div>
      <p className="mt-3 rounded-lg bg-amber-100 px-3 py-2 text-xs text-amber-700">최대한 빠르게, 그러나 정확하게 클릭하세요. 시간과 오클릭이 점수에 반영됩니다.</p>
    </section>
  );
}

function ResultView({ patientId, score, trials, totalSeconds, totalErrors, onRestart }: { patientId: string; score: number; trials: Trial[]; totalSeconds: number; totalErrors: number; onRestart: () => void }) {
  const dashboardHref = patientId ? `/guardian/health-test?patientId=${patientId}` : "/guardian/health-test";
  const patientHref = patientId ? `/guardian/patients/${patientId}?tab=senior-care` : "/guardian/patients";
  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-400">검사 완료</p>
        <div className="mt-2 flex items-end gap-2"><p className="text-6xl font-black text-blue-500">{score}</p><p className="pb-2 text-2xl text-slate-500">/ 100</p></div>
        <div className="mt-3 flex flex-wrap gap-2"><ResultBadge label={getSeniorResultLabel(score)} score={score} /><span className="rounded-md border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-600">실행 기능 측정</span></div>
      </section>
      <section className="grid gap-4 xl:grid-cols-2">
        <SummaryBox label="총 소요 시간" value={`${totalSeconds}초`} />
        <SummaryBox label="총 오클릭" value={`${totalErrors}회`} />
      </section>
      <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <header className="border-b border-[#ead7c8] px-5 py-4"><h2 className="font-bold text-slate-800">검사 항목별 결과</h2></header>
        <div className="space-y-3 p-4">{trials.map((trial) => <article key={trial.name} className="rounded-2xl bg-slate-50 p-4"><p className="font-bold text-slate-800">{trial.name}</p><p className="mt-2 text-sm text-slate-500">{trial.count}개 완료 · {trial.seconds}초 · 오클릭 {trial.errors}회</p></article>)}</div>
      </section>
      <div className="flex flex-wrap gap-3"><Link href={dashboardHref} className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white">검사 대시보드로</Link><Link href={patientHref} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700">환자 시니어케어 보기</Link><button type="button" onClick={onRestart} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700">다시 검사</button></div>
    </div>
  );
}

function Stat({ label, value, className }: { label: string; value: string; className: string }) {
  return <div><p className="text-slate-400">{label}</p><p className={`mt-1 font-bold ${className}`}>{value}</p></div>;
}

function SummaryBox({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-[#ead7c8] bg-white px-5 py-5 shadow-sm"><p className="text-xs text-slate-400">{label}</p><p className="mt-2 text-2xl font-bold text-slate-900">{value}</p></div>;
}

function ResultBadge({ label, score }: { label: string; score: number }) {
  const className = score >= 80 ? "border-green-200 bg-green-50 text-green-600" : score >= 60 ? "border-amber-200 bg-amber-50 text-amber-600" : "border-red-200 bg-red-50 text-red-600";
  return <span className={`rounded-md border px-3 py-1 text-xs font-semibold ${className}`}>{label}</span>;
}

function isPlaying(phase: Phase) {
  return phase === "practice" || phase === "partA" || phase === "partB";
}

function getModeBadge(mode: Mode) {
  if (mode === "number") return "A단계 (숫자 1~15)";
  if (mode === "mixed") return "B단계 (숫자 ↔ 한글)";
  return "연습 (1~5)";
}

function getPhaseLabel(phase: Phase) {
  if (phase === "guide") return "검사 안내";
  if (phase === "practice") return "연습 단계 (점수 미반영)";
  if (phase === "practiceDone") return "연습 완료";
  if (phase === "partA") return "A단계 진행 중";
  if (phase === "partB") return "B단계 진행 중";
  return "검사 결과";
}
