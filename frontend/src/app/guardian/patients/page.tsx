"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ApiError, apiClient } from "@/lib/apiClient";

type ViewMode = "card" | "list";

type PatientApiResponse = {
  id: string;
  guardian_id: string;
  name: string;
  birth_date: string | null;
  gender: string | null;
  relation: string | null;
  phone: string | null;
  diagnosis: string | null;
  address: string | null;
  memo: string | null;
  care_status: string;
  profile: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

type PatientListItem = {
  id: string;
  name: string;
  age: string;
  gender: string;
  condition: string;
  address: string;
  careStatus: string;
  status: string;
  progress: string;
  relation: string;
  caregiver: {
    name: string;
    phone: string;
    wage: string;
  } | null;
  lastRecord: string | null;
};

const patientActions = [
  {
    label: "AI 케어 스케줄",
    icon: "▣",
    getHref: (patientId: string) =>
      `/guardian/ai-schedule?patientId=${patientId}`,
    color: "text-violet-500",
  },
  {
    label: "메모",
    icon: "▤",
    getHref: (patientId: string) => `/guardian/patients/${patientId}?tab=memo`,
    color: "text-blue-500",
  },
  {
    label: "청구",
    icon: "☵",
    getHref: (patientId: string) => `/guardian/billing?patientId=${patientId}`,
    color: "text-emerald-500",
  },
  {
    label: "케어 기록",
    icon: "✎",
    getHref: (patientId: string) =>
      `/guardian/patients/${patientId}?tab=care-records`,
    color: "text-slate-600",
  },
];

function mapPatientToListItem(patient: PatientApiResponse): PatientListItem {
  return {
    id: patient.id,
    name: patient.name,
    age: getAgeText(patient.birth_date),
    gender: patient.gender ?? "-",
    condition: patient.diagnosis || "진단 정보 없음",
    address: patient.address || "주소 정보 없음",
    careStatus: patient.care_status,
    status: getCareStatusText(patient.care_status),
    progress: "25%",
    relation: patient.relation || "-",
    caregiver: null,
    lastRecord: null,
  };
}

function getAgeText(birthDate: string | null) {
  if (!birthDate) {
    return "-";
  }

  const birthYear = Number(birthDate.slice(0, 4));

  if (Number.isNaN(birthYear)) {
    return "-";
  }

  const currentYear = new Date().getFullYear();
  return `${currentYear - birthYear}세`;
}

function getCareStatusText(status: string) {
  if (status === "REGISTERED") {
    return "간병인 미배정";
  }

  return status;
}

export default function GuardianPatientsPage() {
  const [viewMode, setViewMode] = useState<ViewMode>("card");
  const [searchTerm, setSearchTerm] = useState("");
  const [patients, setPatients] = useState<PatientListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [deletingPatientId,setDeletingPatientId,] = useState<string | null>(null);
  const [actionMessage,setActionMessage,] = useState("");

  useEffect(() => {
    async function fetchPatients() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const result = await apiClient<PatientApiResponse[]>("/api/patients/");
        setPatients(result.map(mapPatientToListItem));
      } catch (error) {
        console.error(error);
        setErrorMessage("환자 목록을 불러오지 못했습니다. 로그인 상태와 백엔드 서버를 확인해 주세요.");
      } finally {
        setIsLoading(false);
      }
    }

    void fetchPatients();
    }, []);
      const handleDeletePatient =
      async (
        patient: PatientListItem
      ) => {
        if (
          deletingPatientId !== null
        ) {
          return;
        }

        const confirmed =
          window.confirm(
            [
              `${patient.name} 환자를 삭제하시겠습니까?`,
              "",
              "환자 정보와 연결된 설문 정보가 함께 삭제될 수 있습니다.",
              "삭제 후에는 복구할 수 없습니다.",
            ].join("\n")
          );

        if (!confirmed) {
          return;
        }

        try {
          setDeletingPatientId(
            patient.id
          );

          setActionMessage("");
          setErrorMessage("");

          await apiClient<void>(
            `/api/patients/${patient.id}`,
            {
              method: "DELETE",
            }
          );

          setPatients(
            (current) =>
              current.filter(
                (item) =>
                  item.id !==
                  patient.id
              )
          );

          setActionMessage(
            `${patient.name} 환자 정보를 삭제했습니다.`
          );
        } catch (error) {
          console.error(
            "[GUARDIAN_PATIENT_DELETE_FAILED]",
            {
              status:
                error instanceof
                  ApiError
                  ? error.status
                  : "UNKNOWN",
            }
          );

          if (
            error instanceof ApiError &&
            error.status === 409
          ) {
            window.alert(
              error.message ||
                (
                  "간병인 매칭 또는 " +
                  "돌봄 기록이 있는 환자는 " +
                  "삭제할 수 없습니다."
                )
            );

            return;
          }

          if (
            error instanceof ApiError &&
            error.status === 404
          ) {
            setPatients(
              (current) =>
                current.filter(
                  (item) =>
                    item.id !==
                    patient.id
                )
            );

            window.alert(
              "이미 삭제되었거나 조회할 수 없는 환자입니다."
            );

            return;
          }

          window.alert(
            "환자 정보를 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요."
          );
        } finally {
          setDeletingPatientId(
            null
          );
        }
      };

  const filteredPatients = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();

    if (!keyword) {
      return patients;
    }

    return patients.filter((patient) =>
      patient.name.toLowerCase().includes(keyword)
    );
  }, [patients, searchTerm]);

  const waitingCount = patients.filter((patient) => !patient.caregiver).length;
  const activeCount = patients.filter((patient) => patient.caregiver).length;

  return (
    <>
      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl text-blue-600">♙</span>
              <h1 className="text-2xl font-bold text-blue-900">환자 관리</h1>
            </div>

            <p className="mt-2 text-sm text-slate-500">
              등록 {patients.length}명 · 진행 중 {activeCount} · 수락 대기 0 ·
              미배정 {waitingCount}
            </p>
          </div>

          <Link
            href="/guardian/patients/new"
            className="inline-flex w-full justify-center rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] sm:w-auto"
          >
            + 환자 등록
          </Link>
        </div>
      </header>

      {isLoading && (
        <section className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
          환자 목록을 불러오는 중입니다.
        </section>
      )}

      {errorMessage && (
        <section className="mb-5 rounded-3xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-600">
          {errorMessage}
        </section>
      )}

      {actionMessage && (
        <section className="mb-5 rounded-3xl border border-emerald-200 bg-emerald-50 p-5 text-sm font-semibold text-emerald-700">
          {actionMessage}
        </section>
      )}

      <section className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-3xl">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
            ⌕
          </span>

          <input
            type="text"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="이름으로 검색"
            className="w-full rounded-xl border border-[#ddcdbd] bg-white py-3 pl-11 pr-4 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
          />
        </div>

        <div className="flex w-full justify-end gap-2 lg:w-auto">
          <button
            type="button"
            onClick={() => setViewMode("card")}
            className={`flex-1 rounded-xl px-4 py-3 text-sm font-semibold transition sm:flex-none ${
              viewMode === "card"
                ? "border border-[#ead7c8] bg-white text-slate-800 shadow-sm"
                : "text-slate-500 hover:bg-white"
            }`}
          >
            ▦ 카드
          </button>

          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`flex-1 rounded-xl px-4 py-3 text-sm font-semibold transition sm:flex-none ${
              viewMode === "list"
                ? "border border-[#ead7c8] bg-white text-slate-800 shadow-sm"
                : "text-slate-500 hover:bg-white"
            }`}
          >
            ☰ 목록
          </button>
        </div>
      </section>

      {filteredPatients.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-10 text-center shadow-sm sm:p-12">
          <p className="text-lg font-bold text-slate-700">
            {patients.length === 0 ? "등록된 환자가 없습니다." : "검색 결과가 없습니다."}
          </p>
          <p className="mt-2 text-sm text-slate-500">
            {patients.length === 0
              ? "환자 등록 버튼을 눌러 환자를 등록해 주세요."
              : "환자 이름을 다시 확인해 주세요."}
          </p>
        </section>
      ) : viewMode === "card" ? (
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {filteredPatients.map((patient) => (
            <article
              key={patient.id}
              className={`min-w-0 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm ${
                patient.progress === "100%"
                  ? "border-t-4 border-t-emerald-500"
                  : "border-t-4 border-t-slate-300"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xl font-bold text-blue-500">
                    {patient.name[0]}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold">{patient.name}</h2>

                      <span
                        className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                          patient.caregiver
                            ? "border-blue-200 bg-blue-50 text-blue-600"
                            : "border-slate-200 bg-slate-50 text-slate-500"
                        }`}
                      >
                        {patient.status}
                      </span>
                    </div>

                    <p className="mt-2 truncate text-sm text-slate-500">
                      {patient.age} · {patient.gender} · {patient.condition}
                    </p>
                  </div>
                </div>

                <PatientOptionMenu
                  patient={patient}
                  isDeleting={
                    deletingPatientId ===
                    patient.id
                  }
                  onDelete={
                    handleDeletePatient
                  }
                />
              </div>

              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="text-slate-500">케어 진행도</span>
                  <span className="font-semibold text-blue-600">
                    {patient.progress}
                  </span>
                </div>

                <div className="h-2 rounded-full bg-slate-100">
                  <div
                    className="h-2 rounded-full bg-gradient-to-r from-blue-500 to-emerald-500"
                    style={{ width: patient.progress }}
                  />
                </div>
              </div>

              <div className="mt-5">
                {!patient.caregiver ? (
                  <div className="rounded-xl border border-[#ead7c8] bg-slate-50 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-2 text-sm text-slate-500">
                        <span>♡</span>
                        <span>간병인 미배정</span>
                      </div>

                      <Link
                        href={`/guardian/caregivers?patientId=${patient.id}`}
                        className="inline-flex justify-center rounded-lg bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
                      >
                        찾기
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="group relative rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="text-emerald-600">♥</span>
                        <p className="truncate font-bold text-slate-800">
                          {patient.caregiver.name}
                          <span className="ml-2 text-sm font-normal text-slate-500">
                            {patient.caregiver.wage}
                          </span>
                        </p>
                      </div>

                      <span className="text-emerald-600">⌕</span>
                    </div>

                    <div className="pointer-events-none absolute left-4 top-full z-20 mt-2 hidden max-w-[220px] rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-lg group-hover:block">
                      전화번호: {patient.caregiver.phone}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-5 space-y-2 text-sm text-slate-500">
                <p className="break-words">⌖ {patient.address}</p>

                {patient.lastRecord && (
                  <p className="text-emerald-600">
                    ▤ 최근 기록 {patient.lastRecord}
                  </p>
                )}
              </div>

              <div className="mt-5 flex flex-col gap-3 border-t border-[#f0e2d6] pt-4 sm:flex-row sm:items-center sm:justify-between">
                <Link
                  href={`/guardian/patients/${patient.id}`}
                  className="text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
                >
                  상세 보기 →
                </Link>

                <PatientActionIcons patientId={patient.id} />
              </div>
            </article>
          ))}
        </section>
      ) : (
        <section className="overflow-x-auto rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-5 py-4 font-semibold">이름</th>
                <th className="px-5 py-4 font-semibold">나이 · 성별</th>
                <th className="px-5 py-4 font-semibold">인지 상태</th>
                <th className="px-5 py-4 font-semibold">케어 상태</th>
                <th className="px-5 py-4 font-semibold">담당 간병인</th>
                <th className="px-5 py-4 font-semibold">관계</th>
                <th className="px-5 py-4 font-semibold">관리</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#f0e2d6]">
              {filteredPatients.map((patient) => (
                <tr key={patient.id} className="bg-white hover:bg-[#fffaf6]">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 font-bold text-blue-500">
                        {patient.name[0]}
                      </div>

                      <span className="font-bold text-slate-800">
                        {patient.name}
                      </span>
                    </div>
                  </td>

                  <td className="px-5 py-4 text-slate-700">
                    {patient.age} · {patient.gender}
                  </td>

                  <td className="px-5 py-4 text-slate-700">
                    {patient.condition}
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                        patient.caregiver
                          ? patient.progress === "100%"
                            ? "border-green-200 bg-green-50 text-green-600"
                            : "border-blue-200 bg-blue-50 text-blue-600"
                          : "border-yellow-200 bg-yellow-50 text-yellow-700"
                      }`}
                    >
                      {patient.status}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    {patient.caregiver ? (
                      <div className="group relative inline-flex items-center gap-1 font-semibold text-slate-800">
                        <span className="text-emerald-500">♙</span>
                        <span>{patient.caregiver.name}</span>

                        <div className="pointer-events-none absolute left-0 top-7 z-20 hidden rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-lg group-hover:block">
                          전화번호: {patient.caregiver.phone}
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-400">미배정</span>
                    )}
                  </td>

                  <td className="px-5 py-4 text-slate-700">
                    {patient.relation}
                  </td>

                  <td className="px-5 py-4">
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/guardian/patients/${patient.id}`}
                        className="rounded-lg border border-[#ead7c8] bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-[#fff8f3] hover:text-[#b85c3d]"
                      >
                        ◉ 상세
                      </Link>

                      <Link
                        href={`/guardian/patients/${patient.id}/edit`}
                        className="rounded-lg border border-[#ead7c8] bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-[#fff8f3] hover:text-[#b85c3d]"
                      >
                        ✎ 수정
                      </Link>

                      <button
                        type="button"
                        onClick={() =>
                          void handleDeletePatient(
                            patient
                          )
                        }
                        disabled={
                          deletingPatientId !== null
                        }
                        className="rounded-lg border border-[#ead7c8] bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-red-50 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {deletingPatientId ===
                        patient.id
                          ? "삭제 중..."
                          : "▢ 삭제"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <footer className="mt-20 border-t border-[#ead7c8] py-8 text-center text-sm text-slate-500">
        CareAdvisor © 2026 — 비의료 재가 돌봄 플랫폼
      </footer>
    </>
  );
}

function PatientOptionMenu({
  patient,
  isDeleting,
  onDelete,
}: {
  patient: PatientListItem;
  isDeleting: boolean;
  onDelete: (
    patient: PatientListItem
  ) => Promise<void>;
}) {
  return (
    <div className="group relative shrink-0">
      <button
        type="button"
        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-[#f3eee7] hover:text-slate-700"
        aria-label="환자 관리 옵션"
      >
        ⋮
      </button>

      <div className="absolute right-0 top-9 z-30 hidden w-36 overflow-hidden rounded-2xl border border-[#ead7c8] bg-white shadow-lg group-hover:block">
        <Link
          href={
            `/guardian/patients/` +
            patient.id
          }
          className="block px-4 py-3 text-sm font-medium text-slate-700 hover:bg-[#fff8f3] hover:text-[#b85c3d]"
        >
          상세보기
        </Link>

        <Link
          href={
            `/guardian/patients/` +
            `${patient.id}/edit`
          }
          className="block px-4 py-3 text-sm font-medium text-slate-700 hover:bg-[#fff8f3] hover:text-[#b85c3d]"
        >
          정보 수정
        </Link>

        <button
          type="button"
          onClick={() =>
            void onDelete(patient)
          }
          disabled={isDeleting}
          className="block w-full px-4 py-3 text-left text-sm font-medium text-red-500 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isDeleting
            ? "삭제 중..."
            : "삭제"}
        </button>
      </div>
    </div>
  );
}

function PatientActionIcons({ patientId }: { patientId: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {patientActions.map((action) => (
        <Link
          key={action.label}
          href={action.getHref(patientId)}
          className={`group relative inline-flex h-8 w-8 items-center justify-center rounded-lg transition hover:bg-[#fff1e8] ${action.color}`}
          aria-label={action.label}
        >
          <span>{action.icon}</span>

          <span className="pointer-events-none absolute bottom-10 left-1/2 z-20 hidden -translate-x-1/2 whitespace-nowrap rounded-xl border border-[#ead7c8] bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-lg group-hover:block">
            {action.label}
          </span>
        </Link>
      ))}
    </div>
  );
}