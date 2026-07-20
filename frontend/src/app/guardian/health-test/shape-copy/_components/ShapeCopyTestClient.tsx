"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { PointerEvent, useMemo, useRef, useState } from "react";

import {
  getSeniorResultLabel,
  saveSeniorTestResult,
} from "../../../_lib/seniorCare";

type Phase = "guide" | "practice" | "practiceDone" | "main" | "result";
type Point = { x: number; y: number };
type Stroke = Point[];
type ShapeKind = "pentagon" | "diamond" | "triangle" | "square" | "circle" | "hexagon";
type ShapeSpec = { kind: ShapeKind; x: number; y: number; size: number; rotate: number };
type FigureSet = { id: string; title: string; shapes: ShapeSpec[] };
type Trial = { phase: "practice" | "main"; figureId: string; strokeCount: number; pointCount: number; seconds: number };

const VIEW_SIZE = 360;
const MIN_POINTS_TO_COMPLETE = 8;

const figureBank: FigureSet[] = [
  {
    id: "cross-pentagon",
    title: "교차된 오각형 2개",
    shapes: [
      { kind: "pentagon", x: 155, y: 185, size: 95, rotate: -18 },
      { kind: "pentagon", x: 205, y: 185, size: 95, rotate: 18 },
    ],
  },
  {
    id: "diamond-square",
    title: "겹친 마름모와 사각형",
    shapes: [
      { kind: "diamond", x: 160, y: 180, size: 100, rotate: 0 },
      { kind: "square", x: 210, y: 180, size: 88, rotate: 12 },
    ],
  },
  {
    id: "circle-triangle",
    title: "겹친 원과 삼각형",
    shapes: [
      { kind: "circle", x: 165, y: 180, size: 88, rotate: 0 },
      { kind: "triangle", x: 210, y: 185, size: 112, rotate: 8 },
    ],
  },
  {
    id: "hexagon-diamond",
    title: "겹친 육각형과 마름모",
    shapes: [
      { kind: "hexagon", x: 160, y: 180, size: 92, rotate: 8 },
      { kind: "diamond", x: 215, y: 185, size: 105, rotate: -5 },
    ],
  },
  {
    id: "triangle-square",
    title: "겹친 삼각형과 사각형",
    shapes: [
      { kind: "triangle", x: 155, y: 185, size: 105, rotate: -10 },
      { kind: "square", x: 215, y: 185, size: 92, rotate: -7 },
    ],
  },
];

function pickFigure(excludeId?: string) {
  const candidates = figureBank.filter((figure) => figure.id !== excludeId);
  const pool = candidates.length > 0 ? candidates : figureBank;
  return pool[Math.floor(Math.random() * pool.length)];
}

export default function ShapeCopyTestClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const patientId = searchParams.get("patientId") ?? "";
  const returnHref = patientId ? `/guardian/health-test?patientId=${patientId}` : "/guardian/health-test";

  const initialPractice = useMemo(() => pickFigure(), []);
  const [phase, setPhase] = useState<Phase>("guide");
  const [practiceFigure] = useState(initialPractice);
  const [mainFigure, setMainFigure] = useState(() => pickFigure(initialPractice.id));
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [trials, setTrials] = useState<Trial[]>([]);
  const [showInfo, setShowInfo] = useState(false);

  const activeFigure = phase === "main" || phase === "result" ? mainFigure : practiceFigure;
  const startedAtRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const strokesRef = useRef<Stroke[]>([]);

  const pointCount = strokes.reduce((sum, stroke) => sum + stroke.length, 0);
  const canComplete = pointCount >= MIN_POINTS_TO_COMPLETE;
  const totalSeconds = trials.reduce((sum, trial) => sum + trial.seconds, 0);
  const totalPoints = trials.reduce((sum, trial) => sum + trial.pointCount, 0);
  const finalScore = Math.max(0, Math.min(100, Math.round(70 + Math.min(20, totalPoints / 12) - Math.max(0, totalSeconds - 180) * 0.2)));

  function startTimer() {
    if (timerRef.current) window.clearInterval(timerRef.current);
    startedAtRef.current = Date.now();
    setSeconds(0);
    timerRef.current = window.setInterval(() => {
      if (startedAtRef.current) {
        setSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }
    }, 250);
  }

  function stopTimer() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function clearCanvas() {
    setStrokes([]);
    strokesRef.current = [];
  }

  function startPractice() {
    clearCanvas();
    setPhase("practice");
    startTimer();
  }

  function startMain() {
    clearCanvas();
    setMainFigure(pickFigure(practiceFigure.id));
    setPhase("main");
    startTimer();
  }

  function finishCurrent() {
    if (!canComplete) return;

    stopTimer();
    const elapsed = Math.max(1, Math.round((Date.now() - (startedAtRef.current ?? Date.now())) / 1000));
    const trial: Trial = {
      phase: phase === "main" ? "main" : "practice",
      figureId: activeFigure.id,
      strokeCount: strokesRef.current.length,
      pointCount: strokesRef.current.reduce((sum, stroke) => sum + stroke.length, 0),
      seconds: elapsed,
    };

    const nextTrials = phase === "main" ? [...trials, trial] : [trial];
    setTrials(nextTrials);

    if (phase === "practice") {
      setPhase("practiceDone");
      return;
    }

    const finalSeconds = nextTrials.reduce((sum, item) => sum + item.seconds, 0);
    const finalPoints = nextTrials.reduce((sum, item) => sum + item.pointCount, 0);
    const score = Math.max(0, Math.min(100, Math.round(70 + Math.min(20, finalPoints / 12) - Math.max(0, finalSeconds - 180) * 0.2)));

    if (patientId) {
      saveSeniorTestResult(patientId, {
        testId: "shape-copy",
        score,
        maxScore: 100,
        resultLabel: getSeniorResultLabel(score),
        completedAt: new Date().toISOString(),
        durationSeconds: finalSeconds,
        note: JSON.stringify({ figureId: activeFigure.id, trials: nextTrials }),
      });
    }

    setPhase("result");
  }

  function getPointerPosition(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_SIZE,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_SIZE,
    };
  }

  function handlePointerDown(event: PointerEvent<SVGSVGElement>) {
    if (!isDrawingPhase(phase)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = getPointerPosition(event);
    const nextStrokes = [...strokesRef.current, [point]];
    strokesRef.current = nextStrokes;
    setStrokes(nextStrokes);
    setDrawing(true);
  }

  function handlePointerMove(event: PointerEvent<SVGSVGElement>) {
    if (!drawing || !isDrawingPhase(phase)) return;
    const point = getPointerPosition(event);
    const nextStrokes = strokesRef.current.map((stroke, index) =>
      index === strokesRef.current.length - 1 ? [...stroke, point] : stroke
    );
    strokesRef.current = nextStrokes;
    setStrokes(nextStrokes);
  }

  function handlePointerUp(event: PointerEvent<SVGSVGElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDrawing(false);
  }

  return (
    <>
      <header className="mb-4 rounded-3xl border border-[#ead7c8] bg-white px-5 py-4 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => router.push(returnHref)} className="whitespace-nowrap text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]">← 나가기</button>
            <div>
              <h1 className="font-bold text-slate-900">도형 따라 그리기</h1>
              <p className="mt-1 text-xs text-slate-400">{getPhaseLabel(phase)}</p>
            </div>
          </div>
          <button type="button" onClick={() => setShowInfo(true)} className="rounded-xl border border-transparent px-4 py-2 text-sm font-semibold text-slate-500 transition hover:border-[#ead7c8] hover:text-[#b85c3d]">ⓘ 검사 정보</button>
        </div>
      </header>

      {phase === "guide" && <GuideView onStart={startPractice} />}

      {phase === "practice" && (
        <DrawingView
          title="▶ 연습해봅시다"
          description="왼쪽 도형을 보고 오른쪽 캔버스에 최대한 비슷하게 따라 그리세요."
          badge="연습"
          figure={activeFigure}
          strokes={strokes}
          seconds={seconds}
          canComplete={canComplete}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onClear={clearCanvas}
          onComplete={finishCurrent}
        />
      )}

      {phase === "practiceDone" && (
        <section className="rounded-3xl border border-[#ead7c8] bg-white px-5 py-12 text-center shadow-sm">
          <h2 className="text-2xl font-bold text-slate-900">연습 완료</h2>
          <p className="mt-3 text-sm text-slate-500">본 검사에서는 연습과 다른 랜덤 도형이 제시됩니다.</p>
          <div className="mt-7 flex justify-center gap-3">
            <button type="button" onClick={startPractice} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-600">연습 다시하기</button>
            <button type="button" onClick={startMain} className="rounded-xl bg-[#b85c3d] px-8 py-4 font-bold text-white">본 검사 시작 →</button>
          </div>
        </section>
      )}

      {phase === "main" && (
        <DrawingView
          title="● 실제 검사 진행 중"
          description="새로운 도형을 보고 오른쪽 캔버스에 따라 그리세요. 다시 그릴 수 있지만 최종 제출 전에는 그림이 있어야 합니다."
          badge="본 검사"
          figure={activeFigure}
          strokes={strokes}
          seconds={seconds}
          canComplete={canComplete}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onClear={clearCanvas}
          onComplete={finishCurrent}
        />
      )}

      {phase === "result" && (
        <ResultView patientId={patientId} score={finalScore} trials={trials} totalSeconds={totalSeconds} onRestart={startPractice} />
      )}

      {showInfo && <InfoModal onClose={() => setShowInfo(false)} />}
    </>
  );
}

function GuideView({ onStart }: { onStart: () => void }) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-2xl font-bold text-slate-900">도형 따라 그리기 안내</h2>
      <p className="mt-2 text-sm leading-6 text-slate-500">검사를 시작하기 전에 어떤 검사인지, 무엇을 측정하는지 확인하세요.</p>
      <section className="mt-5 rounded-2xl border border-[#ead7c8] p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-slate-800">🧪 이 검사는 다음을 측정합니다</h3>
          <span className="rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-600">시공간 인식</span>
        </div>
        <ul className="mt-4 list-inside list-disc space-y-2 text-sm text-slate-600">
          <li>시공간 구성 능력</li>
          <li>시지각과 형태 인식</li>
          <li>운동 계획과 손의 협응</li>
        </ul>
        <div className="mt-5 border-l-2 border-blue-500 bg-slate-50 px-4 py-3">
          <p className="font-semibold text-blue-800">Complex Figure Copy Task</p>
          <p className="mt-2 text-sm leading-6 text-slate-500">겹친 도형을 관찰하고 오른쪽 캔버스에 따라 그리며 형태, 위치, 교차 지점 표현을 관찰합니다.</p>
        </div>
      </section>
      <section className="mt-4 rounded-2xl border border-[#ead7c8] p-5">
        <h3 className="font-bold text-slate-800">진행 순서</h3>
        <ol className="mt-4 list-inside list-decimal space-y-3 text-sm leading-6 text-slate-600">
          <li>연습에서는 랜덤으로 나온 겹친 도형을 따라 그립니다.</li>
          <li>본 검사에서는 연습과 다른 랜덤 도형이 다시 제시됩니다.</li>
          <li>오른쪽 캔버스에 선을 그려야 제출 버튼이 활성화됩니다.</li>
        </ol>
      </section>
      <button type="button" onClick={onStart} className="mt-6 rounded-xl bg-[#b85c3d] px-6 py-3 text-sm font-semibold text-white">→ 연습 시작</button>
    </section>
  );
}

function DrawingView({
  title,
  description,
  badge,
  figure,
  strokes,
  seconds,
  canComplete,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onClear,
  onComplete,
}: {
  title: string;
  description: string;
  badge: string;
  figure: FigureSet;
  strokes: Stroke[];
  seconds: number;
  canComplete: boolean;
  onPointerDown: (event: PointerEvent<SVGSVGElement>) => void;
  onPointerMove: (event: PointerEvent<SVGSVGElement>) => void;
  onPointerUp: (event: PointerEvent<SVGSVGElement>) => void;
  onClear: () => void;
  onComplete: () => void;
}) {
  const pointCount = strokes.reduce((sum, stroke) => sum + stroke.length, 0);

  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-[#738178] p-5 text-white">
        <h2 className="font-bold">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-white/85">{description}</p>
      </section>

      <section className="rounded-3xl border border-[#ead7c8] bg-white p-4 shadow-sm">
        <h2 className="font-bold text-purple-700">💡 🎯 도형 따라 그리기 규칙</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <InfoPill title="왼쪽 그림" text="참조 도형을 관찰" />
          <InfoPill title="오른쪽 캔버스" text="최대한 똑같이 따라 그리기" />
          <InfoPill title="지우기 버튼" text="처음부터 다시 그릴 수 있음" />
        </div>
        <p className="mt-3 rounded-lg bg-amber-100 px-3 py-2 text-xs text-amber-700">두 도형의 교차 가운데 겹치는 부분을 크게 유지하세요. 평가의 핵심 포인트입니다.</p>
      </section>

      <section className="rounded-3xl border border-[#ead7c8] bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-5 text-xs">
          <span className="rounded-lg border border-purple-200 bg-purple-50 px-3 py-2 font-semibold text-purple-600">{badge}</span>
          <Stat label="그린 획 수" value={`${strokes.length}획`} className="text-orange-500" />
          <Stat label="입력 포인트" value={`${pointCount}`} className="text-blue-500" />
          <Stat label="경과 시간" value={`${seconds}초`} className="text-slate-600" />
          <Stat label="상태" value={canComplete ? "제출 가능" : "시작 전"} className={canComplete ? "text-emerald-600" : "text-slate-400"} />
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <article className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <header className="border-b border-[#ead7c8] px-5 py-3 text-center text-sm font-semibold text-slate-700">참조 도형 <span className="ml-2 text-xs font-normal text-slate-400">— {figure.title}</span></header>
          <div className="flex h-[430px] items-center justify-center p-5">
            <ReferenceFigure figure={figure} />
          </div>
        </article>

        <article className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <header className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-3 text-center text-sm font-semibold text-slate-700">
            <span>따라 그리기</span>
            <button type="button" onClick={onClear} className="rounded-lg border border-[#ddcdbd] bg-white px-3 py-1 text-xs font-semibold text-slate-600">♻ 지우기</button>
          </header>
          <div className="flex h-[430px] items-center justify-center p-5">
            <svg
              viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}
              className="h-full max-h-[380px] w-full max-w-[380px] touch-none rounded-2xl border border-dashed border-slate-300 bg-white"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              {strokes.map((stroke, index) => (
                <polyline key={index} points={stroke.map((point) => `${point.x},${point.y}`).join(" ")} fill="none" stroke="#1f2937" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              ))}
            </svg>
          </div>
        </article>
      </section>

      <div className="flex justify-center">
        <button
          type="button"
          disabled={!canComplete}
          onClick={onComplete}
          className={`rounded-xl px-10 py-4 font-bold transition ${canComplete ? "bg-[#b85c3d] text-white hover:bg-[#a64f34]" : "cursor-not-allowed bg-[#b85c3d]/70 text-white/50"}`}
        >
          {badge === "연습" ? "연습 완료 → 본 검사" : "검사 완료"}
        </button>
      </div>
    </div>
  );
}

function ReferenceFigure({ figure }: { figure: FigureSet }) {
  return (
    <svg viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`} className="h-full max-h-[360px] w-full max-w-[360px]">
      {figure.shapes.map((shape, index) => (
        <ShapeElement key={`${figure.id}-${index}`} shape={shape} />
      ))}
    </svg>
  );
}

function ShapeElement({ shape }: { shape: ShapeSpec }) {
  if (shape.kind === "circle") {
    return <circle cx={shape.x} cy={shape.y} r={shape.size / 2} fill="none" stroke="#111827" strokeWidth="4" />;
  }

  const points = getPolygonPoints(shape).map((point) => `${point.x},${point.y}`).join(" ");
  return <polygon points={points} fill="none" stroke="#111827" strokeWidth="4" strokeLinejoin="round" />;
}

function getPolygonPoints(shape: ShapeSpec) {
  const sidesByKind: Record<Exclude<ShapeKind, "circle">, number> = {
    triangle: 3,
    square: 4,
    diamond: 4,
    pentagon: 5,
    hexagon: 6,
  };
  const sides = sidesByKind[shape.kind as Exclude<ShapeKind, "circle">] ?? 5;
  const radius = shape.size / 2;
  const baseRotation = shape.kind === "diamond" ? 45 : -90;
  return Array.from({ length: sides }, (_, index) => {
    const angle = ((360 / sides) * index + baseRotation + shape.rotate) * (Math.PI / 180);
    return { x: shape.x + Math.cos(angle) * radius, y: shape.y + Math.sin(angle) * radius };
  });
}

function ResultView({ patientId, score, trials, totalSeconds, onRestart }: { patientId: string; score: number; trials: Trial[]; totalSeconds: number; onRestart: () => void }) {
  const dashboardHref = patientId ? `/guardian/health-test?patientId=${patientId}` : "/guardian/health-test";
  const patientHref = patientId ? `/guardian/patients/${patientId}?tab=senior-care` : "/guardian/patients";

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-400">검사 완료</p>
        <div className="mt-2 flex items-end gap-2"><p className="text-6xl font-black text-amber-500">{score}</p><p className="pb-2 text-2xl text-slate-500">/ 100</p></div>
        <div className="mt-3 flex flex-wrap gap-2"><ResultBadge label={getSeniorResultLabel(score)} score={score} /><span className="rounded-md border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-600">시공간 인식 측정</span></div>
      </section>
      <section className="grid gap-4 xl:grid-cols-2">
        <SummaryBox label="총 소요 시간" value={`${totalSeconds}초`} />
        <SummaryBox label="본 검사 도형" value={trials.find((trial) => trial.phase === "main")?.figureId ?? "-"} />
      </section>
      <section className="rounded-3xl bg-[#738178] p-5 text-white"><h2 className="font-bold">ⓘ 이 결과는 참고용입니다</h2><p className="mt-2 text-sm leading-6 text-white/85">추후 백엔드에서 실제 선 좌표, 도형 유사도, 교차점 표현 여부, AI 분석 결과를 받아 점수화하도록 연결할 수 있습니다.</p></section>
      <div className="flex flex-wrap gap-3"><Link href={dashboardHref} className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white">검사 대시보드로</Link><Link href={patientHref} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700">환자 시니어케어 보기</Link><button type="button" onClick={onRestart} className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700">다시 검사</button></div>
    </div>
  );
}

function InfoModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4" role="dialog" aria-modal="true">
      <button type="button" aria-label="검사 정보 닫기" onClick={onClose} className="absolute inset-0 h-full w-full cursor-default" />
      <section className="relative z-10 w-full max-w-lg rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-bold text-slate-900">도형 따라 그리기 정보</h2><p className="mt-2 text-sm leading-6 text-slate-500">참조 도형을 보고 손으로 따라 그리며 시공간 구성 능력과 운동 계획을 관찰합니다.</p></div><button type="button" onClick={onClose} className="text-2xl text-slate-400">×</button></div>
      </section>
    </div>
  );
}

function InfoPill({ title, text }: { title: string; text: string }) {
  return <div className="rounded-xl border-l-4 border-amber-400 bg-amber-50 px-4 py-3"><p className="font-bold text-amber-600">{title}</p><p className="text-sm text-slate-500">{text}</p></div>;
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

function isDrawingPhase(phase: Phase) {
  return phase === "practice" || phase === "main";
}

function getPhaseLabel(phase: Phase) {
  if (phase === "guide") return "검사 안내";
  if (phase === "practice") return "연습 단계 (점수 미반영)";
  if (phase === "practiceDone") return "연습 완료";
  if (phase === "main") return "본 검사 진행 중";
  return "검사 결과";
}
