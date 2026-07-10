"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  getSeniorResultLabel,
  saveSeniorTestResult,
} from "../../../_lib/seniorCare";

type Phase = "guide" | "practice" | "practice-result" | "main" | "result";
type Status = "watch" | "input" | "success" | "failed" | "idle";

type Attempt = {
  length: number;
  success: boolean;
  sequence: number[];
  selected: number[];
  completedAt: string;
};

type ResultPayload = {
  patientId: string;
  testId: "corsi";
  startedAt: string;
  completedAt: string;
  score: number;
  maxSpan: number;
  attempts: Attempt[];
  correctAttempts: number;
  failedAttempts: number;
  measuredDomains: {
    memory: number;
    attention: null;
    executive: null;
    visuospatial: null;
  };
};

const RESULT_STORAGE_KEY = "careadvisor:guardian:corsi-results:v1";
const PRACTICE_LENGTH = 3;
const START_LENGTH = 3;
const MAX_LENGTH = 9;
const MAX_FAILS = 2;
const FLASH_MS = 650;
const GAP_MS = 300;

const blockPositions = [
  { top: "12%", left: "9%" },
  { top: "7%", left: "54%" },
  { top: "22%", left: "79%" },
  { top: "37%", left: "24%" },
  { top: "42%", left: "64%" },
  { top: "61%", left: "14%" },
  { top: "59%", left: "79%" },
  { top: "72%", left: "48%" },
  { top: "86%", left: "38%" },
];

export default function CorsiTestClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const patientId = searchParams.get("patientId") ?? "";
  const returnHref = patientId
    ? `/guardian/health-test?patientId=${patientId}`
    : "/guardian/health-test";

  const [phase, setPhase] = useState<Phase>("guide");
  const [status, setStatus] = useState<Status>("idle");
  const [sequence, setSequence] = useState<number[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [activeBlock, setActiveBlock] = useState<number | null>(null);
  const [clickedBlock, setClickedBlock] = useState<number | null>(null);
  const [wrongBlock, setWrongBlock] = useState<number | null>(null);
  const [length, setLength] = useState(START_LENGTH);
  const [maxSpan, setMaxSpan] = useState(0);
  const [failStreak, setFailStreak] = useState(0);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [notice, setNotice] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const [result, setResult] = useState<ResultPayload | null>(null);

  const phaseRef = useRef<Phase>("guide");
  const statusRef = useRef<Status>("idle");
  const sequenceRef = useRef<number[]>([]);
  const selectedRef = useRef<number[]>([]);
  const lengthRef = useRef(START_LENGTH);
  const maxSpanRef = useRef(0);
  const failStreakRef = useRef(0);
  const attemptsRef = useRef<Attempt[]>([]);
  const startedAtRef = useRef("");
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    return () => {
      clearTimers();
      window.speechSynthesis?.cancel();
    };
  }, []);

  function clearTimers() {
    timersRef.current.forEach((timer) => clearTimeout(timer));
    timersRef.current = [];
  }

  function schedule(callback: () => void, delay: number) {
    const timer = setTimeout(callback, delay);
    timersRef.current.push(timer);
  }

  function resetRound() {
    setSequence([]);
    setSelected([]);
    setActiveBlock(null);
    setClickedBlock(null);
    setWrongBlock(null);
    sequenceRef.current = [];
    selectedRef.current = [];
  }

  function speakGuide() {
    if (!("speechSynthesis" in window)) {
      setNotice("현재 브라우저에서는 음성 안내를 지원하지 않습니다.");
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(
      "코르시 블록 검사입니다. 블록이 반짝이는 순서를 기억하세요. 반짝임이 끝나면 같은 순서대로 블록을 클릭하세요. 본 검사는 세 칸부터 시작하고 성공할 때마다 길이가 늘어납니다. 두 번 연속 실패하면 종료됩니다."
    );
    utterance.lang = "ko-KR";
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
    setNotice("음성 안내를 재생하고 있습니다.");
  }

  function startPractice() {
    clearTimers();
    resetRound();
    setPhase("practice");
    phaseRef.current = "practice";
    playRound(PRACTICE_LENGTH, "practice");
  }

  function skipPractice() {
    clearTimers();
    resetRound();
    setPhase("practice-result");
    phaseRef.current = "practice-result";
    setStatus("idle");
  }

  function startMain() {
    clearTimers();
    resetRound();

    setPhase("main");
    phaseRef.current = "main";
    setLength(START_LENGTH);
    setMaxSpan(0);
    setFailStreak(0);
    setAttempts([]);

    lengthRef.current = START_LENGTH;
    maxSpanRef.current = 0;
    failStreakRef.current = 0;
    attemptsRef.current = [];
    startedAtRef.current = new Date().toISOString();

    playRound(START_LENGTH, "main");
  }

  function playRound(roundLength: number, targetPhase: "practice" | "main") {
    clearTimers();
    resetRound();

    const nextSequence = createSequence(roundLength);
    sequenceRef.current = nextSequence;
    setSequence(nextSequence);
    setStatus("watch");
    statusRef.current = "watch";

    let cursor = 0;

    schedule(function flashNext() {
      if (phaseRef.current !== targetPhase) return;

      if (cursor >= nextSequence.length) {
        setActiveBlock(null);
        setStatus("input");
        statusRef.current = "input";
        return;
      }

      setActiveBlock(nextSequence[cursor]);
      schedule(() => setActiveBlock(null), FLASH_MS);
      cursor += 1;
      schedule(flashNext, FLASH_MS + GAP_MS);
    }, 700);
  }

  function clickBlock(blockIndex: number) {
    if (statusRef.current !== "input") return;

    const currentSequence = sequenceRef.current;
    const currentSelected = selectedRef.current;
    const expected = currentSequence[currentSelected.length];
    const nextSelected = [...currentSelected, blockIndex];

    setClickedBlock(blockIndex);
    schedule(() => setClickedBlock(null), 180);

    selectedRef.current = nextSelected;
    setSelected(nextSelected);

    if (blockIndex !== expected) {
      setWrongBlock(blockIndex);
      setStatus("failed");
      statusRef.current = "failed";
      schedule(() => finishRound(false, nextSelected), 550);
      return;
    }

    if (nextSelected.length === currentSequence.length) {
      setStatus("success");
      statusRef.current = "success";
      schedule(() => finishRound(true, nextSelected), 550);
    }
  }

  function finishRound(success: boolean, selectedBlocks: number[]) {
    const currentPhase = phaseRef.current;
    const currentLength = sequenceRef.current.length;

    if (currentPhase === "practice") {
      setStatus(success ? "success" : "failed");
      schedule(() => {
        setPhase("practice-result");
        phaseRef.current = "practice-result";
        setStatus("idle");
      }, 650);
      return;
    }

    if (currentPhase !== "main") return;

    const attempt: Attempt = {
      length: currentLength,
      success,
      sequence: sequenceRef.current,
      selected: selectedBlocks,
      completedAt: new Date().toISOString(),
    };

    const nextAttempts = [...attemptsRef.current, attempt];
    attemptsRef.current = nextAttempts;
    setAttempts(nextAttempts);

    if (success) {
      const nextMaxSpan = Math.max(maxSpanRef.current, currentLength);
      maxSpanRef.current = nextMaxSpan;
      failStreakRef.current = 0;
      setMaxSpan(nextMaxSpan);
      setFailStreak(0);

      if (currentLength >= MAX_LENGTH) {
        schedule(finishMain, 900);
        return;
      }

      const nextLength = Math.min(MAX_LENGTH, currentLength + 1);
      lengthRef.current = nextLength;
      setLength(nextLength);
      schedule(() => playRound(nextLength, "main"), 1100);
      return;
    }

    const nextFailStreak = failStreakRef.current + 1;
    failStreakRef.current = nextFailStreak;
    setFailStreak(nextFailStreak);

    if (nextFailStreak >= MAX_FAILS) {
      schedule(finishMain, 900);
      return;
    }

    schedule(() => playRound(currentLength, "main"), 1100);
  }

  function finishMain() {
    clearTimers();
    resetRound();

    const payload = buildResult(
      patientId,
      startedAtRef.current || new Date().toISOString(),
      maxSpanRef.current,
      attemptsRef.current
    );

    setResult(payload);
    saveDetailedResult(payload);

    if (patientId) {
      saveSeniorTestResult(patientId, {
        testId: "corsi",
        score: payload.score,
        maxScore: 100,
        resultLabel: getSeniorResultLabel(payload.score),
        completedAt: payload.completedAt,
        durationSeconds: Math.max(
          1,
          Math.round((Date.now() - new Date(payload.startedAt).getTime()) / 1000)
        ),
        note: JSON.stringify({
          maxSpan: payload.maxSpan,
          attempts: payload.attempts.length,
          correctAttempts: payload.correctAttempts,
          failedAttempts: payload.failedAttempts,
        }),
      });
    }

    setPhase("result");
    phaseRef.current = "result";
    setStatus("idle");
  }

  return (
    <>
      <header className="mb-4 rounded-3xl border border-[#ead7c8] bg-white px-5 py-4 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => {
                clearTimers();
                router.push(returnHref);
              }}
              className="whitespace-nowrap text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
            >
              ← 나가기
            </button>

            <div>
              <h1 className="font-bold text-slate-900">Corsi 블록</h1>
              <p className="mt-1 text-xs text-slate-400">{getPhaseLabel(phase)}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowInfo(true)}
              className="rounded-xl border border-transparent px-4 py-2 text-sm font-semibold text-slate-500 transition hover:border-[#ead7c8] hover:text-[#b85c3d]"
            >
              ⓘ 검사 정보
            </button>

            {(phase === "practice" || phase === "main") && (
              <button
                type="button"
                onClick={speakGuide}
                className="rounded-xl border border-[#ead7c8] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
              >
                🔊 지시 다시 듣기
              </button>
            )}

            {phase === "practice" && (
              <button
                type="button"
                onClick={skipPractice}
                className="rounded-xl border border-[#ead7c8] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
              >
                ⏭ 연습 건너뛰기
              </button>
            )}
          </div>
        </div>
      </header>

      {phase === "guide" && (
        <GuideView notice={notice} onSpeak={speakGuide} onStart={startPractice} />
      )}

      {phase === "practice" && (
        <SessionView
          mode="practice"
          status={status}
          activeBlock={activeBlock}
          clickedBlock={clickedBlock}
          wrongBlock={wrongBlock}
          selected={selected}
          sequenceLength={PRACTICE_LENGTH}
          maxSpan={0}
          failStreak={0}
          attempts={[]}
          onBlockClick={clickBlock}
        />
      )}

      {phase === "practice-result" && (
        <PracticeResultView onRestart={startPractice} onStartMain={startMain} />
      )}

      {phase === "main" && (
        <SessionView
          mode="main"
          status={status}
          activeBlock={activeBlock}
          clickedBlock={clickedBlock}
          wrongBlock={wrongBlock}
          selected={selected}
          sequenceLength={length}
          maxSpan={maxSpan}
          failStreak={failStreak}
          attempts={attempts}
          onBlockClick={clickBlock}
        />
      )}

      {phase === "result" && result && (
        <ResultView payload={result} patientId={patientId} onRestart={startPractice} />
      )}

      {showInfo && <InfoModal onClose={() => setShowInfo(false)} />}
    </>
  );
}

function GuideView({
  notice,
  onSpeak,
  onStart,
}: {
  notice: string;
  onSpeak: () => void;
  onStart: () => void;
}) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-2xl font-bold text-slate-900">Corsi 블록 안내</h2>
      <p className="mt-2 text-sm leading-6 text-slate-500">
        검사를 시작하기 전에 어떤 검사인지, 무엇을 측정하는지 확인하세요. 준비가 되면 연습 시작을 눌러 짧은 연습을 진행한 뒤 본 검사로 넘어갑니다.
      </p>

      <section className="mt-5 rounded-2xl border border-[#ead7c8] p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-slate-800">🧪 이 검사는 다음을 측정합니다</h3>
          <span className="rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-600">기억력</span>
        </div>
        <ul className="mt-4 list-inside list-disc space-y-2 text-sm text-slate-600">
          <li>시공간 작업 기억</li>
          <li>단기 기억 용량</li>
          <li>순서 유지와 재현 능력</li>
        </ul>
        <div className="mt-5 border-l-2 border-blue-500 bg-slate-50 px-4 py-3">
          <p className="font-semibold text-blue-800">Corsi Block-Tapping Test</p>
          <p className="mt-1 text-xs italic text-slate-500">Corsi (1972), Kessels, van Zandvoort et al. (2000) 참고</p>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            화면의 블록이 반짝이는 순서를 기억한 뒤 같은 순서로 재현하여 시공간 작업 기억을 관찰하는 검사입니다.
          </p>
        </div>
        <p className="mt-4 text-xs text-slate-400">⚠ 이 검사는 참고용이며 의료 진단을 대체하지 않습니다.</p>
      </section>

      <section className="mt-4 rounded-2xl border border-[#ead7c8] p-5">
        <h3 className="font-bold text-slate-800">진행 순서</h3>
        <ol className="mt-4 list-inside list-decimal space-y-3 text-sm leading-6 text-slate-600">
          <li>블록이 노란색으로 반짝이는 순서를 기억합니다.</li>
          <li>반짝임이 끝나면 같은 순서대로 블록을 클릭합니다.</li>
          <li>본 검사는 3칸부터 시작하고 성공할 때마다 4칸, 5칸으로 늘어납니다.</li>
          <li>2번 연속 실패하면 검사가 종료됩니다.</li>
        </ol>
      </section>

      <div className="mt-5">
        <p className="text-sm text-slate-500">💡 음성 안내가 부담스러우면 화면의 글을 읽어도 됩니다.</p>
        {notice && <p className="mt-2 text-xs text-purple-600">{notice}</p>}
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={onSpeak} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]">🔊 음성 안내 듣기</button>
          <button type="button" onClick={onStart} className="rounded-xl bg-[#b85c3d] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]">→ 연습 시작</button>
        </div>
      </div>
    </section>
  );
}

function SessionView({
  mode,
  status,
  activeBlock,
  clickedBlock,
  wrongBlock,
  selected,
  sequenceLength,
  maxSpan,
  failStreak,
  attempts,
  onBlockClick,
}: {
  mode: "practice" | "main";
  status: Status;
  activeBlock: number | null;
  clickedBlock: number | null;
  wrongBlock: number | null;
  selected: number[];
  sequenceLength: number;
  maxSpan: number;
  failStreak: number;
  attempts: Attempt[];
  onBlockClick: (blockIndex: number) => void;
}) {
  return (
    <div className="space-y-4">
      <section className={`rounded-3xl p-5 ${mode === "practice" ? "bg-[#738178] text-white" : "border border-amber-200 bg-amber-50 text-slate-800"}`}>
        <h2 className="font-bold">{mode === "practice" ? "▶ 연습해봅시다" : "● 실제 검사 진행 중"}</h2>
        <p className={`mt-2 text-sm leading-6 ${mode === "practice" ? "text-white/85" : "text-slate-600"}`}>
          블록이 반짝이는 순서를 기억하세요. 반짝임이 끝나면 같은 순서대로 블록을 클릭하세요.
          {mode === "practice" ? " 연습 1회를 진행합니다." : " 성공하면 길이가 늘어나고, 두 번 연속 실패하면 종료됩니다."}
        </p>
      </section>

      <MemoryRuleCard />

      <section className="rounded-3xl border border-[#ead7c8] bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap gap-5 text-xs">
          <Stat label="현재 상태" value={getStatusLabel(status)} className={status === "input" ? "text-purple-600" : status === "success" ? "text-emerald-600" : status === "failed" ? "text-red-500" : "text-slate-500"} />
          <Stat label="시퀀스 길이" value={`${sequenceLength}`} className="text-purple-600" />
          <Stat label="입력 진행" value={`${selected.length} / ${sequenceLength}`} className="text-blue-500" />
          {mode === "main" && <Stat label="연속 실패" value={`${failStreak} / 2`} className={failStreak > 0 ? "text-red-500" : "text-slate-500"} />}
          {mode === "main" && <Stat label="성공한 최대 길이" value={`${maxSpan}`} className="text-emerald-600" />}
          {mode === "main" && <Stat label="시행 수" value={`${attempts.length}`} className="text-slate-700" />}
        </div>
      </section>

      <section className="flex justify-center rounded-3xl border border-dashed border-[#ead7c8] bg-[#fffaf6] p-4 sm:p-8">
        <div className="relative h-[360px] w-full max-w-xl rounded-3xl bg-slate-800 shadow-xl">
          {blockPositions.map((position, blockIndex) => {
            const isActive = activeBlock === blockIndex;
            const isClicked = clickedBlock === blockIndex;
            const isWrong = wrongBlock === blockIndex;
            const selectedOrder = selected.indexOf(blockIndex);
            const wasSelected = selectedOrder !== -1;

            return (
              <button
                key={blockIndex}
                type="button"
                aria-label={`블록 ${blockIndex + 1}`}
                onPointerDown={() => onBlockClick(blockIndex)}
                className={`absolute flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl border transition ${
                  isWrong
                    ? "border-red-300 bg-red-400 shadow-lg shadow-red-300"
                    : isActive
                      ? "border-yellow-200 bg-yellow-300 shadow-xl shadow-yellow-300"
                      : isClicked || wasSelected
                        ? "border-purple-300 bg-purple-400 shadow-lg shadow-purple-300"
                        : "border-slate-500 bg-slate-500 shadow-lg shadow-black/30 hover:bg-slate-400"
                }`}
                style={{ top: position.top, left: position.left }}
              >
                {wasSelected && <span className="text-sm font-bold text-white">{selectedOrder + 1}</span>}
              </button>
            );
          })}
        </div>
      </section>

      <p className="text-center text-sm text-slate-500">
        {status === "watch" && "블록이 반짝이는 순서를 기억하세요."}
        {status === "input" && "같은 순서대로 블록을 클릭하세요."}
        {status === "success" && "성공했습니다. 다음 단계로 넘어갑니다."}
        {status === "failed" && "순서가 다릅니다. 다음 시행을 준비합니다."}
      </p>
    </div>
  );
}

function MemoryRuleCard() {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-4 shadow-sm">
      <h2 className="font-bold text-purple-700">💡 🎯 기억 & 재현 규칙</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="flex items-center gap-3 rounded-xl border-l-4 border-amber-400 bg-amber-50 px-4 py-3">
          <span className="text-2xl">👀</span>
          <div><p className="font-bold text-amber-600">먼저 관찰</p><p className="text-sm text-slate-500">→ 블록이 반짝이는 순서를 기억</p></div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border-l-4 border-purple-400 bg-purple-50 px-4 py-3">
          <span className="text-2xl">🖱</span>
          <div><p className="font-bold text-purple-600">재현</p><p className="text-sm text-slate-500">→ 같은 순서로 블록 클릭</p></div>
        </div>
      </div>
      <p className="mt-3 rounded-lg bg-amber-100 px-3 py-2 text-xs text-amber-700">💡 성공하면 길이가 늘어나고, 2번 연속 실패하면 종료됩니다.</p>
    </section>
  );
}

function PracticeResultView({ onRestart, onStartMain }: { onRestart: () => void; onStartMain: () => void }) {
  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-[#738178] p-5 text-white"><h2 className="font-bold">▶ 연습 완료</h2><p className="mt-2 text-sm text-white/85">준비가 되면 본 검사를 시작하세요.</p></section>
      <section className="rounded-3xl border border-[#ead7c8] bg-white px-5 py-12 text-center shadow-sm">
        <h2 className="text-2xl font-bold text-slate-900">연습 완료! 👍</h2>
        <p className="mt-6 font-semibold text-slate-700">이제 본 검사를 시작합니다.</p>
        <p className="mt-2 text-sm text-slate-400">3칸부터 시작하며 성공할 때마다 길이가 늘어납니다. 2번 연속 실패하면 종료됩니다.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={onRestart} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]">연습 다시하기</button>
          <button type="button" onClick={onStartMain} className="rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-8 py-4 font-bold text-white shadow-lg transition hover:opacity-90">본 검사 시작 →</button>
        </div>
      </section>
    </div>
  );
}

function ResultView({ payload, patientId, onRestart }: { payload: ResultPayload; patientId: string; onRestart: () => void }) {
  const label = getSeniorResultLabel(payload.score);
  const dashboardHref = patientId ? `/guardian/health-test?patientId=${patientId}` : "/guardian/health-test";
  const patientHref = patientId ? `/guardian/patients/${patientId}?tab=senior-care` : "/guardian/patients";

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <p className="text-sm text-slate-400">검사 일시: {formatDateTime(payload.completedAt)}</p>
            <div className="mt-2 flex items-end gap-2"><p className="text-6xl font-black text-purple-500">{payload.score}</p><p className="pb-2 text-2xl text-slate-500">/ 100</p></div>
            <div className="mt-3 flex flex-wrap gap-2"><ResultBadge label={label} score={payload.score} /><span className="rounded-md border border-purple-200 bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-600">기억력 측정</span></div>
          </div>
          <p className="max-w-md text-sm leading-6 text-slate-500">성공한 최대 시퀀스 길이와 실패 패턴을 바탕으로 시공간 작업 기억 상태를 관찰할 수 있습니다.</p>
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <header className="border-b border-[#ead7c8] px-5 py-4"><h2 className="font-bold text-slate-800">검사 요약</h2></header>
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <SummaryBox label="성공한 최대 길이" value={`${payload.maxSpan}`} />
            <SummaryBox label="전체 시행" value={`${payload.attempts.length}회`} />
            <SummaryBox label="성공 시행" value={`${payload.correctAttempts}회`} />
            <SummaryBox label="실패 시행" value={`${payload.failedAttempts}회`} />
          </div>
        </article>

        <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <header className="border-b border-[#ead7c8] px-5 py-4"><h2 className="font-bold text-slate-800">영역별 분석</h2></header>
          <div className="space-y-4 p-5">
            <DomainRow label="기억력" score={payload.measuredDomains.memory} />
            <DomainRow label="주의력" score={null} />
            <DomainRow label="실행 기능" score={null} />
            <DomainRow label="시공간 인식" score={null} />
          </div>
        </article>
      </section>

      <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <header className="border-b border-[#ead7c8] px-5 py-4"><h2 className="font-bold text-slate-800">검사 시행 내역</h2></header>
        <div className="space-y-3 p-4">
          {payload.attempts.map((attempt, index) => (
            <article key={`${attempt.completedAt}-${index}`} className="rounded-2xl bg-slate-50 p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><p className="font-bold text-slate-800">{index + 1}회차 · {attempt.length}칸</p><span className={`w-fit rounded-md border px-3 py-1 text-xs font-semibold ${attempt.success ? "border-green-200 bg-green-50 text-green-600" : "border-red-200 bg-red-50 text-red-600"}`}>{attempt.success ? "성공" : "실패"}</span></div>
              <p className="mt-2 text-sm text-slate-500">제시 순서: {attempt.sequence.map((block) => block + 1).join(" → ")}</p>
              <p className="mt-1 text-sm text-slate-500">입력 순서: {attempt.selected.length === 0 ? "입력 없음" : attempt.selected.map((block) => block + 1).join(" → ")}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-3xl bg-[#738178] p-5 text-white"><h2 className="font-bold">ⓘ 이 결과는 참고용입니다</h2><p className="mt-2 text-sm leading-6 text-white/85">추후 백엔드 API에서 원시 입력 순서, 반응 시간, 시퀀스 길이별 성공 여부, AI 분석 결과를 받아 이 화면에 표시하도록 연결할 수 있습니다.</p></section>
      <div className="flex flex-wrap gap-3"><Link href={dashboardHref} className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white">검사 대시보드로</Link><Link href={patientHref} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700">환자 시니어케어 보기</Link><button type="button" onClick={onRestart} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700">다시 검사</button></div>
    </div>
  );
}

function InfoModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4" role="dialog" aria-modal="true">
      <button type="button" aria-label="검사 정보 닫기" onClick={onClose} className="absolute inset-0 h-full w-full cursor-default" />
      <section className="relative z-10 w-full max-w-lg rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-bold text-slate-900">Corsi 블록 검사 정보</h2><p className="mt-2 text-sm leading-6 text-slate-500">블록이 반짝이는 순서를 기억하고 같은 순서대로 클릭하면서 시공간 작업 기억과 단기 기억 용량을 관찰합니다.</p></div><button type="button" onClick={onClose} className="text-2xl text-slate-400">×</button></div>
        <div className="mt-5 space-y-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600"><p>· 연습: 3칸 1회</p><p>· 본 검사: 3칸부터 시작</p><p>· 성공 시 시퀀스 길이 +1</p><p>· 2번 연속 실패 시 종료</p><p>· 결과는 의료 진단이 아닌 참고 자료</p></div>
      </section>
    </div>
  );
}

function Stat({ label, value, className }: { label: string; value: string; className: string }) {
  return <div><p className="text-slate-400">{label}</p><p className={`mt-1 font-bold ${className}`}>{value}</p></div>;
}

function SummaryBox({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-4"><p className="text-xs text-slate-400">{label}</p><p className="mt-2 text-2xl font-bold text-slate-900">{value}</p></div>;
}

function ResultBadge({ label, score }: { label: string; score: number }) {
  const className = score >= 80 ? "border-green-200 bg-green-50 text-green-600" : score >= 60 ? "border-amber-200 bg-amber-50 text-amber-600" : "border-red-200 bg-red-50 text-red-600";
  return <span className={`rounded-md border px-3 py-1 text-xs font-semibold ${className}`}>{label}</span>;
}

function DomainRow({ label, score }: { label: string; score: number | null }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-4"><p className={`font-semibold ${score === null ? "text-slate-400" : "text-slate-800"}`}>{label}</p><p className={`font-bold ${score === null ? "text-slate-300" : score >= 6 ? "text-purple-500" : "text-red-500"}`}>{score === null ? "미측정" : `${score.toFixed(1)} / 10`}</p></div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">{score !== null && <div className={`h-full rounded-full ${score >= 6 ? "bg-purple-500" : "bg-red-500"}`} style={{ width: `${score * 10}%` }} />}</div>
    </div>
  );
}

function createSequence(length: number) {
  const result: number[] = [];
  while (result.length < length) {
    const nextBlock = Math.floor(Math.random() * blockPositions.length);
    if (nextBlock !== result[result.length - 1]) result.push(nextBlock);
  }
  return result;
}

function buildResult(patientId: string, startedAt: string, maxSpan: number, attempts: Attempt[]): ResultPayload {
  const score = Math.max(0, Math.min(100, Math.round((maxSpan / MAX_LENGTH) * 100)));
  const correctAttempts = attempts.filter((attempt) => attempt.success).length;
  return {
    patientId,
    testId: "corsi",
    startedAt,
    completedAt: new Date().toISOString(),
    score,
    maxSpan,
    attempts,
    correctAttempts,
    failedAttempts: attempts.length - correctAttempts,
    measuredDomains: {
      memory: score / 10,
      attention: null,
      executive: null,
      visuospatial: null,
    },
  };
}

function saveDetailedResult(payload: ResultPayload) {
  try {
    const saved = window.localStorage.getItem(RESULT_STORAGE_KEY);
    const previous = saved ? (JSON.parse(saved) as ResultPayload[]) : [];
    window.localStorage.setItem(RESULT_STORAGE_KEY, JSON.stringify([payload, ...previous].slice(0, 50)));
  } catch {
    // 로컬 저장 실패는 검사 완료 화면을 막지 않습니다.
  }
}

function getStatusLabel(status: Status) {
  if (status === "watch") return "관찰";
  if (status === "input") return "입력";
  if (status === "success") return "성공";
  if (status === "failed") return "실패";
  return "대기";
}

function getPhaseLabel(phase: Phase) {
  if (phase === "guide") return "검사 안내";
  if (phase === "practice") return "연습 단계 (점수 미반영)";
  if (phase === "practice-result") return "연습 완료";
  if (phase === "main") return "본 검사 진행 중";
  return "검사 결과";
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
