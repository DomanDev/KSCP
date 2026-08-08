"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";
import {
  CAREGIVER_PROFILE_UPDATED_EVENT,
  getMyCaregiverProfile,
  updateMyCaregiverProfile,
  type CaregiverProfileResponse,
} from "../_lib/caregiverApi";
import CaregiverReviewPanel from "@/components/caregiver/CaregiverReviewPanel";
import {
  getMyCaregiverReviews,
  type CaregiverReviewListResponse,
} from "@/lib/caregiverReviewApi";

type ProfileTab =
  | "profile"
  | "reviews";

const weekDays = [
  "월",
  "화",
  "수",
  "목",
  "금",
  "토",
  "일",
] as const;

const hours = [
  6, 7, 8, 9, 10, 11,
  12, 13, 14, 15, 16, 17,
  18, 19, 20, 21, 22, 23,
] as const;

type WeekDay = (typeof weekDays)[number];
type AvailabilityGrid = Record<WeekDay, number[]>;

const serviceOptions = [
  "신체 돌봄",
  "이동 지원",
  "식사 · 영양",
  "생활 가사",
  "운동 보조",
  "정서 돌봄",
  "인지 활동",
  "안전 관리",
  "복약 알림",
  "수면 돌봄",
  "병원 동행",
  "산책 동행",
];

const serviceIconMap: Record<string, string> = {
  "신체 돌봄": "🛁",
  "이동 지원": "🚶",
  "식사 · 영양": "🍽️",
  "생활 가사": "🧺",
  "운동 보조": "🏃",
  "정서 돌봄": "💬",
  "인지 활동": "🧠",
  "안전 관리": "🛡️",
  "복약 알림": "⏰",
  "수면 돌봄": "🌙",
  "병원 동행": "🏥",
  "산책 동행": "🌿",
};

type CaregiverProfileForm = {
  name: string;
  introduction: string;
  services: string[];
  serviceAreas: string[];
  languages: string[];
  baseHourlyRate: string;
  certifications: string[];
  availability: AvailabilityGrid;
};

function mapCaregiverProfileToForm(
  profile: CaregiverProfileResponse
): CaregiverProfileForm {
  return {
    name:
      profile.name?.trim() ||
      "간병인",

    introduction:
      profile.introduction?.trim() ||
      "",

    services:
      toStringArray(
        profile.services
      ),

    serviceAreas:
      toStringArray(
        profile.service_regions
      ),

    languages:
      toStringArray(
        profile.languages
      ),

    baseHourlyRate:
      toHourlyRateInput(
        profile.base_hourly_rate
      ),

    certifications:
      toStringArray(
        profile.certifications
      ),

    availability:
      toAvailabilityGrid(
        profile.availability
      ),
  };
}

function toStringArray(
  values: unknown
) {
  if (!Array.isArray(values)) {
    return [];
  }

  return Array.from(
    new Set(
      values
        .filter(
          (
            value
          ): value is string =>
            typeof value ===
              "string" &&
            value.trim().length >
              0
        )
        .map((value) =>
          value.trim()
        )
    )
  );
}

function toHourlyRateInput(
  value: string | number | null
) {
  if (
    value === null ||
    value === ""
  ) {
    return "";
  }

  const parsedValue =
    Number(value);

  if (
    !Number.isFinite(
      parsedValue
    ) ||
    parsedValue < 0
  ) {
    return "";
  }

  return String(
    Math.trunc(parsedValue)
  );
}

function toAvailabilityGrid(
  value: unknown
): AvailabilityGrid {
  const source =
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
      ? (value as Record<
          string,
          unknown
        >)
      : {};

  const normalizedSource =
    Object.entries(source).reduce<
      Record<string, unknown>
    >(
      (result, [key, entryValue]) => {
        result[
          key.trim().toLowerCase()
        ] = entryValue;

        return result;
      },
      {}
    );

  const aliases: Record<
    WeekDay,
    string[]
  > = {
    월: ["월", "월요일", "mon", "monday"],
    화: ["화", "화요일", "tue", "tuesday"],
    수: ["수", "수요일", "wed", "wednesday"],
    목: ["목", "목요일", "thu", "thursday"],
    금: ["금", "금요일", "fri", "friday"],
    토: ["토", "토요일", "sat", "saturday"],
    일: ["일", "일요일", "sun", "sunday"],
  };

  return weekDays.reduce(
    (result, day) => {
      const rawHours = aliases[day]
        .map(
          (alias) =>
            normalizedSource[
              alias.toLowerCase()
            ]
        )
        .find(Array.isArray);

      result[day] =
        Array.isArray(rawHours)
          ? Array.from(
              new Set(
                rawHours
                  .map(Number)
                  .filter(
                    (hour) =>
                      Number.isInteger(
                        hour
                      ) &&
                      hours.includes(
                        hour as (
                          typeof hours
                        )[number]
                      )
                  )
              )
            ).sort(
              (first, second) =>
                first - second
            )
          : [];

      return result;
    },
    {} as AvailabilityGrid
  );
}

export default function CaregiverProfilePage() {
  const [
    profileName,
    setProfileName,
  ] = useState("간병인");

  const [
    introduction,
    setIntroduction,
  ] = useState("");

  const [
    selectedServices,
    setSelectedServices,
  ] = useState<string[]>([]);

  const [
    serviceInput,
    setServiceInput,
  ] = useState("");

  const [
    isServiceOpen,
    setIsServiceOpen,
  ] = useState(false);

  const [
    serviceAreas,
    setServiceAreas,
  ] = useState<string[]>([]);

  const [
    areaInput,
    setAreaInput,
  ] = useState("");

  const [
    languages,
    setLanguages,
  ] = useState<string[]>([]);

  const [
    languageInput,
    setLanguageInput,
  ] = useState("");

  const [
    baseHourlyRate,
    setBaseHourlyRate,
  ] = useState("");

  const [
    certifications,
    setCertifications,
  ] = useState<string[]>([]);

  const [
    certificationInput,
    setCertificationInput,
  ] = useState("");

  const [
    availability,
    setAvailability,
  ] = useState<AvailabilityGrid>(
    emptyAvailability
  );

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    isSaving,
    setIsSaving,
  ] = useState(false);

  const [
    isProfileLoaded,
    setIsProfileLoaded,
  ] = useState(false);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState("");

  const [
    saveMessage,
    setSaveMessage,
  ] = useState("");

  const [
    profileRating,
    setProfileRating,
  ] = useState<
    string | number | null
  >(null);

  const [
    profileReviewCount,
    setProfileReviewCount,
  ] = useState(0);

  const applyProfileResponse =
    useCallback(
      (
        profile:
          CaregiverProfileResponse
      ) => {
        const form =
          mapCaregiverProfileToForm(
            profile
          );

        setProfileName(
          form.name
        );

        setIntroduction(
          form.introduction
        );

        setSelectedServices(
          form.services
        );

        setServiceAreas(
          form.serviceAreas
        );

        setLanguages(
          form.languages
        );

        setBaseHourlyRate(
          form.baseHourlyRate
        );

        setCertifications(
          form.certifications
        );

        setAvailability(
          form.availability
        );
        setProfileRating(
          profile.rating
        );

        setProfileReviewCount(
          profile.review_count
        );
      },
      []
    );

  
  const [
    activeTab,
    setActiveTab,
  ] = useState<ProfileTab>(
    "profile"
  );

  const [
    reviewData,
    setReviewData,
  ] = useState<
    CaregiverReviewListResponse | null
  >(null);

  const [
    isReviewLoading,
    setIsReviewLoading,
  ] = useState(false);

  const [
    reviewErrorMessage,
    setReviewErrorMessage,
  ] = useState("");

  useEffect(() => {
    if (
      activeTab !== "reviews" ||
      reviewData ||
      isReviewLoading
    ) {
      return;
    }

    async function loadReviews() {
      try {
        setIsReviewLoading(true);
        setReviewErrorMessage("");

        const result =
          await getMyCaregiverReviews();

        setReviewData(result);
      } catch (error) {
        console.error(error);

        setReviewErrorMessage(
          "받은 리뷰를 불러오지 못했습니다."
        );
      } finally {
        setIsReviewLoading(false);
      }
    }

    void loadReviews();
  }, [
    activeTab,
    reviewData,
    isReviewLoading,
  ]);

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      try {
        setIsLoading(true);
        setIsProfileLoaded(false);
        setErrorMessage("");
        setSaveMessage("");

        const profile =
          await getMyCaregiverProfile();

        if (isMounted) {
          applyProfileResponse(
            profile
          );
          setIsProfileLoaded(true);
        }
      } catch (error) {
        console.error(error);

        if (isMounted) {
          setIsProfileLoaded(false);
          setErrorMessage(
            "간병인 프로필을 불러오지 못했습니다. 로그인 상태와 백엔드 서버를 확인해 주세요."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      isMounted = false;
    };
  }, [applyProfileResponse]);

  function toggleService(service: string) {
    setSelectedServices((current) =>
      current.includes(service) ? current.filter((item) => item !== service) : [...current, service]
    );
  }

  function addCustomService() {
    const value = serviceInput.trim();
    if (!value) {
      return;
    }

    setSelectedServices((current) => (current.includes(value) ? current : [...current, value]));
    setServiceInput("");
  }

  function removeService(service: string) {
    setSelectedServices((current) => current.filter((item) => item !== service));
  }

  async function saveProfile() {
    if (
      isSaving ||
      !isProfileLoaded
    ) {
      return;
    }

    const rateText =
      baseHourlyRate.trim();

    const normalizedRate =
      rateText
        ? Number(rateText)
        : null;

    if (
      normalizedRate !== null &&
      (
        !Number.isFinite(
          normalizedRate
        ) ||
        normalizedRate < 0
      )
    ) {
      setErrorMessage(
        "기본 시급은 0 이상의 숫자로 입력해 주세요."
      );
      setSaveMessage("");
      return;
    }

    try {
      setIsSaving(true);
      setErrorMessage("");
      setSaveMessage("");

      const updatedProfile =
        await updateMyCaregiverProfile(
          {
            introduction:
              introduction.trim() ||
              null,

            services:
              selectedServices,

            service_regions:
              serviceAreas,

            languages,

            certifications,

            availability,

            base_hourly_rate:
              normalizedRate,
          }
        );

      applyProfileResponse(
        updatedProfile
      );

      setSaveMessage(
        "간병인 프로필이 저장되었습니다."
      );

      window.dispatchEvent(
        new Event(CAREGIVER_PROFILE_UPDATED_EVENT)
      );
    } catch (error) {
      console.error(error);

      setErrorMessage(
        "간병인 프로필을 저장하지 못했습니다. 로그인 상태와 백엔드 서버를 확인해 주세요."
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return (
      <section className="rounded-3xl border border-[#ead7c8] bg-white p-10 text-center shadow-sm">
        <p className="font-semibold text-slate-600">
          간병인 프로필을 불러오는 중입니다.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
      <header className="mb-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#b85c3d]">CareAdvisor</p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">간병인 프로필</h1>
            <p className="mt-2 text-sm text-slate-500">
              비의료 돌봄 서비스 범위 내에서 본인의 경력과 제공 가능한 서비스를 등록하세요.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#a67c3d] text-xl font-bold text-white">
              {profileName.trim()[0] ??
                "간"}
            </div>

            <div>
              <p className="font-bold text-slate-900">
                {profileName} 간병인님
              </p>

              <p className="mt-1 text-xs text-slate-500">
                {profileReviewCount > 0 &&
                profileRating !== null
                  ? `★ ${Number(
                      profileRating
                    ).toFixed(1)} · 리뷰 ${profileReviewCount}개`
                  : "아직 받은 리뷰가 없습니다."}
              </p>
            </div>
          </div>
        </div>
      </header>

      <nav className="mb-6 flex border-b border-[#ead7c8]">
        <button
          type="button"
          onClick={() =>
            setActiveTab(
              "profile"
            )
          }
          className={
            "border-b-2 px-5 py-3 text-sm font-semibold " +
            (
              activeTab === "profile"
                ? "border-[#1f3b2d] text-[#1f3b2d]"
                : "border-transparent text-slate-500"
            )
          }
        >
          프로필 관리
        </button>

        <button
          type="button"
          onClick={() =>
            setActiveTab(
              "reviews"
            )
          }
          className={
            "border-b-2 px-5 py-3 text-sm font-semibold " +
            (
              activeTab === "reviews"
                ? "border-[#1f3b2d] text-[#1f3b2d]"
                : "border-transparent text-slate-500"
            )
          }
        >
          받은 리뷰
        </button>
      </nav>
      {activeTab === "profile" && (
        <div className="space-y-7">
          <label className="block">
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-slate-700">자기소개</span>
              <span className="text-xs text-slate-400">{introduction.length} / 2000</span>
            </div>
            <textarea
              value={introduction}
              onChange={(event) => setIntroduction(event.target.value)}
              maxLength={2000}
              rows={5}
              className="w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm leading-6 outline-none transition focus:border-[#1f3b2d] focus:ring-2 focus:ring-[#1f3b2d]/15"
              placeholder="경력, 제공 가능한 비의료 돌봄 서비스, 선호하는 근무 형태를 입력하세요."
            />
          </label>

          <section>
            <p className="mb-2 text-sm font-semibold text-slate-700">제공 서비스</p>
            <div className="relative">
              <div
                className={`min-h-12 rounded-xl border bg-white px-3 py-2 transition ${
                  isServiceOpen ? "border-[#1f3b2d] ring-2 ring-[#1f3b2d]/15" : "border-[#ddcdbd]"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  {selectedServices.map((service) => (
                    <Tag key={service} value={`${serviceIconMap[service] ?? "＋"} ${service}`} onRemove={() => removeService(service)} />
                  ))}
                  <input
                    value={serviceInput}
                    onFocus={() => setIsServiceOpen(true)}
                    onChange={(event) => setServiceInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addCustomService();
                      }
                    }}
                    className="min-w-44 flex-1 bg-transparent px-2 py-1 text-sm outline-none"
                    placeholder="직접 입력 후 Enter"
                  />
                  <button
                    type="button"
                    aria-label={
                      isServiceOpen
                        ? "서비스 목록 닫기"
                        : "서비스 목록 열기"
                    }
                    aria-expanded={
                      isServiceOpen
                    }
                    aria-controls="caregiver-service-options"
                    onClick={() =>
                      setIsServiceOpen(
                        (current) =>
                          !current
                      )
                    }
                    className="ml-auto rounded-md px-2 py-1 text-sm text-slate-400 hover:text-[#1f3b2d]"
                  >
                    ⌄
                  </button>
                </div>
              </div>

              {isServiceOpen && (
                <div
                  id="caregiver-service-options"
                  className="absolute left-0 right-0 z-20 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-[#ead7c8] bg-white p-2 shadow-xl"
                >
                  {serviceOptions.map((service) => {
                    const isSelected = selectedServices.includes(service);
                    return (
                      <button
                        key={service}
                        type="button"
                        aria-pressed={
                          isSelected
                        }
                        onClick={() =>
                          toggleService(
                            service
                          )
                        }
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                          isSelected ? "bg-slate-700 text-white" : "text-slate-700 hover:bg-[#fffaf6]"
                        }`}
                      >
                        <span>{serviceIconMap[service]} {service}</span>
                        {isSelected && <span>✓</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-400">
              기본 카테고리를 선택하거나 직접 입력할 수 있습니다. 저장 시 배열 형태로 API에 전달하기 쉽게 구성했습니다.
            </p>
          </section>

          <section>
            <div className="mb-2 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-700">가능 요일 · 시간대</p>
                <p className="mt-1 text-xs text-slate-400">
                  각 셀은 1시간 단위입니다. 클릭하면 선택/해제됩니다. 예: 월 09시 셀 = 월요일 09:00-10:00 가능.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <PresetButton label="평일 09-17시" onClick={() => setAvailability(createAvailability([9, 10, 11, 12, 13, 14, 15, 16]))} />
                <PresetButton label="평일 오전 (06-11)" onClick={() => setAvailability(createAvailability([6, 7, 8, 9, 10], ["월", "화", "수", "목", "금"]))} />
                <PresetButton label="평일 야간 (18-23)" onClick={() => setAvailability(createAvailability([18, 19, 20, 21, 22], ["월", "화", "수", "목", "금"]))} />
                <PresetButton label="전 요일 06-24시" onClick={() => setAvailability(createAvailability(hours, weekDays))} />
                <PresetButton label="전체 지우기" onClick={() => setAvailability(emptyAvailability())} />
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#ead7c8]">
              <table className="w-full min-w-[900px] table-fixed border-separate border-spacing-0 text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-500">
                    <th className="w-[84px] min-w-[84px] border-b border-r border-[#ead7c8] px-2 py-2 text-center font-semibold">
                      요일 / 시간
                    </th>

                    {hours.map(
                      (
                        hour,
                        hourIndex
                      ) => (
                        <th
                          key={hour}
                          className={`border-b border-[#ead7c8] px-1 py-2 text-center font-semibold ${
                            hourIndex <
                            hours.length - 1
                              ? "border-r"
                              : ""
                          }`}
                        >
                          {hour}
                        </th>
                      )
                    )}
                  </tr>
                </thead>

                <tbody>
                  {weekDays.map(
                    (day, dayIndex) => {
                      const isLastRow =
                        dayIndex ===
                        weekDays.length - 1;

                      return (
                        <tr key={day}>
                          <th
                            className={`w-[84px] min-w-[84px] border-r border-[#ead7c8] bg-white px-2 py-2 text-center font-bold text-slate-700 ${
                              isLastRow
                                ? ""
                                : "border-b"
                            }`}
                          >
                            {day}요일
                          </th>

                          {hours.map(
                            (
                              hour,
                              hourIndex
                            ) => {
                              const selected =
                                availability[
                                  day
                                ]?.includes(
                                  hour
                                ) ?? false;

                              return (
                                <td
                                  key={`${day}-${hour}`}
                                  className={`border-[#ead7c8] p-0 ${
                                    !isLastRow
                                      ? "border-b"
                                      : ""
                                  } ${
                                    hourIndex <
                                    hours.length -
                                      1
                                      ? "border-r"
                                      : ""
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAvailability(
                                        (current) =>
                                          toggleAvailability(
                                            current,
                                            day,
                                            hour
                                          )
                                      );
                                    }}
                                    className={`h-9 w-full transition ${
                                      selected
                                        ? "bg-blue-500 hover:bg-blue-600"
                                        : "bg-white hover:bg-blue-50"
                                    }`}
                                    aria-label={`${day} ${hour}시 ${
                                      selected
                                        ? "해제"
                                        : "선택"
                                    }`}
                                  />
                                </td>
                              );
                            }
                          )}
                        </tr>
                      );
                    }
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <TagInputSection
            title="서비스 가능 지역"
            values={serviceAreas}
            inputValue={areaInput}
            placeholder="예: 서대문구"
            onInputChange={setAreaInput}
            onAdd={() => {
              const value = areaInput.trim();
              if (!value) return;
              setServiceAreas((current) => (current.includes(value) ? current : [...current, value]));
              setAreaInput("");
            }}
            onRemove={(value) => setServiceAreas((current) => current.filter((item) => item !== value))}
          />

          <TagInputSection
            title="언어"
            values={languages}
            inputValue={languageInput}
            placeholder="예: 중국어"
            onInputChange={setLanguageInput}
            onAdd={() => {
              const value = languageInput.trim();
              if (!value) return;
              setLanguages((current) => (current.includes(value) ? current : [...current, value]));
              setLanguageInput("");
            }}
            onRemove={(value) => setLanguages((current) => current.filter((item) => item !== value))}
          />

          <label className="block max-w-xs">
            <span className="text-sm font-semibold text-slate-700">기본 시급(원)</span>
            <input
              value={baseHourlyRate}
              onChange={(event) => setBaseHourlyRate(event.target.value.replace(/[^0-9]/g, ""))}
              className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#1f3b2d] focus:ring-2 focus:ring-[#1f3b2d]/15"
              placeholder="기본 시급"
            />
          </label>

          <TagInputSection
            title="자격증 (쉼표 구분)"
            values={certifications}
            inputValue={certificationInput}
            placeholder="예: 응급처치교육"
            onInputChange={setCertificationInput}
            onAdd={() => {
              const values = certificationInput
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean);
              if (values.length === 0) return;
              setCertifications((current) => Array.from(new Set([...current, ...values])));
              setCertificationInput("");
            }}
            onRemove={(value) => setCertifications((current) => current.filter((item) => item !== value))}
          />

          {errorMessage && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
              {errorMessage}
            </p>
          )}

          {saveMessage && (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
              {saveMessage}
            </p>
          )}

          <div className="flex flex-col gap-3 border-t border-[#f0e2d6] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-400">
              입력한 전문 프로필은 서버에 저장되며
              간병인 정보와 배정 과정에 활용됩니다.
            </p>
            <button
              type="button"
              onClick={() =>
                void saveProfile()
              }
              disabled={
                isSaving ||
                !isProfileLoaded
              }
              className="rounded-xl bg-[#b85c3d] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving
                ? "저장 중..."
                : "저장"}
            </button>
          </div>
        </div>
      )}
      {activeTab === "reviews" && (
        <CaregiverReviewPanel
          data={reviewData}
          isLoading={
            isReviewLoading
          }
          errorMessage={
            reviewErrorMessage
          }
        />
      )}
    </section>
  );
}

function Tag({ value, onRemove }: { value: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
      {value}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`${value} 삭제`}
        className="text-slate-400 hover:text-red-500"
      >
        ×
      </button>
    </span>
  );
}

function PresetButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-lg border border-[#ead7c8] bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
    >
      {label}
    </button>
  );
}

function TagInputSection({
  title,
  values,
  inputValue,
  placeholder,
  onInputChange,
  onAdd,
  onRemove,
}: {
  title: string;
  values: string[];
  inputValue: string;
  placeholder: string;
  onInputChange: (value: string) => void;
  onAdd: () => void;
  onRemove: (value: string) => void;
}) {
  return (
    <section>
      <p className="mb-2 text-sm font-semibold text-slate-700">{title}</p>
      <div className="rounded-xl border border-[#ddcdbd] bg-white px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          {values.map((value) => (
            <Tag key={value} value={value} onRemove={() => onRemove(value)} />
          ))}
          <input
            value={inputValue}
            onChange={(event) => onInputChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onAdd();
              }
            }}
            className="min-w-44 flex-1 bg-transparent px-2 py-1 text-sm outline-none"
            placeholder={placeholder}
          />
          <button
            type="button"
            onClick={onAdd}
            className="rounded-lg border border-[#ead7c8] px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-[#b85c3d] hover:text-[#b85c3d]"
          >
            추가
          </button>
        </div>
      </div>
    </section>
  );
}

function createAvailability(
  targetHours:
    readonly number[],
  targetDays:
    readonly WeekDay[] = [
      "월",
      "화",
      "수",
      "목",
      "금",
    ]
): AvailabilityGrid {
  return weekDays.reduce(
    (
      result,
      day
    ) => {
      result[day] =
        targetDays.includes(
          day
        )
          ? [...targetHours]
          : [];

      return result;
    },
    {} as AvailabilityGrid
  );
}

function emptyAvailability():
  AvailabilityGrid {
  return weekDays.reduce(
    (
      result,
      day
    ) => {
      result[day] = [];
      return result;
    },
    {} as AvailabilityGrid
  );
}

function toggleAvailability(
  current: AvailabilityGrid,
  day: WeekDay,
  hour: number
): AvailabilityGrid {
  const currentHours =
    current[day];

  const nextHours =
    currentHours.includes(
      hour
    )
      ? currentHours.filter(
          (item) =>
            item !== hour
        )
      : [
          ...currentHours,
          hour,
        ].sort(
          (
            first,
            second
          ) =>
            first - second
        );

  return {
    ...current,
    [day]: nextHours,
  };
}