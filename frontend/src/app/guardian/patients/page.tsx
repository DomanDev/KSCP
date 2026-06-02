import Link from "next/link";

const patients = [
  {
    name: "전OO",
    age: "69세",
    gender: "여성",
    condition: "중증 치매",
    status: "수락 대기",
    progress: "40%",
    request: "주 3회 방문 돌봄 요청",
  },
  {
    name: "박OO",
    age: "68세",
    gender: "남성",
    condition: "일상생활 지원 필요",
    status: "진행 중",
    progress: "60%",
    request: "복약 확인 및 식사 보조",
  },
  {
    name: "김OO",
    age: "74세",
    gender: "여성",
    condition: "거동 보조 필요",
    status: "수락됨",
    progress: "75%",
    request: "병원 동행 및 산책 보조",
  },
];

export default function GuardianPatientsPage() {
  return (
    <>
      <header className="mb-8 rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#b85c3d]">
              보호자 · 환자 관리
            </p>
            <h1 className="mt-2 text-3xl font-bold">환자 관리</h1>
            <p className="mt-2 text-sm text-slate-500">
              가족 돌봄 대상자의 정보, 요청사항, 케어 진행 상태를 확인합니다.
            </p>
          </div>

          <Link
            href="/guardian/patients/new"
            className="rounded-xl bg-[#b85c3d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
          >
            환자 등록
          </Link>
        </div>
      </header>

      <section className="mb-6 grid gap-5 md:grid-cols-3">
        <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-500">등록 환자</p>
          <h2 className="mt-3 text-3xl font-bold text-[#b85c3d]">3명</h2>
        </div>

        <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-500">진행 중 케어</p>
          <h2 className="mt-3 text-3xl font-bold text-[#b85c3d]">1건</h2>
        </div>

        <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-500">응답 대기</p>
          <h2 className="mt-3 text-3xl font-bold text-[#b85c3d]">1건</h2>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-3">
        {patients.map((patient) => (
          <article
            key={patient.name}
            className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold">{patient.name}</h2>
                <p className="mt-2 text-sm text-slate-500">
                  {patient.age} · {patient.gender} · {patient.condition}
                </p>
              </div>

              <span className="rounded-full bg-[#fff1e8] px-3 py-1 text-xs font-semibold text-[#b85c3d]">
                {patient.status}
              </span>
            </div>

            <div className="mt-5 rounded-2xl bg-[#fffaf6] p-4">
              <p className="text-sm font-semibold text-slate-700">요청사항</p>
              <p className="mt-2 text-sm text-slate-500">{patient.request}</p>
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">케어 진행 상태</span>
                <span className="font-semibold text-blue-600">
                  {patient.progress}
                </span>
              </div>

              <div className="mt-2 h-2 rounded-full bg-slate-100">
                <div
                  className="h-2 rounded-full bg-blue-500"
                  style={{ width: patient.progress }}
                />
              </div>
            </div>

            <div className="mt-6 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-[#faf7f0] hover:text-[#b85c3d]"
              >
                상세 보기
              </button>

              <button
                type="button"
                className="flex-1 rounded-xl bg-[#b85c3d] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
              >
                케어 요청
              </button>
            </div>
          </article>
        ))}
      </section>
    </>
  );
}