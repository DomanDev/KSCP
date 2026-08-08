import type {
  CompletedCareHistory,
} from "@/lib/completedCareHistoryApi";

export default function CompletedCareHistoryView({
  history,
}: {
  history: CompletedCareHistory;
}) {
  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-slate-900">
            {history.patient_name}
          </h1>

          <span className="rounded-md border border-green-200 bg-green-50 px-2 py-1 text-xs font-semibold text-green-700">
            돌봄 완료
          </span>
        </div>

        <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <HistoryInfo
            label="담당 간병인"
            value={
              history.caregiver_name
            }
          />

          <HistoryInfo
            label="배정 기간"
            value={`${history.start_date} ~ ${history.end_date}`}
          />

          <HistoryInfo
            label="완료일"
            value={
              formatDateTime(
                history.completed_at
              )
            }
          />

          <HistoryInfo
            label="돌봄 기록"
            value={`${history.care_records.length}건`}
          />
        </div>
      </section>

      <section className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <h2 className="font-bold text-slate-900">
          보호자 리뷰
        </h2>

        {history.review ? (
          <>
            <div className="mt-4 text-2xl text-amber-400">
              {"★".repeat(
                history.review.rating
              )}
              <span className="text-slate-200">
                {"★".repeat(
                  5 -
                    history.review.rating
                )}
              </span>
            </div>

            <p className="mt-3 text-sm leading-6 text-slate-600">
              {history.review.comment ||
                "별점만 작성된 리뷰입니다."}
            </p>
          </>
        ) : (
          <p className="mt-4 text-sm text-slate-400">
            등록된 리뷰가 없습니다.
          </p>
        )}
      </section>

      <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-6 py-4">
          <h2 className="font-bold text-slate-900">
            돌봄 기록
          </h2>
        </div>

        {history.care_records.length ===
        0 ? (
          <p className="px-6 py-12 text-center text-sm text-slate-400">
            작성된 돌봄 기록이 없습니다.
          </p>
        ) : (
          <div className="divide-y divide-[#f0e2d6]">
            {history.care_records.map(
              (record) => (
                <CompletedRecord
                  key={record.id}
                  record={record}
                />
              )
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function CompletedRecord({
  record,
}: {
  record:
    CompletedCareHistory[
      "care_records"
    ][number];
}) {
  return (
    <details className="px-6 py-5">
      <summary className="cursor-pointer font-semibold text-slate-800">
        {record.care_date}
        {record.risk_level ===
          "HIGH" && (
          <span className="ml-2 rounded-md bg-red-50 px-2 py-1 text-xs text-red-600">
            주의 기록
          </span>
        )}
      </summary>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <RecordSection
          title="관찰"
          value={
            record.observation
          }
        />

        <RecordSection
          title="식사 · 영양"
          value={
            record.meals
          }
        />

        <RecordSection
          title="배변 · 수면"
          value={
            record.bowel_sleep
          }
        />

        <RecordSection
          title="인수인계"
          value={
            record.handover
          }
        />
      </div>
    </details>
  );
}

function RecordSection({
  title,
  value,
}: {
  title: string;
  value: Record<
    string,
    unknown
  >;
}) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <p className="text-sm font-bold text-slate-700">
        {title}
      </p>

      {Object.keys(value).length ===
      0 ? (
        <p className="mt-2 text-sm text-slate-400">
          기록 없음
        </p>
      ) : (
        <div className="mt-3 space-y-2 text-sm text-slate-600">
          {Object.entries(
            value
          ).map(
            ([key, item]) => (
              <p key={key}>
                <span className="font-semibold">
                  {key}
                </span>
                {" · "}
                {formatValue(item)}
              </p>
            )
          )}
        </div>
      )}
    </div>
  );
}

function HistoryInfo({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="text-xs font-semibold text-slate-400">
        {label}
      </p>

      <p className="mt-1 font-semibold text-slate-700">
        {value}
      </p>
    </div>
  );
}

function formatValue(
  value: unknown
) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "-";
  }

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value);
  }

  return JSON.stringify(value);
}

function formatDateTime(
  value: string | null
) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  return Number.isNaN(
    date.getTime()
  )
    ? "-"
    : date.toLocaleString(
        "ko-KR"
      );
}