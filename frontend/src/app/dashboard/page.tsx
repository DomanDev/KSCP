import Link from "next/link";

const summaryCards = [
  {
    title: "전체 사용자",
    value: "56",
    description: "보호자 40 · 간병인 16",
    bg: "bg-blue-500",
    href: "/dashboard/users",
  },
  {
    title: "등록 환자",
    value: "62",
    description: "전체 62명 중 활성",
    bg: "bg-purple-500",
    href: "/dashboard/patients",
  },
  {
    title: "활성 배정",
    value: "60",
    description: "전체 63건",
    bg: "bg-emerald-500",
    href: "/dashboard/assignments",
  },
  {
    title: "미수금 청구서",
    value: "17",
    description: "연체 6건 포함",
    bg: "bg-red-500",
    href: "/dashboard/billing",
  },
];

const operationMetrics = [
  ["AI 스케줄 승인 대기", "10", "bg-violet-50", ""],
  ["완료된 방문", "1370", "bg-emerald-50", ""],
  ["방문 결근", "44", "bg-yellow-50", ""],
  ["감사 로그", "20", "bg-blue-50", ""],
  ["지원 메시지", "180", "bg-pink-50", ""],
  ["매출 현황", "매출 보기 ›", "bg-slate-50", "/dashboard/revenue"],
];

export default function DashboardPage() {
  return (
    <>
      <header className="mb-8 rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#b85c3d]">
              CareAdvisor 관리자
            </p>
            <h1 className="mt-2 text-3xl font-bold">안녕하세요, 관리자님</h1>
            <p className="mt-2 text-sm text-slate-500">
              전체 돌봄 운영 현황을 한눈에 확인할 수 있습니다.
            </p>
          </div>

          <div className="flex gap-3">
            <Link
              href="/dashboard/ai-approvals"
              className="rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              AI 승인
            </Link>

            <Link
              href="/dashboard/assignments"
              className="rounded-xl bg-[#b85c3d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              배정 관리
            </Link>
          </div>
        </div>
      </header>

      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => (
          <Link
            key={card.title}
            href={card.href}
            className={`rounded-3xl ${card.bg} p-6 text-white shadow-sm transition hover:-translate-y-1 hover:shadow-md`}
          >
            <p className="text-sm font-semibold opacity-90">{card.title}</p>
            <h2 className="mt-4 text-4xl font-bold">{card.value}</h2>
            <p className="mt-2 text-sm opacity-90">{card.description}</p>
          </Link>
        ))}
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_0.8fr]">
        <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">운영 지표</h2>

          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {operationMetrics.map(([title, value, bg, href]) => {
              const content = (
                <>
                  <p className="text-sm text-slate-500">{title}</p>
                  <p className="mt-3 text-2xl font-bold text-[#b85c3d]">
                    {value}
                  </p>
                </>
              );

              if (href) {
                return (
                  <Link
                    key={title}
                    href={href}
                    className={`block rounded-2xl ${bg} p-5 transition hover:-translate-y-0.5 hover:shadow-sm`}
                  >
                    {content}
                  </Link>
                );
              }

              return (
                <div key={title} className={`rounded-2xl ${bg} p-5`}>
                  {content}
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">빠른 액션</h2>

          <div className="mt-5 space-y-3">
            {[
              ["AI 스케줄 승인", "/dashboard/ai-approvals"],
              ["사용자 관리", "/dashboard/users"],
              ["매출 리포트", "/dashboard/revenue"],
              ["고객 지원", "/dashboard/messages"],
            ].map(([label, href]) => (
              <Link
                key={label}
                href={href}
                className="block w-full rounded-2xl border border-[#ead7c8] bg-white px-4 py-4 text-left font-semibold text-slate-700 transition hover:bg-[#faf7f0] hover:text-[#b85c3d]"
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
