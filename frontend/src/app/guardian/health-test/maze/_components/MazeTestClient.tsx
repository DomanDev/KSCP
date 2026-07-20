"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

import { getSeniorResultLabel, saveSeniorTestResult } from "../../../_lib/seniorCare";

type Phase = "guide" | "practice" | "practiceDone" | "main" | "result";
type Position = { row: number; col: number };
type Cell = { top: boolean; right: boolean; bottom: boolean; left: boolean };
type Maze = { size: number; cells: Cell[][]; start: Position; end: Position };
type Trial = { mode: "practice" | "main"; size: number; moves: number; wallHits: number; seconds: number; completed: boolean };

const DIRECTIONS = [
  { dr: -1, dc: 0, wall: "top", opposite: "bottom" },
  { dr: 0, dc: 1, wall: "right", opposite: "left" },
  { dr: 1, dc: 0, wall: "bottom", opposite: "top" },
  { dr: 0, dc: -1, wall: "left", opposite: "right" },
] as const;

function createEmptyCell(): Cell {
  return { top: true, right: true, bottom: true, left: true };
}

function shuffle<T>(
  items: readonly T[]
): T[] {
  return [...items].sort(
    () => Math.random() - 0.5
  );
}

function createMaze(size: number): Maze {
  const cells = Array.from({ length: size }, () => Array.from({ length: size }, createEmptyCell));
  const visited = Array.from({ length: size }, () => Array.from({ length: size }, () => false));

  function carve(row: number, col: number) {
    visited[row][col] = true;
    for (const direction of shuffle(DIRECTIONS)) {
      const nextRow = row + direction.dr;
      const nextCol = col + direction.dc;
      if (nextRow < 0 || nextCol < 0 || nextRow >= size || nextCol >= size || visited[nextRow][nextCol]) continue;
      cells[row][col][direction.wall] = false;
      cells[nextRow][nextCol][direction.opposite] = false;
      carve(nextRow, nextCol);
    }
  }

  carve(0, 0);
  return { size, cells, start: { row: 0, col: 0 }, end: { row: size - 1, col: size - 1 } };
}

function samePosition(a: Position, b: Position) {
  return a.row === b.row && a.col === b.col;
}

function keyOf(position: Position) {
  return `${position.row}-${position.col}`;
}

function canMove(maze: Maze, from: Position, to: Position) {
  const dr = to.row - from.row;
  const dc = to.col - from.col;
  if (Math.abs(dr) + Math.abs(dc) !== 1) return false;
  if (to.row < 0 || to.col < 0 || to.row >= maze.size || to.col >= maze.size) return false;
  const cell = maze.cells[from.row][from.col];
  if (dr === -1) return !cell.top;
  if (dr === 1) return !cell.bottom;
  if (dc === 1) return !cell.right;
  if (dc === -1) return !cell.left;
  return false;
}

export default function MazeTestClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const patientId = searchParams.get("patientId") ?? "";
  const returnHref = patientId ? `/guardian/health-test?patientId=${patientId}` : "/guardian/health-test";

  const initialPracticeMaze = useMemo(() => createMaze(6), []);
  const initialMainMaze = useMemo(() => createMaze(12), []);
  const [phase, setPhase] = useState<Phase>("guide");
  const [practiceMaze, setPracticeMaze] = useState(initialPracticeMaze);
  const [mainMaze, setMainMaze] = useState(initialMainMaze);
  const [position, setPosition] = useState<Position>(initialPracticeMaze.start);
  const [path, setPath] = useState<Position[]>([initialPracticeMaze.start]);
  const [moves, setMoves] = useState(0);
  const [wallHits, setWallHits] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [trials, setTrials] = useState<Trial[]>([]);

  const startRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const draggingRef = useRef(false);
  const positionRef = useRef<Position>(initialPracticeMaze.start);
  const phaseRef = useRef<Phase>("guide");

  const maze = phase === "main" || phase === "result" ? mainMaze : practiceMaze;
  const progress = Math.min(100, ((path.length - 1) / Math.max(1, maze.size * maze.size - 1)) * 100);
  const totalSeconds = trials.reduce((sum, trial) => sum + trial.seconds, 0);
  const mainTrial = trials.find((trial) => trial.mode === "main");
  const score = Math.max(0, Math.min(100, Math.round(88 - (mainTrial?.wallHits ?? 0) * 8 - Math.max(0, (mainTrial?.moves ?? 0) - 28) * 0.7 - Math.max(0, (mainTrial?.seconds ?? 0) - 90) * 0.2)));

  function setNextPhase(next: Phase) {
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

  function resetFor(nextPhase: "practice" | "main") {
    const nextMaze = createMaze(nextPhase === "practice" ? 6 : 12);
    if (nextPhase === "practice") setPracticeMaze(nextMaze);
    if (nextPhase === "main") setMainMaze(nextMaze);
    positionRef.current = nextMaze.start;
    setPosition(nextMaze.start);
    setPath([nextMaze.start]);
    setMoves(0);
    setWallHits(0);
    setNextPhase(nextPhase);
    startTimer();
  }

  function startPractice() {
    resetFor("practice");
  }

  function startMain() {
    resetFor("main");
  }

  function finishTrial(completed: boolean) {
    stopTimer();
    const isMain = phaseRef.current === "main";
    const elapsed = Math.max(1, Math.round((Date.now() - (startRef.current ?? Date.now())) / 1000));
    const trial: Trial = { mode: isMain ? "main" : "practice", size: maze.size, moves, wallHits, seconds: elapsed, completed };
    const nextTrials = isMain ? [...trials, trial] : [trial];
    setTrials(nextTrials);

    if (!isMain) {
      setNextPhase("practiceDone");
      return;
    }

    const finalScore = Math.max(0, Math.min(100, Math.round(88 - wallHits * 8 - Math.max(0, moves - 28) * 0.7 - Math.max(0, elapsed - 90) * 0.2)));
    if (patientId) {
      saveSeniorTestResult(patientId, {
        testId: "maze",
        score: finalScore,
        maxScore: 100,
        resultLabel: getSeniorResultLabel(finalScore),
        completedAt: new Date().toISOString(),
        durationSeconds: elapsed,
        note: JSON.stringify({ mazeSize: maze.size, moves, wallHits, pathLength: path.length }),
      });
    }
    setNextPhase("result");
  }

  function tryMove(to: Position) {
    if (phaseRef.current !== "practice" && phaseRef.current !== "main") return;
    const current = positionRef.current;
    if (!canMove(maze, current, to)) {
      if (Math.abs(to.row - current.row) + Math.abs(to.col - current.col) === 1) setWallHits((value) => value + 1);
      return;
    }
    positionRef.current = to;
    setPosition(to);
    setMoves((value) => value + 1);
    setPath((previous) => [...previous, to]);
    if (samePosition(to, maze.end)) finishTrial(true);
  }

  function getCellFromPointer(event: ReactPointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const col = Math.floor(((event.clientX - rect.left) / rect.width) * maze.size);
    const row = Math.floor(((event.clientY - rect.top) / rect.height) * maze.size);
    if (row < 0 || col < 0 || row >= maze.size || col >= maze.size) return null;
    return { row, col };
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    draggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    const cell = getCellFromPointer(event);
    if (cell) tryMove(cell);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    const cell = getCellFromPointer(event);
    if (cell) tryMove(cell);
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    draggingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  return (
    <>
      <header className="mb-4 rounded-3xl border border-[#ead7c8] bg-white px-5 py-4 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => router.push(returnHref)} className="whitespace-nowrap text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]">← 나가기</button>
            <div><h1 className="font-bold text-slate-900">미로 찾기</h1><p className="mt-1 text-xs text-slate-400">{getPhaseLabel(phase)}</p></div>
          </div>
          <button type="button" className="rounded-xl border border-transparent px-4 py-2 text-sm font-semibold text-slate-500">ⓘ 검사 정보</button>
        </div>
      </header>

      {phase === "guide" && <GuideView onStart={startPractice} />}
      {phase === "practiceDone" && <PracticeDone onPractice={startPractice} onMain={startMain} />}
      {phase === "result" && <ResultView patientId={patientId} score={score} totalSeconds={totalSeconds} trial={mainTrial} onRestart={startPractice} />}
      {(phase === "practice" || phase === "main") && (
        <SessionView
          maze={maze}
          phase={phase}
          position={position}
          path={path}
          moves={moves}
          wallHits={wallHits}
          seconds={seconds}
          progress={progress}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onRestart={() => resetFor(phase)}
          onSkip={startMain}
        />
      )}
    </>
  );
}

function GuideView({ onStart }: { onStart: () => void }) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-2xl font-bold text-slate-900">미로 찾기 안내</h2>
      <p className="mt-2 text-sm leading-6 text-slate-500">검사를 시작하기 전에 어떤 검사인지, 무엇을 측정하는지 확인하세요.</p>
      <section className="mt-5 rounded-2xl border border-[#ead7c8] p-5">
        <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-slate-800">🧪 이 검사는 다음을 측정합니다</h3><span className="rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-600">실행 기능</span></div>
        <ul className="mt-4 list-inside list-disc space-y-2 text-sm text-slate-600"><li>계획 및 전략</li><li>문제 해결</li><li>충동 조절</li><li>공간 추론</li></ul>
        <div className="mt-5 border-l-2 border-blue-500 bg-slate-50 px-4 py-3"><p className="font-semibold text-blue-800">Porteus Maze Test · WAIS-III Mazes</p><p className="mt-2 text-sm leading-6 text-slate-500">출발점에서 도착점까지 벽을 피해 이동하며 경로 계획과 수정 능력을 관찰합니다.</p></div>
      </section>
      <section className="mt-4 rounded-2xl border border-[#ead7c8] p-5"><h3 className="font-bold text-slate-800">진행 순서</h3><ol className="mt-4 list-inside list-decimal space-y-3 text-sm leading-6 text-slate-600"><li>초록색 시작 지점에서 빨간색 도착 지점까지 이동합니다.</li><li>드래그로 이어서 이동하거나, 인접한 칸을 클릭해 한 칸씩 이동합니다.</li><li>벽을 통과할 수 없고, 지나간 동선은 보라색으로 표시됩니다.</li></ol></section>
      <button type="button" onClick={onStart} className="mt-6 rounded-xl bg-[#b85c3d] px-6 py-3 text-sm font-semibold text-white">→ 연습 시작</button>
    </section>
  );
}

function SessionView({ maze, phase, position, path, moves, wallHits, seconds, progress, onPointerDown, onPointerMove, onPointerUp, onRestart, onSkip }: { maze: Maze; phase: "practice" | "main"; position: Position; path: Position[]; moves: number; wallHits: number; seconds: number; progress: number; onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void; onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void; onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void; onRestart: () => void; onSkip: () => void }) {
  const pathKeys = new Set(path.map(keyOf));

  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-[#738178] p-5 text-white"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><h2 className="font-bold">{phase === "practice" ? "▶ 연습해봅시다" : "● 실제 검사 진행 중"}</h2><p className="mt-2 text-sm leading-6 text-white/85">초록색 지점에서 빨간색 지점까지 드래그하거나 한 칸씩 클릭해서 이동하세요.</p></div>{phase === "practice" && <button type="button" onClick={onSkip} className="w-fit rounded-xl border border-white/30 px-4 py-2 text-sm font-semibold text-white">⏭ 연습 건너뛰기</button>}</div></section>
      <section className="rounded-3xl border border-[#ead7c8] bg-white p-4 shadow-sm"><h2 className="font-bold text-purple-700">💡 🎯 미로 탈출 규칙</h2><div className="mt-3 grid gap-3 md:grid-cols-3"><InfoPill color="green" title="시작" text="좌측 상단에서 출발" /><InfoPill color="red" title="도착" text="우측 하단까지 이동" /><InfoPill color="gray" title="벽 충돌" text="지나갈 수 없음 · 카운트 증가" /></div><p className="mt-3 rounded-lg bg-amber-100 px-3 py-2 text-xs text-amber-700">마우스 드래그 또는 터치로 이동하세요. 클릭 이동은 현재 위치와 붙어 있는 한 칸만 가능합니다.</p></section>
      <section className="rounded-3xl border border-[#ead7c8] bg-white px-4 py-3 shadow-sm"><div className="grid gap-3 lg:grid-cols-[auto_1fr_auto] lg:items-center"><span className="w-fit rounded-lg border border-purple-200 bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-600">{phase === "practice" ? "연습 미로" : "본 미로"}</span><div className="flex items-center gap-3"><div className="h-2 w-full overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-purple-500 to-emerald-400" style={{ width: `${progress}%` }} /></div><span className="min-w-28 text-center text-xs font-semibold text-slate-500">이동 {moves}칸</span></div><div className="flex flex-wrap gap-4 text-xs"><Stat label="경과 시간" value={`${seconds}초`} className="text-orange-500" /><Stat label="벽 충돌" value={`${wallHits}회`} className="text-slate-500" /><Stat label="현재 위치" value={`(${position.row + 1}, ${position.col + 1})`} className="text-blue-600" /></div></div></section>
      <section className="flex justify-center"><div className="w-full max-w-[520px] rounded-3xl border border-[#ead7c8] bg-white p-4 shadow-sm"><div onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} className="grid aspect-square w-full touch-none select-none bg-white" style={{ gridTemplateColumns: `repeat(${maze.size}, minmax(0, 1fr))` }}>{maze.cells.map((row, rowIndex) => row.map((cell, colIndex) => { const current = position.row === rowIndex && position.col === colIndex; const start = rowIndex === maze.start.row && colIndex === maze.start.col; const end = rowIndex === maze.end.row && colIndex === maze.end.col; const passed = pathKeys.has(`${rowIndex}-${colIndex}`); return <div key={`${rowIndex}-${colIndex}`} className={`relative flex items-center justify-center ${passed ? "bg-purple-100" : "bg-white"}`} style={{ borderTop: cell.top ? "2px solid #1f2937" : "1px solid #e5e7eb", borderRight: cell.right ? "2px solid #1f2937" : "1px solid #e5e7eb", borderBottom: cell.bottom ? "2px solid #1f2937" : "1px solid #e5e7eb", borderLeft: cell.left ? "2px solid #1f2937" : "1px solid #e5e7eb" }}>{passed && !current && !start && !end && <span className="h-2 w-2 rounded-full bg-purple-400" />}{start && <span className="z-10 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-white">시작</span>}{end && <span className="z-10 rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">끝</span>}{current && <span className="absolute h-4 w-4 rounded-full bg-blue-500 shadow-lg" />}</div>; }))}</div></div></section>
      <div className="flex justify-center"><button type="button" onClick={onRestart} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700">↻ 처음부터</button></div>
    </div>
  );
}

function PracticeDone({ onPractice, onMain }: { onPractice: () => void; onMain: () => void }) {
  return <section className="rounded-3xl border border-[#ead7c8] bg-white px-5 py-12 text-center shadow-sm"><h2 className="text-2xl font-bold text-slate-900">연습 완료</h2><p className="mt-3 text-sm text-slate-500">본 검사는 12×12 미로입니다. 벽을 피해 최대한 빠르게 도착점까지 이동하세요.</p><div className="mt-7 flex justify-center gap-3"><button type="button" onClick={onPractice} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-600">연습 다시하기</button><button type="button" onClick={onMain} className="rounded-xl bg-[#b85c3d] px-8 py-4 font-bold text-white">본 검사 시작 →</button></div></section>;
}

function ResultView({ patientId, score, totalSeconds, trial, onRestart }: { patientId: string; score: number; totalSeconds: number; trial?: Trial; onRestart: () => void }) {
  const dashboardHref = patientId ? `/guardian/health-test?patientId=${patientId}` : "/guardian/health-test";
  const patientHref = patientId ? `/guardian/patients/${patientId}?tab=senior-care` : "/guardian/patients";
  return <div className="space-y-5"><section className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm"><p className="text-sm text-slate-400">검사 완료</p><div className="mt-2 flex items-end gap-2"><p className="text-6xl font-black text-orange-500">{score}</p><p className="pb-2 text-2xl text-slate-500">/ 100</p></div><div className="mt-3 flex flex-wrap gap-2"><ResultBadge label={getSeniorResultLabel(score)} score={score} /><span className="rounded-md border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-600">실행 기능 측정</span></div></section><section className="grid gap-4 xl:grid-cols-3"><SummaryBox label="완주 시간" value={`${totalSeconds}초`} /><SummaryBox label="이동 수" value={`${trial?.moves ?? 0}칸`} /><SummaryBox label="벽 충돌" value={`${trial?.wallHits ?? 0}회`} /></section><section className="rounded-3xl bg-[#738178] p-5 text-white"><h2 className="font-bold">ⓘ 이 결과는 참고용입니다</h2><p className="mt-2 text-sm leading-6 text-white/85">추후 백엔드에서 최단 경로 대비 이동 수, 벽 충돌, 소요 시간, AI 분석 결과를 받아 점수화하도록 연결할 수 있습니다.</p></section><div className="flex flex-wrap gap-3"><Link href={dashboardHref} className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white">검사 대시보드로</Link><Link href={patientHref} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700">환자 시니어케어 보기</Link><button type="button" onClick={onRestart} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700">다시 검사</button></div></div>;
}

function InfoPill({ color, title, text }: { color: "green" | "red" | "gray"; title: string; text: string }) {
  const dot = color === "green" ? "bg-emerald-500" : color === "red" ? "bg-red-500" : "bg-slate-100 border border-slate-300";
  const box = color === "green" ? "bg-emerald-50 border-emerald-400" : color === "red" ? "bg-red-50 border-red-400" : "bg-slate-50 border-slate-300";
  return <div className={`rounded-xl border-l-4 px-4 py-3 ${box}`}><p className="font-bold text-slate-800"><span className={`mr-2 inline-block h-5 w-5 rounded-full align-middle ${dot}`} />{title}</p><p className="mt-1 text-sm text-slate-500">{text}</p></div>;
}

function Stat({ label, value, className }: { label: string; value: string; className: string }) { return <div><p className="text-slate-400">{label}</p><p className={`mt-1 font-bold ${className}`}>{value}</p></div>; }
function SummaryBox({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl border border-[#ead7c8] bg-white px-5 py-5 shadow-sm"><p className="text-xs text-slate-400">{label}</p><p className="mt-2 text-2xl font-bold text-slate-900">{value}</p></div>; }
function ResultBadge({ label, score }: { label: string; score: number }) { const className = score >= 80 ? "border-green-200 bg-green-50 text-green-600" : score >= 60 ? "border-amber-200 bg-amber-50 text-amber-600" : "border-red-200 bg-red-50 text-red-600"; return <span className={`rounded-md border px-3 py-1 text-xs font-semibold ${className}`}>{label}</span>; }
function getPhaseLabel(phase: Phase) { if (phase === "guide") return "검사 안내"; if (phase === "practice") return "연습 단계"; if (phase === "practiceDone") return "연습 완료"; if (phase === "main") return "본 검사 진행중"; return "검사 결과"; }
