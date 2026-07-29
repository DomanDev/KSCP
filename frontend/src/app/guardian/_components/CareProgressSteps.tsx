import {
  getAssignmentProgress,
  getAssignmentStageIndex,
} from "../_lib/caregiverAssignmentApi";


const CARE_PROGRESS_STEPS = [
  "등록",
  "요청",
  "수락",
  "진행",
  "기록",
] as const;


type CareProgressStepsProps = {
  status: string;
  compact?: boolean;
};


export default function CareProgressSteps({
  status,
  compact = false,
}: CareProgressStepsProps) {
  const currentStageIndex =
    getAssignmentStageIndex(
      status
    );

  const progress =
    getAssignmentProgress(
      status
    );

  return (
    <div
      className={
        compact
          ? (
              "mx-auto w-full " +
              "min-w-[260px] " +
              "max-w-[320px]"
            )
          : (
              "rounded-2xl " +
              "bg-[#fffaf6] p-4"
            )
      }
    >
      {!compact && (
        <div className="mb-3 flex items-center justify-between gap-3 text-sm">
          <span className="text-slate-500">
            케어 진행 상태
          </span>

          <span className="font-semibold text-blue-600">
            {progress}
          </span>
        </div>
      )}

      <div
        className="h-2 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-label="케어 진행 상태"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={
          Number.parseInt(
            progress,
            10
          )
        }
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all duration-300"
          style={{
            width: progress,
          }}
        />
      </div>

      <div className="mt-3 grid grid-cols-5 gap-1 text-center text-[11px] sm:text-xs">
        {CARE_PROGRESS_STEPS.map(
          (
            step,
            index
          ) => {
            const isCurrent =
              index ===
              currentStageIndex;

            const isCompleted =
              index <
              currentStageIndex;

            return (
              <span
                key={step}
                className={
                  isCurrent
                    ? (
                        "font-bold " +
                        "text-[#b85c3d]"
                      )
                    : isCompleted
                      ? (
                          "font-semibold " +
                          "text-blue-600"
                        )
                      : "text-slate-400"
                }
              >
                {step}
              </span>
            );
          }
        )}
      </div>
    </div>
  );
}