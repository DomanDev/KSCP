"use client";

import { useEffect, useState } from "react";

import { apiClient } from "@/lib/apiClient";

type AdminPatientSummary = {
  id: string;
  guardian_id: string;
  guardian_name: string | null;
  guardian_phone: string | null;
  name: string;
  birth_date: string | null;
  age: number | null;
  gender: string | null;
  cognitive_status: string | null;
  mobility_status: string | null;
  care_status: string;
  assignment_count: number;
  care_record_count: number;
  schedule_count: number;
  created_at: string;
  updated_at: string;
};

type FilterKey = "gender" | "cognitive_status" | "mobility_status" | "care_status";

const genderLabel: Record<string, string> = {
  FEMALE: "여자",
  MALE: "남자",
  OTHER: "기타",
};

const cognitiveStatusLabel: Record<string, string> = {
  NORMAL: "정상",
  MILD_COGNITIVE_IMPAIRMENT: "경도 인지장애",
  MILD_DEMENTIA: "경도 치매",
  MODERATE_DEMENTIA: "중등도 치매",
  SEVERE_DEMENTIA: "중증 치매",
};

const mobilityStatusLabel: Record<string, string> = {
  INDEPENDENT: "독립보행",
  CANE: "지팡이",
  WALKER: "보행기",
  WHEELCHAIR: "휠체어",
  BEDRIDDEN: "와상",
};

const careStatusLabel: Record<string, string> = {
  REGISTERED: "활성",
  ACTIVE: "활성",
  INACTIVE: "비활성",
  DISCHARGED: "종료",
};

const filterOptions: Record<FilterKey, { label: string; value: string }[]> = {
  gender: [
    { label: "여자", value: "FEMALE" },
    { label: "남자", value: "MALE" },
    { label: "기타", value: "OTHER" },
  ],
  cognitive_status: [
    { label: "정상", value: "NORMAL" },
    { label: "경도 인지장애", value: "MILD_COGNITIVE_IMPAIRMENT" },
    { label: "경도 치매", value: "MILD_DEMENTIA" },
    { label: "중등도 치매", value: "MODERATE_DEMENTIA" },
    { label: "중증 치매", value: "SEVERE_DEMENTIA" },
  ],
  mobility_status: [
    { label: "독립보행", value: "INDEPENDENT" },
    { label: "지팡이", value: "CANE" },
    { label: "보행기", value: "WALKER" },
    { label: "휠체어", value: "WHEELCHAIR" },
    { label: "와상", value: "BEDRIDDEN" },
  ],
  care_status: [
    { label: "활성", value: "REGISTERED" },
    { label: "비활성", value: "INACTIVE" },
    { label: "종료", value: "DISCHARGED" },
  ],
};

function buildQuery(params: Record<string, string>) {
  const query = new URLSearchParams({ limit: "100" });

  Object.entries(params).forEach(([key, value]) => {
    if (value.trim()) {
      query.set(key, value.trim());
    }
  });

  return query.toString();
}

function getLabel(labels: Record<string, string>, value: string | null) {
  if (!value) {
    return "-";
  }

  return labels[value] ?? value;
}

function formatDate(value: string | null) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

async function fetchPatients(params: Record<string, string>) {
  const query = buildQuery(params);
  return apiClient<AdminPatientSummary[]>(`/api/admin/patients?${query}`);
}

export default function AdminPatientsPage() {
  const [patients, setPatients] = useState<AdminPatientSummary[]>([]);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<FilterKey, string>>({
    gender: "",
    cognitive_status: "",
    mobility_status: "",
    care_status: "",
  });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  async function loadPatients(nextSearch = search, nextFilters = filters) {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const result = await fetchPatients({
        search: nextSearch,
        ...nextFilters,
      });
      setPatients(result);
    } catch (error) {
      console.error(error);
      setErrorMessage(
        "환자 목록을 불러오지 못했습니다. 관리자 권한과 백엔드 서버 상태를 확인해 주세요."
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadPatients("", filters);
    // 최초 로딩만 수행하고, 이후 검색/필터는 사용자가 버튼으로 실행합니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateFilter(key: FilterKey, value: string) {
    const nextFilters = { ...filters, [key]: value };
    setFilters(nextFilters);
    void loadPatients(search, nextFilters);
  }

  function resetFilters() {
    const nextFilters = {
      gender: "",
      cognitive_status: "",
      mobility_status: "",
      care_status: "",
    };
    setSearch("");
    setFilters(nextFilters);
    void loadPatients("", nextFilters);
  }

  return (
    <>
      <header className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">환자 관리</h1>
      </header>

      <section className="rounded-lg border border-[#ead7c8] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="relative block min-w-[220px] flex-1 lg:max-w-xs">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">⌕</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  void loadPatients();
                }
              }}
              placeholder="환자명 또는 보호자 검색"
              className="w-full rounded-lg border border-[#ddcdbd] bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            />
          </label>

          <FilterSelect
            label="성별"
            value={filters.gender}
            options={filterOptions.gender}
            onChange={(value) => updateFilter("gender", value)}
          />
          <FilterSelect
            label="인지상태"
            value={filters.cognitive_status}
            options={filterOptions.cognitive_status}
            onChange={(value) => updateFilter("cognitive_status", value)}
          />
          <FilterSelect
            label="거동"
            value={filters.mobility_status}
            options={filterOptions.mobility_status}
            onChange={(value) => updateFilter("mobility_status", value)}
          />
          <FilterSelect
            label="활성여부"
            value={filters.care_status}
            options={filterOptions.care_status}
            onChange={(value) => updateFilter("care_status", value)}
          />

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void loadPatients()}
              disabled={isLoading}
              className="rounded-lg bg-[#b85c3d] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:opacity-50"
            >
              검색
            </button>
            <button
              type="button"
              onClick={resetFilters}
              disabled={isLoading}
              className="rounded-lg border border-[#ddcdbd] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-50"
            >
              초기화
            </button>
          </div>
        </div>
      </section>

      <section className="mt-4 overflow-hidden rounded-lg border border-[#ead7c8] bg-white shadow-sm">
        {errorMessage && (
          <div className="m-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
            {errorMessage}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1280px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#ead7c8] bg-[#fbfaf8] text-slate-700">
                <th className="px-4 py-3 font-bold">이름</th>
                <th className="px-4 py-3 font-bold">성별/나이</th>
                <th className="px-4 py-3 font-bold">인지상태</th>
                <th className="px-4 py-3 font-bold">거동</th>
                <th className="px-4 py-3 font-bold">보호자</th>
                <th className="px-4 py-3 font-bold">보호자 연락처</th>
                <th className="px-4 py-3 text-center font-bold">배정/기록/스케줄</th>
                <th className="px-4 py-3 font-bold">상태</th>
                <th className="px-4 py-3 font-bold">등록일</th>
              </tr>
            </thead>

            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                    환자 목록을 불러오는 중입니다.
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                    표시할 환자가 없습니다.
                  </td>
                </tr>
              ) : (
                patients.map((patient) => (
                  <tr
                    key={patient.id}
                    className="border-b border-[#ead7c8] text-slate-700 last:border-b-0 hover:bg-[#fffaf6]"
                  >
                    <td className="px-4 py-4 font-bold text-slate-900">{patient.name}</td>
                    <td className="px-4 py-4">
                      {getLabel(genderLabel, patient.gender)}
                      {patient.age !== null ? ` / ${patient.age}세` : ""}
                    </td>
                    <td className="px-4 py-4">
                      {getLabel(cognitiveStatusLabel, patient.cognitive_status)}
                    </td>
                    <td className="px-4 py-4">
                      {getLabel(mobilityStatusLabel, patient.mobility_status)}
                    </td>
                    <td className="px-4 py-4">{patient.guardian_name ?? "-"}</td>
                    <td className="px-4 py-4">{patient.guardian_phone ?? "-"}</td>
                    <td className="px-4 py-4 text-center">
                      {patient.assignment_count} / {patient.care_record_count} /{" "}
                      {patient.schedule_count}
                    </td>
                    <td className="px-4 py-4">
                      <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
                        {getLabel(careStatusLabel, patient.care_status)}
                      </span>
                    </td>
                    <td className="px-4 py-4">{formatDate(patient.created_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { label: string; value: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="min-w-[140px] rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-600 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
    >
      <option value="">{label}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
