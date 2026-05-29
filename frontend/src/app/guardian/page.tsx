import Link from "next/link";

export default function GuardianPage() {
  return (
    <>
      <header className="mb-8 rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#b85c3d]">
              CareAdvisor 보호자
            </p>
            <h1 className="mt-2 text-3xl font-bold">안녕하세요, 보호자님</h1>
            <p className="mt-2 text-sm text-slate-500">
              가족의 돌봄 현황과 요청 상태를 한눈에 확인할 수 있습니다.
            </p>
          </div>

          <div className="flex gap-3">
            <Link
              href="/guardian/caregiver-matching"
              className="rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              케어기버 찾기
            </Link>

            <Link
              href="/guardian/patients/new"
              className="rounded-xl bg-[#b85c3d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              환자 등록
            </Link>
          </div>
        </div>
      </header>

      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-3xl bg-blue-500 p-6 text-white shadow-sm">
          <p className="text-sm font-semibold opacity-90">등록 환자</p>
          <h2 className="mt-4 text-4xl font-bold">4</h2>
          <p className="mt-2 text-sm opacity-90">가족 돌봄 대상자</p>
        </div>

        <div className="rounded-3xl bg-emerald-500 p-6 text-white shadow-sm">
          <p className="text-sm font-semibold opacity-90">진행 중 케어</p>
          <h2 className="mt-4 text-4xl font-bold">3</h2>
          <p className="mt-2 text-sm opacity-90">현재 돌봄 진행 중</p>
        </div>

        <div className="rounded-3xl bg-yellow-500 p-6 text-white shadow-sm">
          <p className="text-sm font-semibold opacity-90">수락 대기</p>
          <h2 className="mt-4 text-4xl font-bold">1</h2>
          <p className="mt-2 text-sm opacity-90">케어기버 응답 대기</p>
        </div>

        <div className="rounded-3xl bg-purple-500 p-6 text-white shadow-sm">
          <p className="text-sm font-semibold opacity-90">오늘 일정</p>
          <h2 className="mt-4 text-4xl font-bold">0</h2>
          <p className="mt-2 text-sm opacity-90">예정 없음</p>
        </div>
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
        <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">내 환자 현황</h2>
            <Link
              href="/guardian/patients"
              className="text-sm font-semibold text-slate-500 hover:text-[#b85c3d]"
            >
              전체 관리 ›
            </Link>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {[
              ["전OO", "수락 대기", "69세 · 여성 · 중증 치매", "40%"],
              ["박OO", "수락됨", "68세 · 남성 · 정상", "60%"],
            ].map(([name, status, detail, progress]) => (
              <div
                key={name}
                className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold">{name}</h3>
                    <p className="mt-1 text-sm text-slate-500">{detail}</p>
                  </div>

                  <span className="rounded-full bg-[#fff1e8] px-3 py-1 text-xs font-semibold text-[#b85c3d]">
                    {status}
                  </span>
                </div>

                <div className="mt-5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">케어 진행 상태</span>
                    <span className="font-semibold text-blue-600">
                      {progress}
                    </span>
                  </div>

                  <div className="mt-2 h-2 rounded-full bg-slate-100">
                    <div
                      className="h-2 rounded-full bg-blue-500"
                      style={{ width: progress }}
                    />
                  </div>
                </div>

                <Link
                  href="/guardian/patients"
                  className="mt-5 inline-flex text-sm font-semibold text-slate-600 hover:text-[#b85c3d]"
                >
                  상세보기 ›
                </Link>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">오늘 활동</h2>
            <Link
              href="/guardian/messages"
              className="text-sm font-semibold text-slate-500 hover:text-[#b85c3d]"
            >
              문의
            </Link>
          </div>

          <div className="mt-12 rounded-3xl border border-dashed border-[#ead7c8] bg-[#fffaf6] p-8 text-center">
            <p className="text-4xl">▱</p>
            <p className="mt-4 text-sm text-slate-500">
              아직 오늘 활동이 없습니다
            </p>
          </div>

          <div className="mt-6">
            <p className="mb-3 text-sm font-semibold text-slate-500">
              빠른 이동
            </p>

            <div className="flex flex-wrap gap-2">
              {["AI 스케줄", "청구", "메시지함"].map((item) => (
                <button
                  key={item}
                  type="button"
                  className="rounded-xl border border-[#ead7c8] bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:text-[#b85c3d]"
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}