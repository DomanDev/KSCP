import type {
  CaregiverReviewListResponse,
} from "@/lib/caregiverReviewApi";

export default function CaregiverReviewPanel({
  data,
  isLoading = false,
  errorMessage = "",
}: {
  data:
    | CaregiverReviewListResponse
    | null;

  isLoading?: boolean;
  errorMessage?: string;
}) {
  if (isLoading) {
    return (
      <div className="py-12 text-center text-sm font-semibold text-slate-400">
        리뷰를 불러오는 중입니다.
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
        {errorMessage}
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const average =
    data.average_rating !== null
      ? Number(
          data.average_rating
        )
      : null;

  return (
    <div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-5">
          <p className="text-sm text-slate-500">
            평균 별점
          </p>

          <p className="mt-2 text-3xl font-bold text-slate-900">
            {average !== null
              ? `★ ${average.toFixed(1)}`
              : "-"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-5">
          <p className="text-sm text-slate-500">
            받은 리뷰
          </p>

          <p className="mt-2 text-3xl font-bold text-slate-900">
            {data.review_count}개
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-[#ead7c8] p-5">
        <h3 className="font-bold text-slate-900">
          별점 분포
        </h3>

        <div className="mt-4 space-y-3">
          {data.rating_counts.map(
            (item) => {
              const rate =
                data.review_count > 0
                  ? (
                      item.count /
                      data.review_count
                    ) *
                    100
                  : 0;

              return (
                <div
                  key={item.rating}
                  className="flex items-center gap-3 text-sm"
                >
                  <span className="w-10 font-semibold text-slate-600">
                    {item.rating}점
                  </span>

                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{
                        width:
                          `${rate}%`,
                      }}
                    />
                  </div>

                  <span className="w-8 text-right text-slate-400">
                    {item.count}
                  </span>
                </div>
              );
            }
          )}
        </div>
      </section>

      <section>
        <h3 className="font-bold text-slate-900">
          리뷰
        </h3>

        {data.reviews.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[#ead7c8] px-5 py-10 text-center text-sm text-slate-400">
            아직 작성된 리뷰가 없습니다.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {data.reviews.map(
              (review) => (
                <article
                  key={review.id}
                  className="rounded-2xl border border-[#ead7c8] bg-white p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-lg text-amber-400">
                      {"★".repeat(
                        review.rating
                      )}
                      <span className="text-slate-200">
                        {"★".repeat(
                          5 -
                            review.rating
                        )}
                      </span>
                    </span>

                    <span className="text-xs text-slate-400">
                      {new Date(
                        review.created_at
                      ).toLocaleDateString(
                        "ko-KR"
                      )}
                    </span>
                  </div>

                  <p className="mt-3 text-sm leading-6 text-slate-600">
                    {review.comment ||
                      "별점만 작성된 리뷰입니다."}
                  </p>
                </article>
              )
            )}
          </div>
        )}
      </section>
    </div>
  );
}