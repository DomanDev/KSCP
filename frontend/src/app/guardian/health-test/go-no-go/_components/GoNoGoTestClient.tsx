"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";

import {
  getSeniorResultLabel,
  saveSeniorTestResult,
} from "../../../_lib/seniorCare";

type TestPhase =
  | "guide"
  | "practice"
  | "practice-result"
  | "main"
  | "result";

type StimulusColor = "green" | "red" | null;

type ResponseFeedback = {
  kind: "correct" | "incorrect" | "early";
  message: string;
  serial: number;
} | null;

type SessionStats = {
  attempts: number;
  correct: number;
  greenCorrect: number;
  redWithheld: number;
  missedGreen: number;
  redErrors: number;
  prematureResponses: number;
  reactionTimes: number[];
};

type ActiveTrial = {
  color: Exclude<StimulusColor, null>;
  startedAt: number;
  responded: boolean;
};

type DetailedResultPayload = {
  patientId: string;
  testId: "go-no-go";
  startedAt: string;
  completedAt: string;
  score: number;
  accuracy: number;
  averageReactionMs: number | null;
  attempts: number;
  correct: number;
  greenCorrect: number;
  redWithheld: number;
  missedGreen: number;
  redErrors: number;
  prematureResponses: number;
  measuredDomains: {
    attention: number;
    visuospatial: null;
    executive: null;
    memory: null;
  };
};

const PRACTICE_DURATION_SECONDS = 20;
const MAIN_DURATION_SECONDS = 45;
const STIMULUS_VISIBLE_MS = 650;
const MIN_WAIT_MS = 700;
const MAX_WAIT_MS = 1500;
const DETAILED_RESULT_STORAGE_KEY =
  "careadvisor:guardian:go-no-go-results:v1";

const emptyStats: SessionStats = {
  attempts: 0,
  correct: 0,
  greenCorrect: 0,
  redWithheld: 0,
  missedGreen: 0,
  redErrors: 0,
  prematureResponses: 0,
  reactionTimes: [],
};

export default function GoNoGoTestClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const patientId = searchParams.get("patientId") ?? "";
  const returnHref = patientId
    ? `/guardian/health-test?patientId=${patientId}`
    : "/guardian/health-test";

  const [phase, setPhase] = useState<TestPhase>("guide");
  const [stimulus, setStimulus] = useState<StimulusColor>(null);
  const [stats, setStats] = useState<SessionStats>(emptyStats);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [speechNotice, setSpeechNotice] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const [responseFeedback, setResponseFeedback] =
    useState<ResponseFeedback>(null);
  const [finalPayload, setFinalPayload] =
    useState<DetailedResultPayload | null>(null);

  const phaseRef = useRef<TestPhase>("guide");
  const statsRef = useRef<SessionStats>(emptyStats);
  const activeTrialRef = useRef<ActiveTrial | null>(null);
  const sessionStartedAtRef = useRef<number | null>(null);
  const sessionEndAtRef = useRef<number | null>(null);
  const resultStartedAtRef = useRef<string>("");
  const waitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const stimulusTimeoutRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickerIntervalRef =
    useRef<ReturnType<typeof setInterval> | null>(null);
  const feedbackTimeoutRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedbackSerialRef = useRef(0);

  const durationSeconds =
    phase === "main"
      ? MAIN_DURATION_SECONDS
      : PRACTICE_DURATION_SECONDS;

  const remainingSeconds = Math.max(
    0,
    durationSeconds - elapsedSeconds
  );

  const progressPercent = Math.min(
    100,
    (elapsedSeconds / durationSeconds) * 100
  );

  const summary = useMemo(
    () => createSessionSummary(stats),
    [stats]
  );

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        phaseRef.current !== "practice" &&
        phaseRef.current !== "main"
      ) {
        return;
      }

      if (event.code !== "Space") {
        return;
      }

      event.preventDefault();
      registerResponse();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    return () => {
      clearSessionTimers();

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function clearSessionTimers() {
    if (waitTimeoutRef.current) {
      clearTimeout(waitTimeoutRef.current);
      waitTimeoutRef.current = null;
    }

    if (stimulusTimeoutRef.current) {
      clearTimeout(stimulusTimeoutRef.current);
      stimulusTimeoutRef.current = null;
    }

    if (tickerIntervalRef.current) {
      clearInterval(tickerIntervalRef.current);
      tickerIntervalRef.current = null;
    }

    if (feedbackTimeoutRef.current) {
      clearTimeout(feedbackTimeoutRef.current);
      feedbackTimeoutRef.current = null;
    }
  }

  function triggerResponseFeedback(
    kind: "correct" | "incorrect" | "early",
    message: string
  ) {
    feedbackSerialRef.current += 1;

    setResponseFeedback({
      kind,
      message,
      serial: feedbackSerialRef.current,
    });

    if (feedbackTimeoutRef.current) {
      clearTimeout(feedbackTimeoutRef.current);
    }

    feedbackTimeoutRef.current = setTimeout(() => {
      setResponseFeedback(null);
      feedbackTimeoutRef.current = null;
    }, 450);
  }

  function replaceStats(
    updater: (previous: SessionStats) => SessionStats
  ) {
    setStats((previous) => {
      const next = updater(previous);
      statsRef.current = next;
      return next;
    });
  }

  function resetSessionStats() {
    statsRef.current = emptyStats;
    setStats(emptyStats);
    setElapsedSeconds(0);
    setStimulus(null);
    activeTrialRef.current = null;
  }

  function startSession(nextPhase: "practice" | "main") {
    clearSessionTimers();
    resetSessionStats();

    const now = Date.now();
    const duration =
      nextPhase === "practice"
        ? PRACTICE_DURATION_SECONDS
        : MAIN_DURATION_SECONDS;

    phaseRef.current = nextPhase;
    setPhase(nextPhase);
    sessionStartedAtRef.current = now;
    sessionEndAtRef.current = now + duration * 1000;

    if (nextPhase === "main") {
      resultStartedAtRef.current = new Date(now).toISOString();
    }

    tickerIntervalRef.current = setInterval(() => {
      const endAt = sessionEndAtRef.current;
      const startedAt = sessionStartedAtRef.current;

      if (!endAt || !startedAt) {
        return;
      }

      const elapsed = Math.min(
        duration,
        Math.floor((Date.now() - startedAt) / 1000)
      );

      setElapsedSeconds(elapsed);

      if (Date.now() >= endAt) {
        finishSession(nextPhase);
      }
    }, 100);

    scheduleNextTrial();
  }

  function scheduleNextTrial() {
    const currentPhase = phaseRef.current;
    const endAt = sessionEndAtRef.current;

    if (
      (currentPhase !== "practice" &&
        currentPhase !== "main") ||
      !endAt
    ) {
      return;
    }

    if (Date.now() >= endAt) {
      finishSession(currentPhase);
      return;
    }

    const waitMs = randomInteger(MIN_WAIT_MS, MAX_WAIT_MS);

    waitTimeoutRef.current = setTimeout(() => {
      const latestPhase = phaseRef.current;
      const latestEndAt = sessionEndAtRef.current;

      if (
        (latestPhase !== "practice" &&
          latestPhase !== "main") ||
        !latestEndAt ||
        Date.now() >= latestEndAt
      ) {
        finishSession(
          latestPhase === "main" ? "main" : "practice"
        );
        return;
      }

      const color: Exclude<StimulusColor, null> =
        Math.random() < 0.65 ? "green" : "red";

      activeTrialRef.current = {
        color,
        startedAt: Date.now(),
        responded: false,
      };

      setStimulus(color);

      stimulusTimeoutRef.current = setTimeout(() => {
        finalizeUnansweredTrial();
      }, STIMULUS_VISIBLE_MS);
    }, waitMs);
  }

  function registerResponse() {
    const currentPhase = phaseRef.current;

    if (
      currentPhase !== "practice" &&
      currentPhase !== "main"
    ) {
      return;
    }

    const trial = activeTrialRef.current;

    if (!trial) {
      triggerResponseFeedback(
        "early",
        "입력 확인: 아직 원이 없습니다"
      );

      replaceStats((previous) => ({
        ...previous,
        prematureResponses:
          previous.prematureResponses + 1,
      }));
      return;
    }

    if (trial.responded) {
      return;
    }

    trial.responded = true;

    if (stimulusTimeoutRef.current) {
      clearTimeout(stimulusTimeoutRef.current);
      stimulusTimeoutRef.current = null;
    }

    const reactionTime = Date.now() - trial.startedAt;

    if (trial.color === "green") {
      triggerResponseFeedback(
        "correct",
        "입력 확인: 초록 원에 반응했습니다"
      );

      replaceStats((previous) => ({
        ...previous,
        attempts: previous.attempts + 1,
        correct: previous.correct + 1,
        greenCorrect: previous.greenCorrect + 1,
        reactionTimes: [
          ...previous.reactionTimes,
          reactionTime,
        ],
      }));
    } else {
      triggerResponseFeedback(
        "incorrect",
        "빨간 원에서는 누르지 않습니다"
      );

      replaceStats((previous) => ({
        ...previous,
        attempts: previous.attempts + 1,
        redErrors: previous.redErrors + 1,
      }));
    }

    activeTrialRef.current = null;
    setStimulus(null);
    scheduleNextTrial();
  }

  function finalizeUnansweredTrial() {
    const trial = activeTrialRef.current;

    if (!trial) {
      return;
    }

    if (trial.color === "green") {
      replaceStats((previous) => ({
        ...previous,
        attempts: previous.attempts + 1,
        missedGreen: previous.missedGreen + 1,
      }));
    } else {
      replaceStats((previous) => ({
        ...previous,
        attempts: previous.attempts + 1,
        correct: previous.correct + 1,
        redWithheld: previous.redWithheld + 1,
      }));
    }

    activeTrialRef.current = null;
    setStimulus(null);
    scheduleNextTrial();
  }

  function finishSession(sessionType: "practice" | "main") {
    const currentPhase = phaseRef.current;

    if (
      currentPhase !== sessionType ||
      (currentPhase !== "practice" &&
        currentPhase !== "main")
    ) {
      return;
    }

    clearSessionTimers();
    activeTrialRef.current = null;
    setStimulus(null);

    const completedDuration =
      sessionType === "main"
        ? MAIN_DURATION_SECONDS
        : PRACTICE_DURATION_SECONDS;

    setElapsedSeconds(completedDuration);

    if (sessionType === "practice") {
      phaseRef.current = "practice-result";
      setPhase("practice-result");
      return;
    }

    const payload = buildDetailedResultPayload(
      patientId,
      statsRef.current,
      resultStartedAtRef.current ||
        new Date().toISOString()
    );

    setFinalPayload(payload);
    persistDetailedResult(payload);

    if (patientId) {
      saveSeniorTestResult(patientId, {
        testId: "go-no-go",
        score: payload.score,
        maxScore: 100,
        resultLabel: getSeniorResultLabel(payload.score),
        completedAt: payload.completedAt,
        durationSeconds: MAIN_DURATION_SECONDS,
        note: JSON.stringify({
          accuracy: payload.accuracy,
          averageReactionMs: payload.averageReactionMs,
          attempts: payload.attempts,
          missedGreen: payload.missedGreen,
          redErrors: payload.redErrors,
          prematureResponses:
            payload.prematureResponses,
        }),
      });
    }

    phaseRef.current = "result";
    setPhase("result");
  }

  function skipPractice() {
    if (phaseRef.current !== "practice") {
      return;
    }

    clearSessionTimers();
    activeTrialRef.current = null;
    setStimulus(null);
    phaseRef.current = "practice-result";
    setPhase("practice-result");
  }

  function handleSpeakGuide() {
    if (!("speechSynthesis" in window)) {
      setSpeechNotice(
        "현재 브라우저에서는 음성 안내를 지원하지 않습니다."
      );
      return;
    }

    window.speechSynthesis.cancel();

    const guide =
      "고 노고 검사 안내입니다. 초록색 원이 나타나면 스페이스바를 누르세요. 빨간색 원이 나타나면 아무것도 누르지 마세요. 먼저 연습을 진행한 뒤 본 검사를 시작합니다.";

    const utterance = new SpeechSynthesisUtterance(guide);
    utterance.lang = "ko-KR";
    utterance.rate = 0.95;

    window.speechSynthesis.speak(utterance);
    setSpeechNotice("음성 안내를 재생하고 있습니다.");
  }

  function handleExit() {
    clearSessionTimers();
    router.push(returnHref);
  }

  return (
    <>
      <header className="mb-4 rounded-3xl border border-[#ead7c8] bg-white px-5 py-4 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={handleExit}
              className="whitespace-nowrap text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
            >
              ← 나가기
            </button>

            <div>
              <h1 className="font-bold text-slate-900">
                Go / No-Go (주의력)
              </h1>

              <p className="mt-1 text-xs text-slate-400">
                {getPhaseLabel(phase)}
              </p>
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

            {phase === "practice" && (
              <>
                <button
                  type="button"
                  onClick={handleSpeakGuide}
                  className="rounded-xl border border-[#ead7c8] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
                >
                  🔊 지시 다시 듣기
                </button>

                <button
                  type="button"
                  onClick={skipPractice}
                  className="rounded-xl border border-[#ead7c8] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
                >
                  ⏭ 연습 건너뛰기
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {phase === "guide" && (
        <GuideView
          speechNotice={speechNotice}
          onSpeak={handleSpeakGuide}
          onStartPractice={() => startSession("practice")}
        />
      )}

      {phase === "practice" && (
        <SessionView
          mode="practice"
          stimulus={stimulus}
          responseFeedback={responseFeedback}
          stats={stats}
          elapsedSeconds={elapsedSeconds}
          remainingSeconds={remainingSeconds}
          progressPercent={progressPercent}
          durationSeconds={PRACTICE_DURATION_SECONDS}
          onRespond={registerResponse}
        />
      )}

      {phase === "practice-result" && (
        <PracticeResultView
          stats={stats}
          onRestart={() => startSession("practice")}
          onStartMain={() => startSession("main")}
        />
      )}

      {phase === "main" && (
        <SessionView
          mode="main"
          stimulus={stimulus}
          responseFeedback={responseFeedback}
          stats={stats}
          elapsedSeconds={elapsedSeconds}
          remainingSeconds={remainingSeconds}
          progressPercent={progressPercent}
          durationSeconds={MAIN_DURATION_SECONDS}
          onRespond={registerResponse}
        />
      )}

      {phase === "result" && finalPayload && (
        <ResultView
          payload={finalPayload}
          patientId={patientId}
          onRestart={() => {
            setFinalPayload(null);
            startSession("practice");
          }}
        />
      )}

      {showInfo && (
        <TestInfoModal onClose={() => setShowInfo(false)} />
      )}
    </>
  );
}

function GuideView({
  speechNotice,
  onSpeak,
  onStartPractice,
}: {
  speechNotice: string;
  onSpeak: () => void;
  onStartPractice: () => void;
}) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-2xl font-bold text-slate-900">
        Go / No-Go (주의력) 안내
      </h2>

      <p className="mt-2 text-sm leading-6 text-slate-500">
        검사를 시작하기 전에 어떤 검사인지, 무엇을
        측정하는지 확인하세요. 준비가 되면 연습 시작을
        눌러 짧은 연습을 진행한 뒤 본 검사로 넘어갑니다.
      </p>

      <section className="mt-5 rounded-2xl border border-[#ead7c8] p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-slate-800">
            🧪 이 검사는 다음을 측정합니다
          </h3>

          <span className="rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-600">
            주의력
          </span>
        </div>

        <ul className="mt-4 list-inside list-disc space-y-2 text-sm text-slate-600">
          <li>지속 주의력</li>
          <li>반응 억제</li>
          <li>주의 편차와 반응 누락 여부</li>
        </ul>

        <div className="mt-5">
          <h3 className="font-bold text-slate-800">
            ▣ 관련 연구
          </h3>

          <div className="mt-3 border-l-2 border-blue-500 bg-slate-50 px-4 py-3">
            <p className="font-semibold text-blue-800">
              SART (Sustained Attention to Response Task)
            </p>

            <p className="mt-1 text-xs italic text-slate-500">
              Robertson, Manly, Andrade, Baddeley &amp; Yiend
              (1997)
            </p>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              반응 오류와 누락을 통해 지속적인 주의 상태를
              관찰하는 방식의 참고 구조입니다.
            </p>
          </div>
        </div>

        <p className="mt-4 text-xs text-slate-400">
          ⚠ 이 검사는 참고용이며 의료 진단을 대체하지
          않습니다.
        </p>
      </section>

      <section className="mt-4 rounded-2xl border border-[#ead7c8] p-5">
        <h3 className="font-bold text-slate-800">진행 순서</h3>

        <ol className="mt-4 list-inside list-decimal space-y-3 text-sm leading-6 text-slate-600">
          <li>안내를 충분히 읽고 연습 시작을 누릅니다.</li>
          <li>
            초록색 원에는 스페이스바를 누르고, 빨간색
            원에는 반응하지 않습니다.
          </li>
          <li>
            연습 완료 후 본 검사를 시작하며, 결과는
            참고용 점수로 저장됩니다.
          </li>
        </ol>
      </section>

      <div className="mt-5">
        <p className="text-sm text-slate-500">
          💡 음성 안내가 부담스러우면 화면의 글을 읽어도
          됩니다.
        </p>

        {speechNotice && (
          <p className="mt-2 text-xs text-purple-600">
            {speechNotice}
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onSpeak}
            className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
          >
            🔊 음성 안내 듣기
          </button>

          <button
            type="button"
            onClick={onStartPractice}
            className="rounded-xl bg-[#b85c3d] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
          >
            → 연습 시작
          </button>
        </div>
      </div>
    </section>
  );
}

function SessionView({
  mode,
  stimulus,
  responseFeedback,
  stats,
  elapsedSeconds,
  remainingSeconds,
  progressPercent,
  durationSeconds,
  onRespond,
}: {
  mode: "practice" | "main";
  stimulus: StimulusColor;
  responseFeedback: ResponseFeedback;
  stats: SessionStats;
  elapsedSeconds: number;
  remainingSeconds: number;
  progressPercent: number;
  durationSeconds: number;
  onRespond: () => void;
}) {
  const feedbackClassName =
    responseFeedback?.kind === "correct"
      ? "border-emerald-400 bg-emerald-50 ring-4 ring-emerald-100"
      : responseFeedback?.kind === "incorrect"
        ? "border-red-400 bg-red-50 ring-4 ring-red-100"
        : responseFeedback?.kind === "early"
          ? "border-amber-400 bg-amber-50 ring-4 ring-amber-100"
          : "border-[#ead7c8] bg-slate-50";

  const feedbackBadgeClassName =
    responseFeedback?.kind === "correct"
      ? "border-emerald-200 bg-white text-emerald-600"
      : responseFeedback?.kind === "incorrect"
        ? "border-red-200 bg-white text-red-600"
        : "border-amber-200 bg-white text-amber-700";

  const handlePointerResponse = (
    event: PointerEvent<HTMLElement>
  ) => {
    event.preventDefault();
    onRespond();
  };

  return (
    <div className="space-y-4">
      <section
        className={`rounded-3xl p-5 ${
          mode === "practice"
            ? "bg-[#738178] text-white"
            : "border border-amber-200 bg-amber-50 text-slate-800"
        }`}
      >
        <h2 className="font-bold">
          {mode === "practice"
            ? "▶ 연습해봅시다"
            : "● 실제 검사 진행 중"}
        </h2>

        <p
          className={`mt-2 text-sm leading-6 ${
            mode === "practice"
              ? "text-white/85"
              : "text-slate-600"
          }`}
        >
          초록 원이 보이면 스페이스바를 누르세요. 빨간
          원이 보이면 아무것도 하지 마세요.
          {mode === "main"
            ? ` 본 검사는 ${MAIN_DURATION_SECONDS}초간 진행됩니다.`
            : ` ${PRACTICE_DURATION_SECONDS}초간 연습합니다.`}
        </p>
      </section>

      <ResponseRuleCard />

      <section className="rounded-3xl border border-[#ead7c8] bg-white px-4 py-3 shadow-sm">
        <div className="grid gap-4 lg:grid-cols-[auto_1fr_auto] lg:items-center">
          <span className="w-fit rounded-md border border-purple-200 bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-600">
            {mode === "practice" ? "연습" : "본 검사"}
          </span>

          <div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <p className="mt-1 text-center text-xs text-slate-400">
              {elapsedSeconds}초 / {durationSeconds}초
            </p>
          </div>

          <div className="flex flex-wrap gap-5 text-xs">
            <StatLabel
              label="남은 시간"
              value={`${remainingSeconds}초`}
              valueClassName="text-orange-500"
            />

            <StatLabel
              label="시행 수"
              value={`${stats.attempts}회`}
              valueClassName="text-purple-500"
            />

            <StatLabel
              label="올바른 반응"
              value={`${stats.correct}`}
              valueClassName="text-emerald-500"
            />
          </div>
        </div>
      </section>

      <section
        role="button"
        tabIndex={-1}
        aria-label="검사 반응 영역"
        onPointerDown={handlePointerResponse}
        className={`relative flex min-h-[430px] cursor-pointer select-none items-center justify-center rounded-3xl border border-dashed p-6 transition ${feedbackClassName}`}
      >
        {responseFeedback && (
          <div
            key={responseFeedback.serial}
            className={`absolute left-1/2 top-5 z-10 -translate-x-1/2 rounded-full border px-4 py-2 text-sm font-bold shadow-sm ${feedbackBadgeClassName}`}
          >
            {responseFeedback.message}
          </div>
        )}

        {responseFeedback && (
          <div
            key={`pulse-${responseFeedback.serial}`}
            className={`absolute h-32 w-32 rounded-full opacity-30 animate-ping ${
              responseFeedback.kind === "correct"
                ? "bg-emerald-400"
                : responseFeedback.kind === "incorrect"
                  ? "bg-red-400"
                  : "bg-amber-400"
            }`}
          />
        )}

        {stimulus ? (
          <div
            className={`h-40 w-40 rounded-full shadow-2xl transition ${
              stimulus === "green"
                ? "bg-emerald-500 shadow-emerald-300"
                : "bg-red-500 shadow-red-300"
            }`}
            aria-label={
              stimulus === "green" ? "초록색 원" : "빨간색 원"
            }
          />
        ) : (
          <p className="text-sm text-slate-400">
            잠시 후 원이 나타납니다...
          </p>
        )}
      </section>

      <div className="text-center">
        <p className="text-sm text-slate-500">
          초록 원이 보이면 아래 버튼이나 키보드
          스페이스바를 누르세요.
        </p>

        <button
          type="button"
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onRespond();
          }}
          className="mt-3 min-w-60 rounded-xl border-2 border-slate-400 bg-white px-8 py-4 font-mono text-lg font-bold tracking-[0.3em] text-slate-700 shadow-sm transition hover:border-[#b85c3d] hover:text-[#b85c3d] active:translate-y-0.5 active:bg-slate-100"
        >
          SPACE BAR
        </button>
      </div>
    </div>
  );
}

function ResponseRuleCard() {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-4 shadow-sm">
      <h2 className="font-bold text-purple-700">
        💡 🎯 반응 규칙
      </h2>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="flex items-center gap-3 rounded-xl border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3">
          <span className="h-7 w-7 shrink-0 rounded-full bg-emerald-500" />

          <div>
            <p className="font-bold text-emerald-600">
              초록 원이 보이면
            </p>
            <p className="text-sm text-slate-500">
              → 스페이스바 누르기
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border-l-4 border-red-500 bg-red-50 px-4 py-3">
          <span className="h-7 w-7 shrink-0 rounded-full bg-red-500" />

          <div>
            <p className="font-bold text-red-500">
              빨간 원이 보이면
            </p>
            <p className="text-sm text-slate-500">
              → 아무것도 하지 않기
            </p>
          </div>
        </div>
      </div>

      <p className="mt-3 rounded-lg bg-amber-100 px-3 py-2 text-xs text-amber-700">
        💡 원은 약 0.65초 동안 표시됩니다. 키보드
        스페이스바가 가장 정확합니다.
      </p>
    </section>
  );
}

function PracticeResultView({
  stats,
  onRestart,
  onStartMain,
}: {
  stats: SessionStats;
  onRestart: () => void;
  onStartMain: () => void;
}) {
  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-[#738178] p-5 text-white">
        <h2 className="font-bold">▶ 연습해봅시다</h2>

        <p className="mt-2 text-sm text-white/85">
          연습 결과를 확인하고 준비가 되면 본 검사를
          시작하세요.
        </p>
      </section>

      <section className="rounded-3xl border border-[#ead7c8] bg-white px-5 py-12 text-center shadow-sm">
        <h2 className="text-2xl font-bold text-slate-900">
          연습 완료! 👍
        </h2>

        <div className="mx-auto mt-8 grid max-w-xl grid-cols-3 gap-5">
          <ResultNumber
            value={stats.correct}
            label="올바른 반응"
            className="text-emerald-500"
          />

          <ResultNumber
            value={stats.missedGreen}
            label="놓친 초록"
            className="text-orange-500"
          />

          <ResultNumber
            value={stats.redErrors}
            label="빨강에 반응"
            className="text-red-500"
          />
        </div>

        <p className="mt-8 font-semibold text-slate-700">
          이제 본 검사를 시작합니다. 같은 방식으로
          진행됩니다.
        </p>

        <p className="mt-2 text-sm text-slate-400">
          초록 원 → 스페이스바 누르기 · 빨간 원 → 가만히
          있기
        </p>

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onRestart}
            className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
          >
            연습 다시하기
          </button>

          <button
            type="button"
            onClick={onStartMain}
            className="rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-8 py-4 font-bold text-white shadow-lg transition hover:opacity-90"
          >
            본 검사 시작 →
          </button>
        </div>
      </section>
    </div>
  );
}

function ResultView({
  payload,
  patientId,
  onRestart,
}: {
  payload: DetailedResultPayload;
  patientId: string;
  onRestart: () => void;
}) {
  const attentionScore = payload.measuredDomains.attention;
  const resultLabel = getSeniorResultLabel(payload.score);

  const dashboardHref = patientId
    ? `/guardian/health-test?patientId=${patientId}`
    : "/guardian/health-test";

  const patientHref = patientId
    ? `/guardian/patients/${patientId}?tab=senior-care`
    : "/guardian/patients";

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <p className="text-sm text-slate-400">
              검사 일시: {formatDateTime(payload.completedAt)}
            </p>

            <div className="mt-2 flex items-end gap-2">
              <p
                className={`text-6xl font-black ${
                  payload.score >= 60
                    ? "text-amber-500"
                    : "text-red-500"
                }`}
              >
                {payload.score}
              </p>

              <p className="pb-2 text-2xl text-slate-500">
                / 100
              </p>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <ResultBadge
                label={resultLabel}
                score={payload.score}
              />

              <span className="rounded-md border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-600">
                부분 측정 (1/4 영역)
              </span>
            </div>
          </div>

          <p className="max-w-md text-sm leading-6 text-slate-500">
            결과는 참고용입니다. 낮은 점수가 반복되거나
            일상생활 변화가 함께 관찰되면 전문기관 상담을
            고려하세요.
          </p>
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <header className="border-b border-[#ead7c8] px-5 py-4">
            <h2 className="font-bold text-slate-800">
              영역별 점수 (0~10)
            </h2>
          </header>

          <div className="flex min-h-72 flex-col items-center justify-center p-6 text-center">
            <p className="text-5xl">📊</p>

            <p className="mt-4 text-sm text-slate-400">
              레이더 차트는 3개 이상의 인지 영역이 측정되면
              표시할 수 있습니다.
            </p>

            <p className="mt-2 text-xs text-slate-400">
              현재 측정된 영역: 1개
            </p>
          </div>
        </article>

        <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <header className="border-b border-[#ead7c8] px-5 py-4">
            <h2 className="font-bold text-slate-800">
              영역별 분석
            </h2>
          </header>

          <div className="space-y-4 p-5">
            <DomainRow label="시공간 인식" score={null} />
            <DomainRow label="실행 기능" score={null} />
            <DomainRow
              label="주의력"
              score={attentionScore}
            />
            <DomainRow label="기억력" score={null} />

            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-700">
              시공간 인식, 실행 기능, 기억력 영역은 이번
              검사에서 측정되지 않았습니다.
            </div>
          </div>
        </article>
      </section>

      <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <header className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-800">
            💡 주요 관찰 포인트
          </h2>
        </header>

        <div className="space-y-3 p-4">
          <ObservationLine>
            이번 세션에서는 주의력 영역 1개가
            측정되었습니다.
          </ObservationLine>

          <ObservationLine>
            정확도는 {payload.accuracy.toFixed(1)}%이며,
            평균 반응시간은{" "}
            {payload.averageReactionMs === null
              ? "측정되지 않음"
              : `${payload.averageReactionMs}ms`}
            입니다.
          </ObservationLine>

          {payload.score < 60 && (
            <ObservationLine>
              낮은 점수가 반복되면 충분한 휴식 후 다시
              검사하고, 필요하면 전문기관 상담을
              고려하세요.
            </ObservationLine>
          )}
        </div>
      </section>

      <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
        <h2 className="font-bold text-slate-800">
          검사 항목별 결과
        </h2>

        <article className="mt-4 rounded-2xl bg-slate-50 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-bold text-slate-800">
                Go / No-Go
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                정확도 {payload.accuracy.toFixed(1)}% · 시행{" "}
                {payload.attempts}회 · 놓친 초록{" "}
                {payload.missedGreen}회 · 빨강 오류{" "}
                {payload.redErrors}회
              </p>
            </div>

            <span className="rounded-md border border-red-200 bg-red-50 px-3 py-1 text-sm font-bold text-red-500">
              {attentionScore.toFixed(1)} / 10
            </span>
          </div>
        </article>
      </section>

      <section className="rounded-3xl bg-[#738178] p-5 text-white">
        <h2 className="font-bold">
          ⓘ 이 결과는 참고용입니다
        </h2>

        <p className="mt-2 text-sm leading-6 text-white/85">
          현재 결과 저장은 프론트엔드 프로토타입입니다.
          추후 백엔드 API에서 원시 반응 데이터, 점수 산식,
          AI 분석 결과를 받아 이 화면에 표시하도록 연결할
          수 있습니다.
        </p>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link
          href={dashboardHref}
          className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white"
        >
          검사 대시보드로
        </Link>

        <Link
          href={patientHref}
          className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700"
        >
          환자 시니어케어 보기
        </Link>

        <button
          type="button"
          onClick={onRestart}
          className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700"
        >
          다시 검사
        </button>
      </div>
    </div>
  );
}

function TestInfoModal({
  onClose,
}: {
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="go-no-go-info-title"
    >
      <button
        type="button"
        aria-label="검사 정보 닫기"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <section className="relative z-10 w-full max-w-lg rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="go-no-go-info-title"
              className="text-xl font-bold text-slate-900"
            >
              Go / No-Go 검사 정보
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              초록 신호에는 반응하고 빨간 신호에는 반응을
              억제하면서 지속적인 주의와 반응 억제 상태를
              관찰합니다.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-2xl text-slate-400"
          >
            ×
          </button>
        </div>

        <div className="mt-5 space-y-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
          <p>· 연습: {PRACTICE_DURATION_SECONDS}초</p>
          <p>· 본 검사: {MAIN_DURATION_SECONDS}초</p>
          <p>· 초록 원: 스페이스바 입력</p>
          <p>· 빨간 원: 반응하지 않기</p>
          <p>· 결과는 의료 진단이 아닌 참고 자료</p>
        </div>
      </section>
    </div>
  );
}

function StatLabel({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: string;
  valueClassName: string;
}) {
  return (
    <div>
      <p className="text-slate-400">{label}</p>
      <p className={`mt-1 font-bold ${valueClassName}`}>
        {value}
      </p>
    </div>
  );
}

function ResultNumber({
  value,
  label,
  className,
}: {
  value: number;
  label: string;
  className: string;
}) {
  return (
    <div>
      <p className={`text-4xl font-black ${className}`}>
        {value}
      </p>
      <p className="mt-2 text-sm text-slate-400">
        {label}
      </p>
    </div>
  );
}

function ResultBadge({
  label,
  score,
}: {
  label: string;
  score: number;
}) {
  const className =
    score >= 80
      ? "border-green-200 bg-green-50 text-green-600"
      : score >= 60
        ? "border-amber-200 bg-amber-50 text-amber-600"
        : "border-red-200 bg-red-50 text-red-600";

  return (
    <span
      className={`rounded-md border px-3 py-1 text-xs font-semibold ${className}`}
    >
      {label}
    </span>
  );
}

function DomainRow({
  label,
  score,
}: {
  label: string;
  score: number | null;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <p
          className={`font-semibold ${
            score === null
              ? "text-slate-400"
              : "text-slate-800"
          }`}
        >
          {label}
        </p>

        <p
          className={`font-bold ${
            score === null
              ? "text-slate-300"
              : score >= 6
                ? "text-amber-500"
                : "text-red-500"
          }`}
        >
          {score === null ? "미측정" : `${score.toFixed(1)} / 10`}
        </p>
      </div>

      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
        {score !== null && (
          <div
            className={`h-full rounded-full ${
              score >= 6 ? "bg-amber-400" : "bg-red-500"
            }`}
            style={{ width: `${score * 10}%` }}
          />
        )}
      </div>
    </div>
  );
}

function ObservationLine({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl bg-[#738178] px-4 py-3 text-sm leading-6 text-white">
      ● {children}
    </div>
  );
}

function createSessionSummary(stats: SessionStats) {
  const accuracy =
    stats.attempts === 0
      ? 0
      : (stats.correct / stats.attempts) * 100;

  const averageReactionMs =
    stats.reactionTimes.length === 0
      ? null
      : Math.round(
          stats.reactionTimes.reduce(
            (sum, reactionTime) =>
              sum + reactionTime,
            0
          ) / stats.reactionTimes.length
        );

  return {
    accuracy,
    averageReactionMs,
  };
}

function buildDetailedResultPayload(
  patientId: string,
  stats: SessionStats,
  startedAt: string
): DetailedResultPayload {
  const summary = createSessionSummary(stats);
  const score = Math.max(
    0,
    Math.min(100, Math.round(summary.accuracy))
  );

  return {
    patientId,
    testId: "go-no-go",
    startedAt,
    completedAt: new Date().toISOString(),
    score,
    accuracy: summary.accuracy,
    averageReactionMs: summary.averageReactionMs,
    attempts: stats.attempts,
    correct: stats.correct,
    greenCorrect: stats.greenCorrect,
    redWithheld: stats.redWithheld,
    missedGreen: stats.missedGreen,
    redErrors: stats.redErrors,
    prematureResponses: stats.prematureResponses,
    measuredDomains: {
      attention: score / 10,
      visuospatial: null,
      executive: null,
      memory: null,
    },
  };
}

function persistDetailedResult(
  payload: DetailedResultPayload
) {
  try {
    const saved = window.localStorage.getItem(
      DETAILED_RESULT_STORAGE_KEY
    );

    const previousResults = saved
      ? (JSON.parse(saved) as DetailedResultPayload[])
      : [];

    const nextResults = [payload, ...previousResults].slice(
      0,
      50
    );

    window.localStorage.setItem(
      DETAILED_RESULT_STORAGE_KEY,
      JSON.stringify(nextResults)
    );

    /*
     * 백엔드 연동 시 아래 형태로 교체할 수 있습니다.
     *
     * await fetch("/api/senior-care/go-no-go/results", {
     *   method: "POST",
     *   headers: { "Content-Type": "application/json" },
     *   body: JSON.stringify(payload),
     * });
     */
  } catch {
    // 로컬 저장 실패가 검사 결과 화면을 막지 않도록 처리합니다.
  }
}

function getPhaseLabel(phase: TestPhase) {
  if (phase === "guide") {
    return "검사 안내";
  }

  if (phase === "practice") {
    return "연습 단계 (점수 미반영)";
  }

  if (phase === "practice-result") {
    return "연습 완료";
  }

  if (phase === "main") {
    return "본 검사 진행 중";
  }

  return "검사 결과";
}

function randomInteger(minimum: number, maximum: number) {
  return Math.floor(
    Math.random() * (maximum - minimum + 1) + minimum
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
