import { Suspense } from "react";

import CorsiTestClient from "./_components/CorsiTestClient";

export default function CorsiBlockTestPage() {
  return (
    <Suspense fallback={<CorsiLoading />}>
      <CorsiTestClient />
    </Suspense>
  );
}

function CorsiLoading() {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-12 text-center shadow-sm">
      <p className="text-sm text-slate-500">검사 화면을 불러오는 중입니다.</p>
    </section>
  );
}
