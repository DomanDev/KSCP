"use client";

import Link from "next/link";
import {
  useParams,
} from "next/navigation";
import {
  useEffect,
  useState,
} from "react";

import {
  ApiError,
} from "@/lib/apiClient";

import {
  getPatientSurvey,
  type PatientSurveyDetailResponse,
} from "../../../_lib/patientSurveyApi";

type SurveyFieldKind =
  | "text"
  | "list"
  | "record";

type SurveyField = {
  key: string;
  label: string;
  kind?: SurveyFieldKind;
};

type SurveySection = {
  title: string;
  fields: SurveyField[];
};

const sections: SurveySection[] = [
  {
    title: "1. 기본 정보",
    fields: [
      {
        key: "name",
        label: "성함",
      },
      {
        key: "birthDate",
        label: "생년월일",
      },
      {
        key: "gender",
        label: "성별",
      },
      {
        key: "bloodType",
        label: "혈액형",
      },
      {
        key: "height",
        label: "키 (cm)",
      },
      {
        key: "weight",
        label: "몸무게 (kg)",
      },
      {
        key: "relation",
        label: "환자와 보호자의 관계",
      },
      {
        key: "diagnosis",
        label: "주 진단명 및 기타 병력",
      },
      {
        key: "diseasePrecaution",
        label: "질환별 주의사항",
      },
      {
        key: "allergy",
        label: "알레르기",
      },
      {
        key: "insuranceType",
        label: "의료보장 종류",
      },
      {
        key: "longTermCareGrade",
        label: "장기요양 등급",
      },
    ],
  },
  {
    title: "2. 보호자·연락처",
    fields: [
      {
        key: "primaryGuardianName",
        label: "주 보호자 성함",
      },
      {
        key: "primaryGuardianPhone",
        label: "주 보호자 연락처",
      },
      {
        key: "subGuardianName",
        label: "부 보호자 성함",
      },
      {
        key: "subGuardianPhone",
        label: "부 보호자 연락처",
      },
      {
        key: "emergencyName",
        label: "비상 연락처 성함",
      },
      {
        key: "emergencyPhone",
        label: "비상 연락처",
      },
      {
        key: "doctorName",
        label: "주치의 성함",
      },
      {
        key: "hospitalName",
        label: "병원명",
      },
      {
        key: "hospitalPhone",
        label: "병원 연락처",
      },
      {
        key: "pharmacyName",
        label: "단골 약국",
      },
    ],
  },
  {
    title: "3. 주거 환경",
    fields: [
      {
        key: "address",
        label: "주소",
      },
      {
        key: "elevator",
        label: "엘리베이터",
      },
      {
        key: "floor",
        label: "거주 층수",
      },
      {
        key: "stairs",
        label: "계단",
      },
      {
        key: "doorThreshold",
        label: "문턱",
      },
      {
        key: "safetyDevices",
        label: "안전장치",
        kind: "list",
      },
      {
        key: "bedType",
        label: "침대 형태",
      },
      {
        key: "heatingCooling",
        label: "냉·난방 설비",
        kind: "list",
      },
      {
        key: "pets",
        label: "반려동물",
      },
      {
        key: "nearbyFacilities",
        label: "주변 편의시설",
      },
    ],
  },
  {
    title: "4. 건강 상태·ADL",
    fields: [
      {
        key: "cognitiveStatus",
        label: "인지 상태",
      },
      {
        key: "consciousness",
        label: "의식 수준",
      },
      {
        key: "mobilityType",
        label: "이동 유형",
      },
      {
        key: "mealType",
        label: "식이 유형",
      },
      {
        key: "foodPreference",
        label: "선호·비선호 음식 및 식사 형태",
      },
      {
        key: "adl",
        label: "ADL 평가",
        kind: "record",
      },
      {
        key: "iadl",
        label: "IADL 평가",
        kind: "record",
      },
    ],
  },
  {
    title: "5. 복약·의료 이력",
    fields: [
      {
        key: "medicationName",
        label: "복용 약물명",
      },
      {
        key: "medicationDose",
        label: "복용량",
      },
      {
        key: "medicationTime",
        label: "복용 시간",
        kind: "list",
      },
      {
        key: "medicationAfterMeal",
        label: "식전·식후",
      },
      {
        key: "medicationNote",
        label: "약 용도 및 주의사항",
      },
      {
        key: "specialTreatments",
        label: "특수 투약·처치",
        kind: "list",
      },
      {
        key: "insulinNote",
        label: "인슐린 상세",
      },
      {
        key: "recentAdmission",
        label: "최근 입원",
      },
      {
        key: "recentSurgery",
        label: "최근 수술",
      },
      {
        key: "regularCareCycle",
        label: "정기 진료 주기",
      },
      {
        key: "nextAppointment",
        label: "다음 예정 진료일",
      },
    ],
  },
  {
    title: "6. 일상 생활 루틴",
    fields: [
      {
        key: "dailyRoutine",
        label: "하루 일과 요약",
      },
      {
        key: "sleepPatternDetail",
        label: "수면 전 루틴 및 수면 패턴",
      },
      {
        key: "mealPreparation",
        label: "간병인 식사 준비 요청",
      },
      {
        key: "bowelPattern",
        label: "배설 양상",
      },
      {
        key: "diaperChange",
        label: "기저귀 교체 횟수",
      },
      {
        key: "constipationHistory",
        label: "변비·설사 이력",
      },
      {
        key: "nightBathroomCount",
        label: "야간 배뇨 횟수",
      },
      {
        key: "positionChangeCycle",
        label: "체위 변경 주기",
      },
      {
        key: "pressureSore",
        label: "욕창 유무 및 부위",
      },
      {
        key: "fallHistory",
        label: "낙상 이력",
      },
      {
        key: "bathCycle",
        label: "목욕 주기",
      },
    ],
  },
  {
    title: "7. 인지·정서·비상 대응",
    fields: [
      {
        key: "communication",
        label: "의사소통 상태",
      },
      {
        key: "visionHearing",
        label: "시력·청력",
      },
      {
        key: "memoryJudgement",
        label: "기억력·지남력",
      },
      {
        key: "riskBehaviors",
        label: "문제 행동",
        kind: "list",
      },
      {
        key: "unexpectedManual",
        label: "문제 행동 및 돌발 상황 대응 매뉴얼",
      },
      {
        key: "emergencyHospital",
        label: "응급 이송 병원",
      },
      {
        key: "emergencyDecision",
        label: "119 호출 권한",
      },
    ],
  },
  {
    title: "8. 근무 조건·요청사항",
    fields: [
      {
        key: "workType",
        label: "근무 형태",
      },
      {
        key: "workDays",
        label: "근무 요일",
        kind: "list",
      },
      {
        key: "workTime",
        label: "근무 시간",
      },
      {
        key: "breakTime",
        label: "휴게 시간",
      },
      {
        key: "mealSupport",
        label: "식사 제공",
        kind: "list",
      },
      {
        key: "residenceType",
        label: "숙소 형태",
      },
      {
        key: "desiredPay",
        label: "희망 급여",
      },
      {
        key: "transportSupport",
        label: "교통비·유류비",
      },
      {
        key: "excludedTasks",
        label: "업무 제외 항목",
        kind: "list",
      },
      {
        key: "guardianRequest",
        label: "보호자 추가 요청사항",
      },
      {
        key: "specialNote",
        label: "특이사항",
      },
    ],
  },
];

export default function GuardianPatientSurveyPage() {
  const params =
    useParams<{
      patientId: string;
    }>();

  const patientId =
    params.patientId;

  const [
    detail,
    setDetail,
  ] = useState<
    PatientSurveyDetailResponse
    | null
  >(null);

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState("");

  const [
    activeSectionIndex,
    setActiveSectionIndex,
    ] = useState(0);

  useEffect(() => {
    let isCancelled = false;

    async function loadSurvey() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const result =
          await getPatientSurvey(
            patientId
          );

        if (!isCancelled) {
          setDetail(result);
        }

      } catch (error) {
        console.error(
          "[PATIENT_SURVEY_VIEW_LOAD_FAILED]",
          {
            status:
              error instanceof
                ApiError
                ? error.status
                : "UNKNOWN",
          }
        );

        if (!isCancelled) {
          setErrorMessage(
            error instanceof
              ApiError
              && error.status === 404
              ? (
                  "등록된 설문 정보를 찾을 수 없습니다."
                )
              : (
                  "설문 정보를 불러오지 못했습니다."
                )
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadSurvey();

    return () => {
      isCancelled = true;
    };
  }, [patientId]);

  if (isLoading) {
    return (
      <section className="rounded-3xl border border-[#ead7c8] bg-white p-12 text-center shadow-sm">
        설문 정보를 불러오는 중입니다.
      </section>
    );
  }

  if (!detail) {
    return (
      <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-10 text-center shadow-sm">
        <p className="font-bold text-slate-700">
          {errorMessage}
        </p>

        <Link
          href={
            `/guardian/patients/${patientId}`
          }
          className="mt-5 inline-flex rounded-xl border border-[#ead7c8] px-4 py-2 text-sm font-semibold text-slate-700"
        >
          환자 상세로 돌아가기
        </Link>
      </section>
    );
  }

  const profile =
    detail.patient.profile ?? {};

  const answers =
    detail.survey_response.answers ?? {};

    const activeSection =
    sections[activeSectionIndex];

    const isFirstSection =
    activeSectionIndex === 0;

    const isLastSection =
    activeSectionIndex ===
    sections.length - 1;

    const handlePreviousSection =
    () => {
        setActiveSectionIndex(
        (current) =>
            Math.max(
            current - 1,
            0
            )
        );

        window.scrollTo({
        top: 0,
        behavior: "smooth",
        });
    };

    const handleNextSection =
    () => {
        setActiveSectionIndex(
        (current) =>
            Math.min(
            current + 1,
            sections.length - 1
            )
        );

        window.scrollTo({
        top: 0,
        behavior: "smooth",
        });
    };

  return (
    <>
      <div className="mb-5">
        <Link
          href={
            `/guardian/patients/${patientId}`
          }
          className="text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
        >
          ← 환자 상세로
        </Link>
      </div>

      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#b85c3d]">
              저장된 환자 설문
            </p>

            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {detail.patient.name}
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              최근 저장 시각:{" "}
              {formatDateTime(
                detail.survey_response
                  .updated_at
              )}
            </p>
          </div>

          {detail.can_edit ? (
            <Link
              href={
                `/guardian/patients/${patientId}/survey/edit`
              }
              className="inline-flex justify-center rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              ✎ 설문 정보 수정
            </Link>
          ) : (
            <div className="max-w-md rounded-2xl border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm font-semibold text-yellow-800">
              {detail.edit_block_reason}
            </div>
          )}
        </div>
      </header>

      <div className="space-y-5">
        {activeSection && (
            <section className="rounded-[28px] border border-[#ead7c8] bg-white p-6 shadow-sm">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-lg font-bold text-slate-900">
                    {activeSection.title}
                </h2>

                <div className="flex items-center gap-2">
                    <button
                    type="button"
                    onClick={
                        handlePreviousSection
                    }
                    disabled={
                        isFirstSection
                    }
                    aria-label="이전 설문 항목"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[#ddcdbd] bg-white text-xl font-bold text-slate-600 transition hover:border-[#b85c3d] hover:bg-[#fff8f3] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-30"
                    >
                    ‹
                    </button>

                    <span className="min-w-16 text-center text-sm font-semibold text-slate-500">
                    {activeSectionIndex + 1}
                    {" / "}
                    {sections.length}
                    </span>

                    <button
                    type="button"
                    onClick={
                        handleNextSection
                    }
                    disabled={
                        isLastSection
                    }
                    aria-label="다음 설문 항목"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[#ddcdbd] bg-white text-xl font-bold text-slate-600 transition hover:border-[#b85c3d] hover:bg-[#fff8f3] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-30"
                    >
                    ›
                    </button>
                </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                {activeSection.fields.map(
                    (field) => {
                    const rawValue =
                        resolveSurveyValue(
                        profile,
                        answers,
                        field.key
                        );

                    const value =
                        formatSurveyValue(
                        rawValue,
                        field.kind
                        );

                    return (
                        <div
                        key={field.key}
                        className="min-h-[80px] rounded-2xl bg-[#f8f5f1] px-4 py-4"
                        >
                        <dt className="text-xs font-semibold text-[#49647a]">
                            {field.label}
                        </dt>

                        <dd
                            className={`mt-2 whitespace-pre-line text-sm leading-6 ${
                            value === "미입력"
                                ? "text-slate-400"
                                : "text-slate-800"
                            }`}
                        >
                            {value}
                        </dd>
                        </div>
                    );
                    }
                )}
                </div>
            </section>
            )}
      </div>
    </>
  );
}


function resolveSurveyValue(
  profile:
    Record<string, unknown>,
  answers:
    Record<string, unknown>,
  key: string
): unknown {
  const profileValue =
    profile[key];

  if (
    hasStoredValue(
      profileValue
    )
  ) {
    return profileValue;
  }

  return answers[key];
}


function hasStoredValue(
  value: unknown
): boolean {
  if (
    value === null ||
    value === undefined
  ) {
    return false;
  }

  if (
    typeof value === "string"
  ) {
    return Boolean(
      value.trim()
    );
  }

  if (
    Array.isArray(value)
  ) {
    return value.length > 0;
  }

  if (
    typeof value === "object"
  ) {
    return (
      Object.keys(
        value as Record<
          string,
          unknown
        >
      ).length > 0
    );
  }

  return true;
}


function formatSurveyValue(
  value: unknown,
  kind:
    SurveyFieldKind = "text"
): string {
  if (
    !hasStoredValue(value)
  ) {
    return "미입력";
  }

  if (kind === "record") {
    const record =
      normalizeRecordValue(
        value
      );

    if (!record) {
      return "미입력";
    }

    const entries =
      Object.entries(record);

    if (
      entries.length === 0
    ) {
      return "미입력";
    }

    return entries
      .map(
        ([key, item]) =>
          `${key}: ${formatPrimitive(item)}`
      )
      .join("\n");
  }

  if (kind === "list") {
    if (Array.isArray(value)) {
      return value
        .map(formatPrimitive)
        .filter(Boolean)
        .join(", ")
        || "미입력";
    }

    if (
      typeof value === "string"
    ) {
      return (
        value.trim()
        || "미입력"
      );
    }
  }

  if (Array.isArray(value)) {
    return value
      .map(formatPrimitive)
      .filter(Boolean)
      .join(", ")
      || "미입력";
  }

  if (
    typeof value === "object" &&
    value !== null
  ) {
    return Object.entries(
      value as Record<
        string,
        unknown
      >
    )
      .map(
        ([key, item]) =>
          `${key}: ${formatPrimitive(item)}`
      )
      .join("\n");
  }

  return formatPrimitive(value)
    || "미입력";
}


function normalizeRecordValue(
  value: unknown
): Record<
  string,
  unknown
> | null {
  if (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  ) {
    return value as Record<
      string,
      unknown
    >;
  }

  if (
    typeof value !== "string"
  ) {
    return null;
  }

  try {
    const parsed =
      JSON.parse(value);

    if (
      typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed)
    ) {
      return parsed as Record<
        string,
        unknown
      >;
    }
  } catch {
    return null;
  }

  return null;
}


function formatPrimitive(
  value: unknown
): string {
  if (
    value === null ||
    value === undefined
  ) {
    return "";
  }

  if (
    typeof value === "boolean"
  ) {
    return value
      ? "예"
      : "아니요";
  }

  if (
    typeof value === "string"
  ) {
    return value.trim();
  }

  if (
    typeof value === "number"
  ) {
    return String(value);
  }

  return String(value);
}

function formatDateTime(
  value: string
) {
  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "-";
  }

  return date.toLocaleString(
    "ko-KR"
  );
}