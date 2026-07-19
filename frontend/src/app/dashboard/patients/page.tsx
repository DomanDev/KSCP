"use client";

import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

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


type FilterKey =
  | "gender"
  | "cognitive_status"
  | "mobility_status"
  | "care_status";


const genderLabel: Record<string, string> = {
  FEMALE: "여자",
  MALE: "남자",
  OTHER: "기타",
};


const cognitiveStatusLabel: Record<
  string,
  string
> = {
  NORMAL: "정상",
  MILD_COGNITIVE_IMPAIRMENT:
    "경도 인지장애",
  MILD_DEMENTIA: "경도 치매",
  MODERATE_DEMENTIA: "중등도 치매",
  SEVERE_DEMENTIA: "중증 치매",
};


const mobilityStatusLabel: Record<
  string,
  string
> = {
  INDEPENDENT: "독립보행",
  CANE: "지팡이",
  WALKER: "보행기",
  WHEELCHAIR: "휠체어",
  BEDRIDDEN: "와상",
};


const careStatusLabel: Record<
  string,
  string
> = {
  REGISTERED: "등록됨",
  ASSIGNED: "배정됨",
  ACTIVE: "돌봄 중",
  INACTIVE: "비활성",
  DISCHARGED: "종료",
};


const filterOptions: Record<
  FilterKey,
  {
    label: string;
    value: string;
  }[]
> = {
  gender: [
    {
      label: "여자",
      value: "FEMALE",
    },
    {
      label: "남자",
      value: "MALE",
    },
    {
      label: "기타",
      value: "OTHER",
    },
  ],

  cognitive_status: [
    {
      label: "정상",
      value: "NORMAL",
    },
    {
      label: "경도 인지장애",
      value:
        "MILD_COGNITIVE_IMPAIRMENT",
    },
    {
      label: "경도 치매",
      value: "MILD_DEMENTIA",
    },
    {
      label: "중등도 치매",
      value: "MODERATE_DEMENTIA",
    },
    {
      label: "중증 치매",
      value: "SEVERE_DEMENTIA",
    },
  ],

  mobility_status: [
    {
      label: "독립보행",
      value: "INDEPENDENT",
    },
    {
      label: "지팡이",
      value: "CANE",
    },
    {
      label: "보행기",
      value: "WALKER",
    },
    {
      label: "휠체어",
      value: "WHEELCHAIR",
    },
    {
      label: "와상",
      value: "BEDRIDDEN",
    },
  ],

  care_status: [
    {
      label: "등록됨",
      value: "REGISTERED",
    },
    {
      label: "배정됨",
      value: "ASSIGNED",
    },
    {
      label: "돌봄 중",
      value: "ACTIVE",
    },
    {
      label: "비활성",
      value: "INACTIVE",
    },
    {
      label: "종료",
      value: "DISCHARGED",
    },
  ],
};


export default function AdminPatientsPage() {
  const [
    patients,
    setPatients,
  ] = useState<
    AdminPatientSummary[]
  >([]);

  const [
    patientSearch,
    setPatientSearch,
  ] = useState("");

  const [
    guardianSearch,
    setGuardianSearch,
  ] = useState("");

  const [
    filters,
    setFilters,
  ] = useState<
    Record<FilterKey, string>
  >({
    gender: "",
    cognitive_status: "",
    mobility_status: "",
    care_status: "",
  });

  const [
    registrationStartFilter,
    setRegistrationStartFilter,
  ] = useState("");

  const [
    registrationEndFilter,
    setRegistrationEndFilter,
  ] = useState("");

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState("");


  const registrationPeriodError =
    registrationStartFilter &&
    registrationEndFilter &&
    registrationEndFilter <
      registrationStartFilter
      ? "등록일 검색 종료일은 시작일과 같거나 이후여야 합니다."
      : "";


  const filteredPatients =
    useMemo(() => {
      if (registrationPeriodError) {
        return [];
      }

      const normalizedPatientSearch =
        normalizeSearchText(
          patientSearch
        );

      const normalizedGuardianSearch =
        normalizeSearchText(
          guardianSearch
        );

      return [...patients]
        .filter((patient) => {
          if (
            normalizedPatientSearch &&
            !normalizeSearchText(
              patient.name
            ).includes(
              normalizedPatientSearch
            )
          ) {
            return false;
          }

          if (
            normalizedGuardianSearch &&
            !normalizeSearchText(
              patient.guardian_name
            ).includes(
              normalizedGuardianSearch
            )
          ) {
            return false;
          }

          if (
            filters.gender &&
            patient.gender !==
              filters.gender
          ) {
            return false;
          }

          if (
            filters.cognitive_status &&
            patient.cognitive_status !==
              filters.cognitive_status
          ) {
            return false;
          }

          if (
            filters.mobility_status &&
            patient.mobility_status !==
              filters.mobility_status
          ) {
            return false;
          }

          if (
            filters.care_status &&
            patient.care_status !==
              filters.care_status
          ) {
            return false;
          }

          return patientMatchesRegistrationPeriod(
            patient.created_at,
            registrationStartFilter,
            registrationEndFilter
          );
        })
        .sort((first, second) =>
          second.created_at.localeCompare(
            first.created_at
          )
        );
    }, [
      patients,
      patientSearch,
      guardianSearch,
      filters,
      registrationStartFilter,
      registrationEndFilter,
      registrationPeriodError,
    ]);


  async function loadPatients() {
    try {
      setIsLoading(true);
      setErrorMessage("");

      const result =
        await apiClient<
          AdminPatientSummary[]
        >(
          "/api/admin/patients?limit=100"
        );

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
    void loadPatients();

    // 최초 한 번 전체 목록을 불러오고
    // 이후 필터는 프론트에서 즉시 적용합니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  function updateFilter(
    key: FilterKey,
    value: string
  ) {
    setFilters(
      (current) => ({
        ...current,
        [key]: value,
      })
    );
  }


  function resetFilters() {
    setPatientSearch("");
    setGuardianSearch("");

    setFilters({
      gender: "",
      cognitive_status: "",
      mobility_status: "",
      care_status: "",
    });

    setRegistrationStartFilter("");
    setRegistrationEndFilter("");
  }


  return (
    <>
      <header className="mb-4">
        <h1 className="text-2xl font-bold text-slate-900">
          환자 관리
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          환자와 보호자 정보 및
          현재 돌봄 상태를 조회할 수
          있습니다.
        </p>
      </header>

      <section className="rounded-lg border border-[#ead7c8] bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-9">
          <FilterField label="&nbsp;&nbsp;환자명">
            <input
              type="search"
              value={patientSearch}
              onChange={(event) =>
                setPatientSearch(
                  event.target.value
                )
              }
              placeholder="환자 이름 검색"
              className="w-full min-w-0 rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            />
          </FilterField>

          <FilterField label="&nbsp;&nbsp;환자 성별">
            <FilterSelect
              value={filters.gender}
              options={
                filterOptions.gender
              }
              onChange={(value) =>
                updateFilter(
                  "gender",
                  value
                )
              }
            />
          </FilterField>

          <FilterField label="&nbsp;&nbsp;인지상태">
            <FilterSelect
              value={
                filters.cognitive_status
              }
              options={
                filterOptions
                  .cognitive_status
              }
              onChange={(value) =>
                updateFilter(
                  "cognitive_status",
                  value
                )
              }
            />
          </FilterField>

          <FilterField label="&nbsp;&nbsp;거동">
            <FilterSelect
              value={
                filters.mobility_status
              }
              options={
                filterOptions
                  .mobility_status
              }
              onChange={(value) =>
                updateFilter(
                  "mobility_status",
                  value
                )
              }
            />
          </FilterField>

          <FilterField label="&nbsp;&nbsp;보호자명">
            <input
              type="search"
              value={guardianSearch}
              onChange={(event) =>
                setGuardianSearch(
                  event.target.value
                )
              }
              placeholder="보호자 이름 검색"
              className="w-full min-w-0 rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
            />
          </FilterField>

          <FilterField label="&nbsp;&nbsp;상태">
            <FilterSelect
              value={
                filters.care_status
              }
              options={
                filterOptions.care_status
              }
              onChange={(value) =>
                updateFilter(
                  "care_status",
                  value
                )
              }
            />
          </FilterField>

          <div className="min-w-0 sm:col-span-2 2xl:col-span-2">
            <FilterField label="&nbsp;&nbsp;등록일">
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                <input
                  type="date"
                  aria-label="등록일 검색 시작일"
                  value={
                    registrationStartFilter
                  }
                  max={
                    registrationEndFilter ||
                    undefined
                  }
                  onChange={(event) =>
                    setRegistrationStartFilter(
                      event.target.value
                    )
                  }
                  className="w-full min-w-0 rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
                />

                <span className="text-sm font-semibold text-slate-400">
                  ~
                </span>

                <input
                  type="date"
                  aria-label="등록일 검색 종료일"
                  value={
                    registrationEndFilter
                  }
                  min={
                    registrationStartFilter ||
                    undefined
                  }
                  onChange={(event) =>
                    setRegistrationEndFilter(
                      event.target.value
                    )
                  }
                  className="w-full min-w-0 rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
                />
              </div>
            </FilterField>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[42px] w-full rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
          >
            초기화
          </button>
        </div>

        {registrationPeriodError && (
          <p className="mt-3 text-sm font-semibold text-red-600">
            {registrationPeriodError}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#f0e2d6] pt-4">
          <p className="text-sm text-slate-500">
            검색 결과{" "}
            <strong className="text-slate-800">
              {
                filteredPatients.length
              }
            </strong>
            건
          </p>

          {(registrationStartFilter ||
            registrationEndFilter) && (
            <p className="text-xs text-slate-400">
              {getRegistrationPeriodDescription(
                registrationStartFilter,
                registrationEndFilter
              )}
            </p>
          )}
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
                <th className="px-4 py-3 font-bold">
                  이름
                </th>

                <th className="px-4 py-3 font-bold">
                  성별/나이
                </th>

                <th className="px-4 py-3 font-bold">
                  인지상태
                </th>

                <th className="px-4 py-3 font-bold">
                  거동
                </th>

                <th className="px-4 py-3 font-bold">
                  보호자
                </th>

                <th className="px-4 py-3 font-bold">
                  보호자 연락처
                </th>

                <th className="px-4 py-3 text-center font-bold">
                  배정/기록/스케줄
                </th>

                <th className="px-4 py-3 font-bold">
                  상태
                </th>

                <th className="px-4 py-3 font-bold">
                  등록일
                </th>
              </tr>
            </thead>

            <tbody>
              {isLoading ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    환자 목록을
                    불러오는 중입니다.
                  </td>
                </tr>
              ) : filteredPatients
                  .length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    검색 조건에 맞는
                    환자가 없습니다.
                  </td>
                </tr>
              ) : (
                filteredPatients.map(
                  (patient) => (
                    <tr
                      key={patient.id}
                      className="border-b border-[#ead7c8] text-slate-700 last:border-b-0 hover:bg-[#fffaf6]"
                    >
                      <td className="px-4 py-4 font-bold text-slate-900">
                        {patient.name}
                      </td>

                      <td className="px-4 py-4">
                        {getLabel(
                          genderLabel,
                          patient.gender
                        )}

                        {patient.age !==
                        null
                          ? ` / ${patient.age}세`
                          : ""}
                      </td>

                      <td className="px-4 py-4">
                        {getLabel(
                          cognitiveStatusLabel,
                          patient.cognitive_status
                        )}
                      </td>

                      <td className="px-4 py-4">
                        {getLabel(
                          mobilityStatusLabel,
                          patient.mobility_status
                        )}
                      </td>

                      <td className="px-4 py-4">
                        {patient.guardian_name ??
                          "-"}
                      </td>

                      <td className="px-4 py-4">
                        {patient.guardian_phone ??
                          "-"}
                      </td>

                      <td className="px-4 py-4 text-center">
                        {
                          patient.assignment_count
                        }{" "}
                        /{" "}
                        {
                          patient.care_record_count
                        }{" "}
                        /{" "}
                        {
                          patient.schedule_count
                        }
                      </td>

                      <td className="px-4 py-4">
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
                          {getLabel(
                            careStatusLabel,
                            patient.care_status
                          )}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        {formatDate(
                          patient.created_at
                        )}
                      </td>
                    </tr>
                  )
                )
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}


function FilterField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="block min-w-0">
      <span className="mb-2 block text-xs font-semibold text-slate-600">
        {label}
      </span>

      {children}
    </div>
  );
}


function FilterSelect({
  value,
  options,
  onChange,
}: {
  value: string;

  options: {
    label: string;
    value: string;
  }[];

  onChange: (
    value: string
  ) => void;
}) {
  return (
    <select
      value={value}
      onChange={(event) =>
        onChange(
          event.target.value
        )
      }
      className="w-full min-w-0 rounded-lg border border-[#ddcdbd] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/15"
    >
      <option value="">
        전체
      </option>

      {options.map((option) => (
        <option
          key={option.value}
          value={option.value}
        >
          {option.label}
        </option>
      ))}
    </select>
  );
}


function normalizeSearchText(
  value: string | null | undefined
) {
  return (
    value
      ?.trim()
      .toLocaleLowerCase("ko-KR") ??
    ""
  );
}


function patientMatchesRegistrationPeriod(
  createdAt: string,
  filterStart: string,
  filterEnd: string
) {
  if (!filterStart && !filterEnd) {
    return true;
  }

  const registrationDate =
    toLocalDateKey(createdAt);

  if (!registrationDate) {
    return false;
  }

  const registeredOnOrAfter =
    !filterStart ||
    registrationDate >=
      filterStart;

  const registeredOnOrBefore =
    !filterEnd ||
    registrationDate <=
      filterEnd;

  return (
    registeredOnOrAfter &&
    registeredOnOrBefore
  );
}


function toLocalDateKey(
  value: string
) {
  const date = new Date(value);

  if (
    Number.isNaN(date.getTime())
  ) {
    return "";
  }

  const year = String(
    date.getFullYear()
  );

  const month = String(
    date.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    date.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}


function getRegistrationPeriodDescription(
  filterStart: string,
  filterEnd: string
) {
  if (filterStart && filterEnd) {
    return `${formatDateOnly(
      filterStart
    )}부터 ${formatDateOnly(
      filterEnd
    )}까지 등록된 환자를 검색합니다.`;
  }

  if (filterStart) {
    return `${formatDateOnly(
      filterStart
    )} 이후 등록된 환자를 검색합니다.`;
  }

  if (filterEnd) {
    return `${formatDateOnly(
      filterEnd
    )} 이전 등록된 환자를 검색합니다.`;
  }

  return "";
}


function getLabel(
  labels: Record<string, string>,
  value: string | null
) {
  if (!value) {
    return "-";
  }

  return labels[value] ?? value;
}


function formatDate(
  value: string | null
) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  if (
    Number.isNaN(date.getTime())
  ) {
    return value;
  }

  return new Intl.DateTimeFormat(
    "ko-KR",
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).format(date);
}


function formatDateOnly(
  value: string
) {
  const [
    year,
    month,
    day,
  ] = value.split("-");

  if (!year || !month || !day) {
    return value;
  }

  return `${year}.${month}.${day}`;
}