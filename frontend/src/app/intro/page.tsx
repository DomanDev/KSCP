import Link from "next/link";

export default function IntroPage() {
  return (
    <main className="min-h-screen bg-[#f7f3eb] text-slate-900">
      <section className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-6 py-16">
        <div className="max-w-3xl">
          <p className="mb-4 text-sm font-semibold text-[#b85c3d]">
            CareAdvisor
          </p>

          <h1 className="text-4xl font-bold leading-tight tracking-tight md:text-5xl">
            비의료 재가 돌봄을 더 쉽게 연결하는 관계자 플랫폼
          </h1>

          <p className="mt-6 text-lg leading-8 text-slate-600">
            CareAdvisor는 보호자, 케어코디네이터, 운영 관리자가 함께 사용할 수 있는
            돌봄 관리 서비스입니다. 환자 정보, 돌봄 일정, AI 기반 스케줄 추천,
            체크리스트 기록을 하나의 화면에서 관리할 수 있도록 설계합니다.
          </p>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
              <h2 className="font-bold text-[#b85c3d]">보호자</h2>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                환자 정보를 등록하고 필요한 돌봄 일정과 요청사항을 관리합니다.
              </p>
            </div>

            <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
              <h2 className="font-bold text-[#b85c3d]">케어코디네이터</h2>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                배정된 일정과 체크리스트를 확인하고 돌봄 수행 기록을 남깁니다.
              </p>
            </div>

            <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
              <h2 className="font-bold text-[#b85c3d]">관리자</h2>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                사용자 승인, 전체 일정, AI 추천 결과, 서비스 운영 현황을 관리합니다.
              </p>
            </div>
          </div>

          <div className="mt-10">
            <Link
              href="/"
              className="inline-flex rounded-xl bg-[#b85c3d] px-6 py-3 font-semibold text-white transition hover:bg-[#a64f34]"
            >
              로그인 화면으로 이동
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}