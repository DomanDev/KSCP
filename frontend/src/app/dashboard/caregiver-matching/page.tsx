import {
  Suspense,
} from "react";

import CaregiverMatchingPage
  from "@/components/caregiver/CaregiverMatchingPage";


export default function AdminCaregiverMatchingPage() {
  return (
    <Suspense
      fallback={
        <CaregiverMatchingPageFallback />
      }
    >
      <CaregiverMatchingPage
        mode="admin"
      />
    </Suspense>
  );
}


function CaregiverMatchingPageFallback() {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-10 text-center shadow-sm">
      <p className="text-sm font-semibold text-slate-500">
        간병인 배정 정보를 불러오는 중입니다.
      </p>
    </section>
  );
}