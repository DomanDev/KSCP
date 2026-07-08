"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

import { getSeniorResultLabel, saveSeniorTestResult } from "../../../_lib/seniorCare";

type Phase = "guide" | "numbersPractice" | "handsPractice" | "practiceDone" | "numbersMain" | "handsMain" | "result";
type HandLine = { x1: number; y1: number; x2: number; y2: number };
type Trial = { phase: "practice" | "main"; targetTime: string; placedNumbers: number; hands: number; seconds: number };

const SIZE = 360;
const CENTER = 180;
const RADIUS = 130;
const SLOT_RADIUS = 145;
const NUMBERS = Array.from({ length: 12 }, (_, index) => index + 1);
const TIMES = ["2시 30분", "7시 35분", "10시 10분", "4시 45분", "11시 20분"];

function shuffle<T>(items: T[]) {
  return [...items].sort(() => Math.random() - 0.5);
}

function pickTime(exclude?: string) {
  const pool = TIMES.filter((time) => time !== exclude);
  return (pool.length ? pool : TIMES)[Math.floor(Math.random() * (pool.length || TIMES.length))];
}

function getPoint(number: number) {
  const angle = ((number % 12) / 12) * Math.PI * 2 - Math.PI / 2;
  return { x: CENTER + Math.cos(angle) * SLOT_RADIUS, y: CENTER + Math.sin(angle) * SLOT_RADIUS };
}

export default function ClockDrawingTestClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const patientId = searchParams.get("patientId") ?? "";
  const returnHref = patientId ? `/guardian/health-test?patientId=${patientId}` : "/guardian/health-test";
  const initialTime = useMemo(() => pickTime(), []);

  const [phase, setPhase] = useState<Phase>("guide");
  const [palette, setPalette] = useState(() => shuffle(NUMBERS));
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null);
  const [placedNumbers, setPlacedNumbers] = useState<Record<number, number>>({});
  const [practiceTime] = useState(initialTime);
  const [mainTime, setMainTime] = useState(() => pickTime(initialTime));
  const [hands, setHands] = useState<HandLine[]>([]);
  const [draftHand, setDraftHand] = useState<HandLine | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [trials, setTrials] = useState<Trial[]>([]);

  const phaseRef = useRef<Phase>("guide");
  const placedRef = useRef<Record<number, number>>({});
  const handsRef = useRef<HandLine[]>([]);
  const startRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  const targetTime = phase === "numbersMain" || phase === "handsMain" || phase === "result" ? mainTime : practiceTime;
  const placedCount = Object.keys(placedNumbers).length;
  const handsCount = hands.length;
  const totalSeconds = trials.reduce((sum, trial) => sum + trial.seconds, 0);
  const finalScore = Math.max(0, Math.min(100, Math.round(80 + Math.min(15, trials.length * 7) - Math.max(0, totalSeconds - 180) * 0.15)));

  function changePhase(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }

  function startTimer() {
    if (timerRef.current) window.clearInterval(timerRef.current);
    startRef.current = Date.now();
    setSeconds(0);
    timerRef.current = window.setInterval(() => {
      if (startRef.current) setSeconds(Math.floor((Date.now() - startRef.current) / 1000));
    }, 250);
  }

  function stopTimer() {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }

  function resetBoard() {
    setPalette(shuffle(NUMBERS));
    setSelectedNumber(null);
    setPlacedNumbers({});
    placedRef.current = {};
    setHands([]);
    handsRef.current = [];
    setDraftHand(null);
  }

  function startPractice() {
    resetBoard();
    changePhase("numbersPractice");
    startTimer();
  }

  function startMain() {
    resetBoard();
    setMainTime(pickTime(practiceTime));
    changePhase("numbersMain");
    startTimer();
  }

  function restartCurrent() {
    if (phaseRef.current.includes("Practice")) startPractice();
    if (phaseRef.current.includes("Main")) startMain();
  }

  function placeNumber(slot: number) {
    if (!isNumberPhase(phaseRef.current) || selectedNumber === null) return;
    const next = { ...placedRef.current };
    Object.keys(next).forEach((key) => {
      if (next[Number(key)] === selectedNumber) delete next[Number(key)];
    });
    next[slot] = selectedNumber;
    placedRef.current = next;
    setPlacedNumbers(next);
    setSelectedNumber(null);
  }

  function nextToHands() {
    if (placedCount !== 12) return;
    changePhase(phaseRef.current === "numbersPractice" ? "handsPractice" : "handsMain");
  }

  function getSvgPoint(event: ReactPointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: ((event.clientX - rect.left) / rect.width) * SIZE, y: ((event.clientY - rect.top) / rect.height) * SIZE };
  }

  function pointerDown(event: ReactPointerEvent<SVGSVGElement>) {
    if (!isHandPhase(phaseRef.current) || handsRef.current.length >= 2) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = getSvgPoint(event);
    setDraftHand({ x1: CENTER, y1: CENTER, x2: point.x, y2: point.y });
  }

  function pointerMove(event: ReactPointerEvent<SVGSVGElement>) {
    if (!draftHand || !isHandPhase(phaseRef.current)) return;
    const point = getSvgPoint(event);
    setDraftHand({ x1: CENTER, y1: CENTER, x2: point.x, y2: point.y });
  }

  function pointerUp(event: ReactPointerEvent<SVGSVGElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (!draftHand || !isHandPhase(phaseRef.current)) return;
    const length = Math.hypot(draftHand.x2 - CENTER, draftHand.y2 - CENTER);
    if (length > 25) {
      const next = [...handsRef.current, draftHand].slice(0, 2);
      handsRef.current = next;
      setHands(next);
    }
    setDraftHand(null);
  }

  function clearHands() {
    setHands([]);
    handsRef.current = [];
    setDraftHand(null);
  }

  function finishTrial() {
    if (hands.length < 2) return;
    const elapsed = Math.max(1, Math.round((Date.now() - (startRef.current ?? Date.now())) / 1000));
    const isMain = phaseRef.current === "handsMain";
    const trial: Trial = { phase: isMain ? "main" : "practice", targetTime, placedNumbers: placedCount, hands: hands.length, seconds: elapsed };
    const nextTrials = isMain ? [...trials, trial] : [trial];
    setTrials(nextTrials);
    stopTimer();

    if (!isMain) {
      changePhase("practiceDone");
      return;
    }

    const duration = nextTrials.reduce((sum, item) => sum + item.seconds, 0);
    const score = Math.max(0, Math.min(100, Math.round(80 + Math.min(15, nextTrials.length * 7) - Math.max(0, duration - 180) * 0.15)));
    if (patientId) {
      saveSeniorTestResult(patientId, {
        testId: "clock",
        score,
        maxScore: 100,
        resultLabel: getSeniorResultLabel(score),
        completedAt: new Date().toISOString(),
        durationSeconds: duration,
        note: JSON.stringify({ targetTime, trials: nextTrials }),
      });
    }
    changePhase("result");
  }

  return (
    <>
      <header className="mb-4 rounded-3xl border border-[#ead7c8] bg-white px-5 py-4 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => router.push(returnHref)} className="whitespace-nowrap text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]">← 나가기</button>
            <div><h1 className="font-bold text-slate-900">시계 그리기</h1><p className="mt-1 text-xs text-slate-400">{getPhaseLabel(phase)}</p></div>
          </div>
          <button type="button" className="rounded-xl border border-transparent px-4 py-2 text-sm font-semibold text-slate-500">ⓘ 검사 정보</button>
        </div>
      </header>

      {phase === "guide" && <GuideView onStart={startPractice} />}
      {phase === "practiceDone" && <PracticeDone onPractice={startPractice} onMain={startMain} />}
      {phase === "result" && <ResultView patientId={patientId} score={finalScore} trials={trials} totalSeconds={totalSeconds} onRestart={startPractice} />}
      {isActivePhase(phase) && (
        <SessionView
          phase={phase}
          targetTime={targetTime}
          palette={palette}
          selectedNumber={selectedNumber}
          placedNumbers={placedNumbers}
          hands={hands}
          draftHand={draftHand}
          placedCount={placedCount}
          handsCount={handsCount}
          seconds={seconds}
          onSelectNumber={setSelectedNumber}
          onPlaceNumber={placeNumber}
          onNext={nextToHands}
          onFinish={finishTrial}
          onClearHands={clearHands}
          onRestart={restartCurrent}
          onSkip={startMain}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
        />
      )}
    </>
  );
}

function GuideView({ onStart }: { onStart: () => void }) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-2xl font-bold text-slate-900">시계 그리기 안내</h2>
      <p className="mt-2 text-sm leading-6 text-slate-500">검사를 시작하기 전에 어떤 검사인지, 무엇을 측정하는지 확인하세요.</p>
      <section className="mt-5 rounded-2xl border border-[#ead7c8] p-5">
        <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-slate-800">🧪 이 검사는 다음을 측정합니다</h3><span className="rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-600">시공간 인식</span></div>
        <ul className="mt-4 list-inside list-disc space-y-2 text-sm text-slate-600"><li>시공간 구성 능력</li><li>실행 기능과 계획 능력</li><li>추상적 사고와 수 개념</li></ul>
        <div className="mt-5 border-l-2 border-blue-500 bg-slate-50 px-4 py-3"><p className="font-semibold text-blue-800">Clock Drawing Test (CDT)</p><p className="mt-2 text-sm leading-6 text-slate-500">시계 원 안에 숫자를 배치하고, 제시된 시간에 맞게 시침과 분침을 그리는 검사입니다.</p></div>
      </section>
      <section className="mt-4 rounded-2xl border border-[#ead7c8] p-5"><h3 className="font-bold text-slate-800">진행 순서</h3><ol className="mt-4 list-inside list-decimal space-y-3 text-sm leading-6 text-slate-600"><li>숫자 팔레트에서 숫자를 선택하고 시계 원의 위치를 클릭해 배치합니다.</li><li>숫자 1~12를 모두 배치하면 시침과 분침 그리기로 넘어갑니다.</li><li>본 검사에서는 새 목표 시간에 맞춰 모든 과정을 직접 수행합니다.</li></ol></section>
      <button type="button" onClick={onStart} className="mt-6 rounded-xl bg-[#b85c3d] px-6 py-3 text-sm font-semibold text-white">→ 연습 시작</button>
    </section>
  );
}

function SessionView(props: {
  phase: Phase; targetTime: string; palette: number[]; selectedNumber: number | null; placedNumbers: Record<number, number>; hands: HandLine[]; draftHand: HandLine | null; placedCount: number; handsCount: number; seconds: number;
  onSelectNumber: (number: number) => void; onPlaceNumber: (slot: number) => void; onNext: () => void; onFinish: () => void; onClearHands: () => void; onRestart: () => void; onSkip: () => void;
  onPointerDown: (event: ReactPointerEvent<SVGSVGElement>) => void; onPointerMove: (event: ReactPointerEvent<SVGSVGElement>) => void; onPointerUp: (event: ReactPointerEvent<SVGSVGElement>) => void;
}) {
  const isNumbers = isNumberPhase(props.phase);
  const isPractice = props.phase === "numbersPractice" || props.phase === "handsPractice";
  const remaining = props.palette.filter((number) => !Object.values(props.placedNumbers).includes(number));
  const progress = getProgress(props.phase, props.placedCount, props.handsCount);

  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-[#738178] p-5 text-white"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><h2 className="font-bold">{isPractice ? "▶ 연습해봅시다" : "● 실제 검사 진행 중"}</h2><p className="mt-2 text-sm leading-6 text-white/85">{isNumbers ? "숫자를 선택한 뒤 원 위 위치를 클릭하세요." : "목표 시간에 맞게 중심에서 바깥 방향으로 시침과 분침을 드래그하세요."}</p></div>{isPractice && <button type="button" onClick={props.onSkip} className="w-fit rounded-xl border border-white/30 px-4 py-2 text-sm font-semibold text-white">⏭ 연습 건너뛰기</button>}</div></section>
      <section className="rounded-3xl border border-[#ead7c8] bg-white p-4 shadow-sm"><h2 className="font-bold text-purple-700">💡 🎯 시계 그리기 — 목표: {props.targetTime}</h2><div className="mt-3 grid gap-3 md:grid-cols-3"><InfoPill step="1" title="숫자 1~12 배치" text="원 위 올바른 위치에 클릭" /><InfoPill step="2" title="시침" text="중앙에서 시 방향으로" /><InfoPill step="3" title="분침" text="중앙에서 분 방향으로" /></div><p className="mt-3 rounded-lg bg-amber-100 px-3 py-2 text-xs text-amber-700">12시는 위, 3시는 오른쪽입니다. 분침이 시침보다 길어야 합니다.</p></section>
      <section className="rounded-3xl border border-[#ead7c8] bg-white px-4 py-3 shadow-sm"><div className="grid gap-3 lg:grid-cols-[auto_1fr_auto] lg:items-center"><span className="w-fit rounded-lg border border-purple-200 bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-600">{isPractice ? "연습" : "본 검사"}</span><div className="flex items-center gap-3"><div className="h-2 w-full overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-purple-500 to-emerald-400" style={{ width: `${progress}%` }} /></div><span className="min-w-28 text-center text-xs font-semibold text-slate-500">{isNumbers ? "숫자 배치" : "시침 그리기"}</span></div><div className="flex flex-wrap gap-4 text-xs"><Stat label="숫자 배치" value={`${props.placedCount} / 12`} className={props.placedCount === 12 ? "text-emerald-600" : "text-orange-500"} /><Stat label="바늘" value={`${props.handsCount} / 2`} className={props.handsCount === 2 ? "text-emerald-600" : "text-slate-500"} /><Stat label="경과 시간" value={`${props.seconds}초`} className="text-slate-600" /><Stat label="목표 시각" value={props.targetTime} className="text-pink-600" /></div></div></section>
      <section className="grid gap-5 xl:grid-cols-[1fr_0.8fr]"><article className="flex justify-center rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm"><ClockFace placedNumbers={props.placedNumbers} hands={props.hands} draftHand={props.draftHand} isHands={!isNumbers} selectedNumber={props.selectedNumber} onPlaceNumber={props.onPlaceNumber} onPointerDown={props.onPointerDown} onPointerMove={props.onPointerMove} onPointerUp={props.onPointerUp} /></article><aside className="space-y-3">{isNumbers ? <Palette remaining={remaining} selectedNumber={props.selectedNumber} onSelect={props.onSelectNumber} onNext={props.onNext} /> : <HandGuide targetTime={props.targetTime} onClear={props.onClearHands} />}<div className="flex justify-end gap-2"><button type="button" onClick={props.onRestart} className="rounded-xl border border-[#ead7c8] bg-white px-4 py-2 text-sm font-semibold text-slate-600">↻ 처음부터</button>{isNumbers ? <button type="button" disabled={props.placedCount !== 12} onClick={props.onNext} className={`rounded-xl px-5 py-2 text-sm font-bold ${props.placedCount === 12 ? "bg-[#b85c3d] text-white" : "cursor-not-allowed bg-[#b85c3d]/70 text-white/50"}`}>다음 → 시침 그리기</button> : <button type="button" disabled={props.handsCount < 2} onClick={props.onFinish} className={`rounded-xl px-5 py-2 text-sm font-bold ${props.handsCount >= 2 ? "bg-[#b85c3d] text-white" : "cursor-not-allowed bg-[#b85c3d]/70 text-white/50"}`}>{isPractice ? "연습 완료 → 본 검사" : "검사 완료"}</button>}</div></aside></section>
    </div>
  );
}

function ClockFace(props: { placedNumbers: Record<number, number>; hands: HandLine[]; draftHand: HandLine | null; isHands: boolean; selectedNumber: number | null; onPlaceNumber: (slot: number) => void; onPointerDown: (event: ReactPointerEvent<SVGSVGElement>) => void; onPointerMove: (event: ReactPointerEvent<SVGSVGElement>) => void; onPointerUp: (event: ReactPointerEvent<SVGSVGElement>) => void; }) {
  return <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-[420px] w-full max-w-[420px] rounded-2xl border border-slate-200 bg-white touch-none" onPointerDown={props.isHands ? props.onPointerDown : undefined} onPointerMove={props.isHands ? props.onPointerMove : undefined} onPointerUp={props.isHands ? props.onPointerUp : undefined} onPointerCancel={props.isHands ? props.onPointerUp : undefined}><circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke="#1f2937" strokeWidth="4" /><circle cx={CENTER} cy={CENTER} r="5" fill="#111827" />{NUMBERS.map((number) => { const point = getPoint(number); const placed = props.placedNumbers[number]; return <g key={number} onClick={(event) => { event.stopPropagation(); if (!props.isHands) props.onPlaceNumber(number); }} className={!props.isHands ? "cursor-pointer" : ""}><circle cx={point.x} cy={point.y} r="17" fill={placed ? "#f5f3ff" : "#f8fafc"} stroke={props.selectedNumber !== null && !props.isHands ? "#8b5cf6" : "#94a3b8"} strokeWidth="2" /><text x={point.x} y={point.y + 5} textAnchor="middle" className="select-none text-base font-bold fill-slate-700">{placed ?? number}</text></g>; })}{[...props.hands, ...(props.draftHand ? [props.draftHand] : [])].map((hand, index) => <line key={index} x1={hand.x1} y1={hand.y1} x2={hand.x2} y2={hand.y2} stroke="#111827" strokeWidth={index === 0 ? 7 : 5} strokeLinecap="round" />)}</svg>;
}

function Palette({ remaining, selectedNumber, onSelect, onNext }: { remaining: number[]; selectedNumber: number | null; onSelect: (number: number) => void; onNext: () => void }) {
  return <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm"><header className="border-b border-[#ead7c8] px-5 py-3 font-bold text-slate-800">숫자 팔레트</header><div className="p-4"><p className="mb-3 text-xs text-slate-400">숫자를 선택하고 원 위 원하는 위치를 클릭하세요.</p>{remaining.length === 0 ? <button type="button" onClick={onNext} className="w-full rounded-xl bg-[#b85c3d] px-4 py-3 text-sm font-bold text-white">다음 → 시침 그리기</button> : <div className="grid grid-cols-3 gap-2">{remaining.map((number) => <button key={number} type="button" onClick={() => onSelect(number)} className={`rounded-xl border px-5 py-4 text-lg font-bold transition ${selectedNumber === number ? "border-[#b85c3d] bg-[#b85c3d] text-white" : "border-[#ddcdbd] bg-white text-slate-800 hover:border-[#b85c3d]"}`}>{number}</button>)}</div>}</div></section>;
}

function HandGuide({ targetTime, onClear }: { targetTime: string; onClear: () => void }) {
  return <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm"><header className="border-b border-[#ead7c8] px-5 py-3 font-bold text-slate-800">안내</header><div className="space-y-3 p-4 text-sm text-slate-500"><p><span className="font-bold text-slate-700">목표:</span> {targetTime}</p><p>시계 중앙에서 목표 방향으로 시침과 분침을 드래그하세요.</p><button type="button" onClick={onClear} className="rounded-xl border border-[#ead7c8] bg-white px-4 py-2 text-xs font-semibold text-slate-600">↻ 바늘 지우기</button></div></section>;
}

function PracticeDone({ onPractice, onMain }: { onPractice: () => void; onMain: () => void }) {
  return <section className="rounded-3xl border border-[#ead7c8] bg-white px-5 py-12 text-center shadow-sm"><h2 className="text-2xl font-bold text-slate-900">연습 완료</h2><p className="mt-3 text-sm text-slate-500">본 검사에서는 숫자 1~12를 모두 배치하고 새 목표 시간에 맞춰 바늘을 그립니다.</p><div className="mt-7 flex justify-center gap-3"><button type="button" onClick={onPractice} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-600">연습 다시하기</button><button type="button" onClick={onMain} className="rounded-xl bg-[#b85c3d] px-8 py-4 font-bold text-white">본 검사 시작 →</button></div></section>;
}

function ResultView({ patientId, score, trials, totalSeconds, onRestart }: { patientId: string; score: number; trials: Trial[]; totalSeconds: number; onRestart: () => void }) {
  const dashboardHref = patientId ? `/guardian/health-test?patientId=${patientId}` : "/guardian/health-test";
  const patientHref = patientId ? `/guardian/patients/${patientId}?tab=senior-care` : "/guardian/patients";
  const mainTrial = trials.find((trial) => trial.phase === "main");
  return <div className="space-y-5"><section className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm"><p className="text-sm text-slate-400">검사 완료</p><div className="mt-2 flex items-end gap-2"><p className="text-6xl font-black text-orange-500">{score}</p><p className="pb-2 text-2xl text-slate-500">/ 100</p></div><div className="mt-3 flex flex-wrap gap-2"><ResultBadge label={getSeniorResultLabel(score)} score={score} /><span className="rounded-md border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-600">시공간 인식 측정</span></div></section><section className="grid gap-4 xl:grid-cols-2"><SummaryBox label="총 소요 시간" value={`${totalSeconds}초`} /><SummaryBox label="목표 시각" value={mainTrial?.targetTime ?? "-"} /></section><section className="rounded-3xl bg-[#738178] p-5 text-white"><h2 className="font-bold">ⓘ 이 결과는 참고용입니다</h2><p className="mt-2 text-sm leading-6 text-white/85">추후 백엔드에서 숫자 배치 오차, 바늘 각도 오차, AI 분석 결과를 받아 점수화하도록 연결할 수 있습니다.</p></section><div className="flex flex-wrap gap-3"><Link href={dashboardHref} className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white">검사 대시보드로</Link><Link href={patientHref} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700">환자 시니어케어 보기</Link><button type="button" onClick={onRestart} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700">다시 검사</button></div></div>;
}

function InfoPill({ step, title, text }: { step: string; title: string; text: string }) { return <div className="rounded-xl border-l-4 border-purple-400 bg-purple-50 px-4 py-3"><p className="font-bold text-purple-600"><span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full border border-purple-300 bg-white text-xs">{step}</span>{title}</p><p className="mt-1 text-sm text-slate-500">{text}</p></div>; }
function Stat({ label, value, className }: { label: string; value: string; className: string }) { return <div><p className="text-slate-400">{label}</p><p className={`mt-1 font-bold ${className}`}>{value}</p></div>; }
function SummaryBox({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl border border-[#ead7c8] bg-white px-5 py-5 shadow-sm"><p className="text-xs text-slate-400">{label}</p><p className="mt-2 text-2xl font-bold text-slate-900">{value}</p></div>; }
function ResultBadge({ label, score }: { label: string; score: number }) { const className = score >= 80 ? "border-green-200 bg-green-50 text-green-600" : score >= 60 ? "border-amber-200 bg-amber-50 text-amber-600" : "border-red-200 bg-red-50 text-red-600"; return <span className={`rounded-md border px-3 py-1 text-xs font-semibold ${className}`}>{label}</span>; }
function isNumberPhase(phase: Phase) { return phase === "numbersPractice" || phase === "numbersMain"; }
function isHandPhase(phase: Phase) { return phase === "handsPractice" || phase === "handsMain"; }
function isActivePhase(phase: Phase) { return isNumberPhase(phase) || isHandPhase(phase); }
function getProgress(phase: Phase, placedCount: number, handCount: number) { if (isNumberPhase(phase)) return (placedCount / 12) * 55; if (isHandPhase(phase)) return 55 + (handCount / 2) * 45; return 0; }
function getPhaseLabel(phase: Phase) { if (phase === "guide") return "검사 안내"; if (phase === "numbersPractice") return "연습 · 숫자 배치"; if (phase === "handsPractice") return "연습 · 시침/분침 그리기"; if (phase === "practiceDone") return "연습 완료"; if (phase === "numbersMain") return "본 검사 · 숫자 배치"; if (phase === "handsMain") return "본 검사 · 시침/분침 그리기"; return "검사 결과"; }
