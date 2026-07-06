import { Suspense } from "react";

import TrailMakingTestClient from "./_components/TrailMakingTestClient";

export default function TrailMakingTestPage() {
  return (
    <Suspense fallback={<TrailMakingLoading />}>
      <TrailMakingTestClient />
    </Suspense>
  );
}

function TrailMakingLoading() {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-12 text-center shadow-sm">
      <p className="text-sm text-slate-500">검사 화면을 불러오는 중입니다.</p>
    </section>
  );
}
