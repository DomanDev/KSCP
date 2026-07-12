import { caregiverProfile } from "../_data/caregiverDashboard";

const availableDays = ["월", "화", "수", "목", "금"];
const services = ["복약 확인", "인지 활동", "식사 보조", "산책 동행", "정서 지원"];
const regions = ["서울 마포구", "서울 서대문구", "서울 은평구"];

export default function CaregiverProfilePage() {
  return (
    <>
      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#a67c3d] text-2xl font-bold text-white">
            권
          </div>
          <div>
            <h1 className="text-2xl font-bold text-blue-900">
              {caregiverProfile.name} {caregiverProfile.role}님
            </h1>
            <p className="mt-2 text-sm text-slate-500">비의료 재가 돌봄 담당자 프로필</p>
          </div>
        </div>
      </header>

      <section className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <h2 className="font-bold text-slate-900">기본 정보</h2>
          <div className="mt-5 space-y-3 text-sm text-slate-600">
            <ProfileRow label="이름" value={caregiverProfile.name} />
            <ProfileRow label="역할" value={caregiverProfile.role} />
            <ProfileRow label="기준 시급" value={`${caregiverProfile.baseHourlyRate.toLocaleString("ko-KR")}원`} />
            <ProfileRow label="주간 근무 한도" value={`${caregiverProfile.weeklyHourLimit}시간`} />
          </div>
        </article>

        <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <h2 className="font-bold text-slate-900">근무 가능 정보</h2>
          <div className="mt-5 space-y-5">
            <TagSection title="가능 요일" values={availableDays} />
            <TagSection title="제공 서비스" values={services} />
            <TagSection title="서비스 가능 지역" values={regions} />
          </div>
        </article>
      </section>
    </>
  );
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-3">
      <span className="font-semibold text-slate-500">{label}</span>
      <span className="font-bold text-slate-800">{value}</span>
    </div>
  );
}

function TagSection({ title, values }: { title: string; values: string[] }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-slate-500">{title}</p>
      <div className="flex flex-wrap gap-2">
        {values.map((value) => (
          <span
            key={value}
            className="rounded-md border border-[#ead7c8] bg-[#fffaf6] px-3 py-1.5 text-xs font-semibold text-slate-600"
          >
            {value}
          </span>
        ))}
      </div>
    </div>
  );
}
