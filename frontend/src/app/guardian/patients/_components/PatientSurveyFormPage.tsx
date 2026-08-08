"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  AppIcon,
  type AppIconName,
} from "@/components/icons/AppIcon";
import {
  ApiError,
  apiClient,
} from "@/lib/apiClient";

import {
  deletePatientRegistrationDraft,
  getPatientRegistrationDraft,
  upsertPatientRegistrationDraft,
} from "../../_lib/patientRegistrationDraftApi";

import {
  getPatientSurvey,
  updatePatientSurvey,
  type PatientSurveyDetailResponse,
} from "../../_lib/patientSurveyApi";

type StepId =
  | "basic"
  | "contact"
  | "home"
  | "health"
  | "medication"
  | "routine"
  | "cognitive"
  | "work";

type FormState = {
  name: string;
  birthDate: string;
  gender: string;
  bloodType: string;
  height: string;
  weight: string;
  relation: string;
  diagnosis: string;
  allergy: string;
  insuranceType: string;
  longTermCareGrade: string;
  //설문 추가(질환별 주의사항)
  diseasePrecaution: string;

  primaryGuardianName: string;
  primaryGuardianPhone: string;
  subGuardianName: string;
  subGuardianPhone: string;
  emergencyName: string;
  emergencyPhone: string;
  doctorName: string;
  hospitalName: string;
  hospitalPhone: string;
  pharmacyName: string;

  address: string;
  elevator: string;
  floor: string;
  stairs: string;
  doorThreshold: string;
  safetyDevices: string[];
  bedType: string;
  heatingCooling: string[];
  pets: string;
  nearbyFacilities: string;

  cognitiveStatus: string;
  consciousness: string;
  mobilityType: string;
  mealType: string;
  adl: Record<string, string>;
  iadl: Record<string, string>;
  //질문 추가(선호/비선호 음식 및 식사 형태)
  foodPreference: string;

  medicationName: string;
  medicationDose: string;
  medicationTime: string[];
  medicationAfterMeal: string;
  medicationNote: string;
  specialTreatments: string[];
  insulinNote: string;
  recentAdmission: string;
  recentSurgery: string;
  regularCareCycle: string;
  nextAppointment: string;
  //질문 추가(돌발 상황 대응 메뉴얼)
  unexpectedManual: string;

  dailyRoutine: string;
  mealPreparation: string;
  bowelPattern: string;
  diaperChange: string;
  constipationHistory: string;
  nightBathroomCount: string;
  positionChangeCycle: string;
  pressureSore: string;
  fallHistory: string;
  bathCycle: string;
  //질문 추가(세부 수면 패턴 (야간 케어))
  sleepPatternDetail: string;

  communication: string;
  visionHearing: string;
  memoryJudgement: string;
  riskBehaviors: string[];
  emergencyHospital: string;
  emergencyDecision: string;

  workType: string;
  workDays: string[];
  workTime: string;
  breakTime: string;
  mealSupport: string[];
  residenceType: string;
  desiredPay: string;
  transportSupport: string;
  excludedTasks: string[];
  guardianRequest: string;
  specialNote: string;
};

type PatientCreateResponse = {
  id: string;
};

type ActiveSurveyResponse = {
  id: string;
};

type PatientSurveyFormPageProps = {
  editPatientId?: string;
};

const adlItems = ["식사", "목욕/세면", "착탈의", "화장실", "이동", "체위변경"];

const iadlItems = [
  "전화 사용",
  "장보기",
  "식사 준비",
  "집안일",
  "세탁",
  "교통수단 이용",
  "약 관리",
  "재정 관리",
];

const assistanceOptions = ["독립", "부분 보조", "완전 보조"];

const defaultAdl = Object.fromEntries(adlItems.map((item) => [item, "독립"]));
const defaultIadl = Object.fromEntries(iadlItems.map((item) => [item, "독립"]));

const cognitiveStatusCode: Record<string, string> = {
  정상: "NORMAL",
  "경도 치매": "MILD_DEMENTIA",
  "중증 치매": "SEVERE_DEMENTIA",
  기타: "OTHER",
};

const mobilityStatusCode: Record<string, string> = {
  "독립 보행": "INDEPENDENT",
  "보행 보조": "WALKER",
  휠체어: "WHEELCHAIR",
  "침상 생활": "BEDRIDDEN",
};

const safetyDeviceOptions = [
  "없음",
  "화장실 안전바",
  "미끄럼 방지 매트",
  "야간 조명",
  "복도 손잡이",
] as const;

function normalizeCognitiveStatus(value: string) {
  return cognitiveStatusCode[value] ?? null;
}

function normalizeMobilityStatus(value: string) {
  return mobilityStatusCode[value] ?? null;
}

const steps: {
  id: StepId;
  title: string;
  subtitle: string;
  icon: AppIconName;
  shortLabel: string;
}[] = [
  {
    id: "basic",
    title: "기본 정보",
    subtitle: "성함 · 생년월일 · 성별 · 혈액형 · 진단",
    icon: "profile",
    shortLabel: "기본",
  },
  {
    id: "contact",
    title: "보호자 · 연락처",
    subtitle: "주보호자 · 부보호자 · 주치의 · 약국",
    icon: "users",
    shortLabel: "연락처",
  },
  {
    id: "home",
    title: "주거 환경",
    subtitle: "주소 · 엘리베이터 · 안전장치 · 반려동물",
    icon: "home",
    shortLabel: "주거",
  },
  {
    id: "health",
    title: "건강 상태 · ADL",
    subtitle: "인지 · 의식 · 이동 · 식이 · ADL/IADL",
    icon: "healthTest",
    shortLabel: "건강",
  },
  {
    id: "medication",
    title: "복약 · 의료 이력",
    subtitle: "복용 약물 · 특수 투약 · 최근 입원/수술",
    icon: "records",
    shortLabel: "복약",
  },
  {
    id: "routine",
    title: "일상 생활 루틴",
    subtitle: "하루 일과 · 식사 · 배설 · 위생",
    icon: "schedule",
    shortLabel: "일상",
  },
  {
    id: "cognitive",
    title: "인지 · 정서 · 비상",
    subtitle: "문제 행동 · 비상 연락",
    icon: "audit",
    shortLabel: "인지",
  },
  {
    id: "work",
    title: "근무 조건 · 요청사항",
    subtitle: "근무 시간 · 식사/숙소 · 업무 제외 · 요청사항",
    icon: "assignments",
    shortLabel: "근무",
  },
];

const initialForm: FormState = {
  name: "",
  birthDate: "",
  gender: "남",
  bloodType: "",
  height: "",
  weight: "",
  relation: "",
  diagnosis: "",
  allergy: "",
  insuranceType: "",
  longTermCareGrade: "",
  diseasePrecaution: "",

  primaryGuardianName: "",
  primaryGuardianPhone: "",
  subGuardianName: "",
  subGuardianPhone: "",
  emergencyName: "",
  emergencyPhone: "",
  doctorName: "",
  hospitalName: "",
  hospitalPhone: "",
  pharmacyName: "",

  address: "",
  elevator: "",
  floor: "",
  stairs: "",
  doorThreshold: "",
  safetyDevices: [],
  bedType: "",
  heatingCooling: [],
  pets: "",
  nearbyFacilities: "",

  cognitiveStatus: "",
  consciousness: "",
  mobilityType: "",
  mealType: "",
  adl: defaultAdl,
  iadl: defaultIadl,
  foodPreference: "",

  medicationName: "",
  medicationDose: "",
  medicationTime: [],
  medicationAfterMeal: "",
  medicationNote: "",
  specialTreatments: [],
  insulinNote: "",
  recentAdmission: "",
  recentSurgery: "",
  regularCareCycle: "",
  nextAppointment: "",

  dailyRoutine: "",
  mealPreparation: "",
  bowelPattern: "",
  diaperChange: "",
  constipationHistory: "",
  nightBathroomCount: "",
  positionChangeCycle: "",
  pressureSore: "",
  fallHistory: "",
  bathCycle: "",
  sleepPatternDetail: "",

  communication: "",
  visionHearing: "",
  memoryJudgement: "",
  riskBehaviors: [],
  emergencyHospital: "",
  emergencyDecision: "",
  unexpectedManual: "",

  workType: "",
  workDays: [],
  workTime: "",
  breakTime: "",
  mealSupport: [],
  residenceType: "",
  desiredPay: "",
  transportSupport: "",
  excludedTasks: [],
  guardianRequest: "",
  specialNote: "",
};

function buildSurveyAnswers(form: FormState) {
  return {
    diagnosis: form.diagnosis,
    allergy: form.allergy,
    cognitiveStatus: form.cognitiveStatus,
    consciousness: form.consciousness,
    mobilityType: form.mobilityType,
    mealType: form.mealType,

    // 현재 설문 문항이 TEXTAREA이므로 객체를 JSON 문자열로 변환합니다.
    adl: JSON.stringify(form.adl),
    iadl: JSON.stringify(form.iadl),

    medicationName: form.medicationName,
    medicationDose: form.medicationDose,
    medicationTime: form.medicationTime.join(", "),
    medicationNote: form.medicationNote,

    dailyRoutine: form.dailyRoutine,
    riskBehaviors: form.riskBehaviors.join(", "),
    emergencyHospital: form.emergencyHospital,

    workType: form.workType,
    workDays: form.workDays.join(", "),
    workTime: form.workTime,
    breakTime: form.breakTime,

    //질문 추가
    diseasePrecaution: form.diseasePrecaution,   // 질환별 주의사항
    unexpectedManual: form.unexpectedManual,       // 돌발 상황 대응 매뉴얼
    foodPreference: form.foodPreference,         // 선호/비선호 음식 및 식사 형태
    sleepPatternDetail: form.sleepPatternDetail, // 세부 수면 패턴

    guardianRequest: form.guardianRequest,
    specialNote: form.specialNote,
  };
}

export default function PatientSurveyFormPage({
  editPatientId,
}: PatientSurveyFormPageProps) {
  const router = useRouter();

  const isEditMode =
    Boolean(editPatientId);

  const closeHref =
    editPatientId
      ? (
          `/guardian/patients/` +
          `${editPatientId}/survey`
        )
      : "/guardian/patients";

  const [currentStep, setCurrentStep] = useState(0);
  const [form, setForm] = useState<FormState>(initialForm);
  const [showErrors, setShowErrors] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [
    isDraftLoading,
    setIsDraftLoading,
  ] = useState(true);

  const [
    isDraftSaving,
    setIsDraftSaving,
  ] = useState(false);

  const [
    draftMessage,
    setDraftMessage,
  ] = useState("");

  const [
    draftErrorMessage,
    setDraftErrorMessage,
  ] = useState("");

  const [
    surveyResponseId,
    setSurveyResponseId,
  ] = useState<string | null>(
    null
  );

  const [
    editBlockReason,
    setEditBlockReason,
  ] = useState("");

  useEffect(() => {
    const patientId = editPatientId;

    if (patientId === undefined) {
      return;
    }

    let isCancelled = false;

    async function loadEditData(id: string) {
      try {
        setIsDraftLoading(true);
        setDraftErrorMessage("");

        const detail = await getPatientSurvey(id);

        if (isCancelled) {
          return;
        }

        setForm(
          normalizePatientSurveyForm(
            detail
          )
        );

        setSurveyResponseId(
          detail.survey_response.id
        );

        setEditBlockReason(
          detail.edit_block_reason ?? ""
        );

        setCurrentStep(0);
        setShowErrors(false);
      } catch (error) {
        console.error(
          "[PATIENT_SURVEY_EDIT_LOAD_FAILED]",
          {
            status:
              getApiErrorStatus(error),
          }
        );

        if (!isCancelled) {
          setDraftErrorMessage(
            "저장된 설문 정보를 불러오지 못했습니다."
          );
        }
      } finally {
        if (!isCancelled) {
          setIsDraftLoading(false);
        }
      }
    }

    void loadEditData(patientId);

    return () => {
      isCancelled = true;
    };
  }, [editPatientId]);

  useEffect(() => {
    if (editPatientId) {
      return;
    }

    let isCancelled = false;

    async function loadDraft() {
      try {
        setIsDraftLoading(true);
        setDraftErrorMessage("");

        const draft =
          await getPatientRegistrationDraft();

        if (isCancelled) {
          return;
        }

        const shouldRestore =
          window.confirm(
            "이전에 작성하던 환자 등록 내용이 있습니다.\n불러오시겠습니까?"
          );

        if (shouldRestore) {
          setForm(
            normalizeDraftFormData(
              draft.form_data
            )
          );

          setCurrentStep(
            clampDraftStep(
              draft.current_step
            )
          );

          setShowErrors(false);

          setDraftMessage(
            "임시 저장한 내용을 불러왔습니다."
          );

          scrollModalToTop();

          return;
        }

        const shouldDelete =
          window.confirm(
            "저장된 임시 내용을 삭제하시겠습니까?\n취소하면 서버에 그대로 유지됩니다."
          );

        if (!shouldDelete) {
          setDraftMessage(
            "저장된 임시 내용은 서버에 유지됩니다."
          );

          return;
        }

        try {
          await deletePatientRegistrationDraft();

          if (!isCancelled) {
            setDraftMessage(
              "저장된 임시 내용을 삭제했습니다."
            );
          }
        } catch (error) {
          console.error(
            "[PATIENT_REGISTRATION_DRAFT_DELETE_FAILED]",
            {
              status:
                getApiErrorStatus(
                  error
                ),
            }
          );

          if (!isCancelled) {
            setDraftErrorMessage(
              "임시 저장 내용을 삭제하지 못했습니다."
            );
          }
        }
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.status === 404
        ) {
          return;
        }

        console.error(
          "[PATIENT_REGISTRATION_DRAFT_LOAD_FAILED]",
          {
            status:
              getApiErrorStatus(
                error
              ),
          }
        );

        if (!isCancelled) {
          setDraftErrorMessage(
            "임시 저장 내용을 불러오지 못했습니다."
          );
        }
      } finally {
        if (!isCancelled) {
          setIsDraftLoading(
            false
          );
        }
      }
    }

    void loadDraft();

    return () => {
      isCancelled = true;
    };
  }, [editPatientId]);

  const currentStepData = steps[currentStep];
  const progress = Math.round(((currentStep + 1) / steps.length) * 100);

  const stepErrors = useMemo(
    () => validateStep(currentStepData.id, form),
    [currentStepData.id, form]
  );

  const isCurrentStepValid = stepErrors.length === 0;

  const handleChange = (key: keyof FormState, value: string) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleToggleArray = (key: keyof FormState, value: string) => {
    setForm((prev) => {
      const currentValue = prev[key];

      if (!Array.isArray(currentValue)) {
        return prev;
      }

      return {
        ...prev,
        [key]: currentValue.includes(value)
          ? currentValue.filter((item) => item !== value)
          : [...currentValue, value],
      };
    });
  };

  const handleSafetyDeviceToggle = (
    value: string
  ) => {
    setForm((previous) => {
      const current =
        previous.safetyDevices;

      // '없음'을 선택하면 기존 항목을 모두 해제하고
      // '없음'만 선택합니다.
      if (value === "없음") {
        return {
          ...previous,
          safetyDevices:
            current.includes("없음")
              ? []
              : ["없음"],
        };
      }

      // '없음'이 선택된 동안에는
      // 다른 안전장치를 선택할 수 없습니다.
      if (
        current.includes("없음")
      ) {
        return previous;
      }

      // 일반 안전장치 선택·해제
      return {
        ...previous,
        safetyDevices:
          current.includes(value)
            ? current.filter(
                (item) =>
                  item !== value
              )
            : [
                ...current,
                value,
              ],
      };
    });
  };

  
  const handleAssistanceChange = (
    group: "adl" | "iadl",
    item: string,
    value: string
  ) => {
    setForm((prev) => ({
      ...prev,
      [group]: {
        ...prev[group],
        [item]: value,
      },
    }));
  };

  const handlePrevious = () => {
      if (
        currentStep === 0 ||
        isDraftLoading ||
        isDraftSaving ||
        isSubmitting
      ) {
        return;
      }

      setCurrentStep(
        (prev) => prev - 1
      );

      setShowErrors(false);
      scrollModalToTop();
  };

  const handleSaveDraft =
    async () => {
        if (
          isDraftLoading ||
          isDraftSaving ||
          isSubmitting
        ) {
          return;
        }

        try {
          setIsDraftSaving(true);
          setDraftMessage("");
          setDraftErrorMessage("");

          await (
            upsertPatientRegistrationDraft(
              {
                survey_id: null,
                form_data: form,
                current_step:
                  currentStep,
              }
            )
          );

          setDraftMessage(
            "현재 작성 내용을 임시 저장했습니다."
          );
        } catch (error) {
          console.error(
            "[PATIENT_REGISTRATION_DRAFT_SAVE_FAILED]",
            {
              status:
                getApiErrorStatus(
                  error
                ),
            }
          );

          setDraftErrorMessage(
            "임시 저장에 실패했습니다. 잠시 후 다시 시도해 주세요."
          );
        } finally {
          setIsDraftSaving(false);
        }
    };

    const handleEditSubmit =
    async () => {
      if (
        !editPatientId ||
        !surveyResponseId
      ) {
        alert(
          "수정할 설문 응답을 찾을 수 없습니다."
        );

        return;
      }

      if (editBlockReason) {
        alert(editBlockReason);
        return;
      }

      const firstInvalidStep =
        steps.findIndex(
          (step) =>
            validateStep(
              step.id,
              form
            ).length > 0
        );

      if (
        firstInvalidStep >= 0
      ) {
        setCurrentStep(
          firstInvalidStep
        );

        setShowErrors(true);

        window.setTimeout(
          () => {
            scrollToFirstInvalidField();
          },
          100
        );

        return;
      }

      const birthDate =
        toIsoDate(
          form.birthDate
        );

      const cognitiveStatus =
        normalizeCognitiveStatus(
          form.cognitiveStatus
        );

      const mobilityStatus =
        normalizeMobilityStatus(
          form.mobilityType
        );

      if (
        !birthDate ||
        !cognitiveStatus ||
        !mobilityStatus
      ) {
        alert(
          "필수 환자 정보를 다시 확인해 주세요."
        );

        return;
      }

      try {
        setIsSubmitting(true);

        await updatePatientSurvey(
          surveyResponseId,
          {
            patient: {
              name:
                form.name.trim(),

              birth_date:
                birthDate,

              gender:
                form.gender,

              relation:
                form.relation,

              diagnosis:
                form.diagnosis
                  .trim()
                  || null,

              cognitive_status:
                cognitiveStatus,

              mobility_status:
                mobilityStatus,

              address:
                form.address.trim(),

              memo:
                form.specialNote
                || form.guardianRequest
                || null,

              profile: form,
            },

            answers:
              buildSurveyAnswers(
                form
              ),
          }
        );

        alert(
          "환자 정보와 설문 응답이 수정되었습니다."
        );

        router.push(
          `/guardian/patients/${editPatientId}/survey`
        );

      } catch (error) {
        console.error(
          "[PATIENT_SURVEY_EDIT_SUBMIT_FAILED]",
          {
            status:
              getApiErrorStatus(
                error
              ),
          }
        );

        if (
          error instanceof ApiError &&
          error.status === 409
        ) {
          setEditBlockReason(
            error.message
          );

          alert(error.message);
          return;
        }

        alert(
          "설문 수정에 실패했습니다. 입력값을 확인해 주세요."
        );

      } finally {
        setIsSubmitting(false);
      }
  };

  const handleCreateSubmit = async () => {
      setIsSubmitting(true);

      let createdPatientId: string | null = null;

      try {
        const patient = await apiClient<PatientCreateResponse>(
          "/api/patients/",
          {
            method: "POST",
            body: JSON.stringify({
              name: form.name.trim(),
              birth_date: toIsoDate(form.birthDate),
              gender: form.gender || null,
              relation: form.relation || null,
              phone: null,
              diagnosis: form.diagnosis || null,
              cognitive_status: normalizeCognitiveStatus(
                form.cognitiveStatus
              ),
              mobility_status: normalizeMobilityStatus(
                form.mobilityType
              ),
              address: form.address || null,
              memo:
                form.specialNote ||
                form.guardianRequest ||
                null,

              // 기본정보와 설문 분리는 추후 진행하며,
              // 현재는 기존 동작을 유지합니다.
              profile: form,
            }),
          }
        );

        createdPatientId = patient.id;

        const activeSurvey =
          await apiClient<ActiveSurveyResponse>(
            "/api/surveys/active"
          );

        await apiClient("/api/survey-responses", {
          method: "POST",
          body: JSON.stringify({
            survey_id: activeSurvey.id,
            patient_id: patient.id,
            answers: buildSurveyAnswers(form),
          }),
        });

        let draftCleanupFailed =
          false;

        try {
          await (
            deletePatientRegistrationDraft()
          );
        } catch (error) {
          if (
            !(
              error instanceof
                ApiError &&
              error.status === 404
            )
          ) {
            draftCleanupFailed =
              true;

            console.error(
              "[PATIENT_REGISTRATION_DRAFT_CLEANUP_FAILED]",
              {
                status:
                  getApiErrorStatus(
                    error
                  ),
              }
            );
          }
        }

        alert(
          draftCleanupFailed
            ? (
                "환자 등록과 설문 저장은 완료되었지만 임시 저장 정리에 실패했습니다."
              )
            : (
                "환자 등록과 설문 저장이 완료되었습니다."
              )
        );

        router.push(
          "/guardian/patients"
        );
          } catch (error) {
            console.error(
              "[PATIENT_REGISTRATION_SUBMIT_FAILED]",
              {
                status:
                  getApiErrorStatus(
                    error
                  ),
              }
            );

        /*
        * 환자 생성 후 설문 저장에 실패한 경우,
        * 설문 응답이 없는 환자가 남지 않도록 생성한 환자를 삭제합니다.
        *
        * 추후 백엔드 통합 API와 DB 트랜잭션으로 교체할 수 있습니다.
        */
        if (createdPatientId !== null) {
          try {
            await apiClient(
              `/api/patients/${createdPatientId}`,
              {
                method: "DELETE",
              }
            );
          } catch (rollbackError) {
            console.error(
              "환자 등록 롤백에 실패했습니다.",
              rollbackError
            );
          }
        }

        alert(
          "환자 등록 또는 설문 저장에 실패했습니다. 활성 설문과 입력값을 확인해 주세요."
        );
      } finally {
        setIsSubmitting(false);
      }
  };
  
  const handleSubmit =
    async () => {
      if (isEditMode) {
        await handleEditSubmit();
        return;
      }

      await handleCreateSubmit();
  };

  const handleNext = () => {
    setShowErrors(true);

    if (!isCurrentStepValid) {
      scrollToFirstInvalidField();
      return;
    }

    if (
      currentStep <
      steps.length - 1
    ) {
      const nextStep =
        currentStep + 1;

      setCurrentStep(
        nextStep
      );

      setShowErrors(false);
      scrollModalToTop();

      return;
    }

    void handleSubmit();
  };

  return (
    <main className="fixed inset-0 z-50 overflow-y-auto bg-black/30 px-4 py-6 sm:px-6 lg:px-8">
      <section className="mx-auto flex max-h-[calc(100vh-48px)] w-full max-w-5xl flex-col overflow-hidden rounded-[32px] bg-white shadow-2xl ring-1 ring-black/10">
        <header className="flex shrink-0 items-center justify-between border-b border-[#ead7c8] bg-white px-6 py-4">
          <div className="flex items-center gap-3">
            <Link
              href={closeHref}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#ead7c8] text-xl text-slate-500 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
              aria-label="환자 관리로 돌아가기"
            >
              +
            </Link>

            <h1 className="text-xl font-bold text-slate-900">
              {isEditMode
                ? "환자 설문 수정"
                : "환자 등록"}
            </h1>
          </div>

          <Link
            href={closeHref}
            className="flex h-9 w-9 items-center justify-center rounded-full text-2xl text-slate-400 transition hover:bg-[#f3eee7] hover:text-slate-700"
            aria-label="닫기"
          >
            ×
          </Link>
        </header>

        <div className="overflow-y-auto px-5 py-5 sm:px-6">
          <section className="rounded-[28px] border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
                  <AppIcon
                    name={currentStepData.icon}
                    size={22}
                    strokeWidth={2}
                  />
                  <span>{currentStepData.title}</span>
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  {currentStepData.subtitle}
                </p>
              </div>

              <div className="shrink-0 text-right">
                <span className="rounded-xl border border-blue-300 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-600">
                  단계 {currentStep + 1} / {steps.length}
                </span>
                <p className="mt-2 text-xs text-slate-400">{progress}% 완료</p>
              </div>
            </div>

            <div className="mb-7 h-1.5 rounded-full bg-slate-100">
              <div
                className="h-1.5 rounded-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>

            <StepNavigator currentStep={currentStep} />

            {showErrors && stepErrors.length > 0 && (
              <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
                <p className="font-bold">필수 입력값을 확인해주세요.</p>
                <ul className="mt-2 list-inside list-disc space-y-1">
                  {stepErrors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-7">
              {currentStepData.id === "basic" && (
                <BasicStep
                  form={form}
                  onChange={handleChange}
                  showErrors={showErrors}
                />
              )}

              {currentStepData.id === "contact" && (
                <ContactStep
                  form={form}
                  onChange={handleChange}
                  showErrors={showErrors}
                />
              )}

              {currentStepData.id === "home" && (
                <HomeStep
                  form={form}
                  onChange={handleChange}
                  onToggleArray={handleToggleArray}
                  onSafetyDeviceToggle={handleSafetyDeviceToggle}
                  showErrors={showErrors}
                />
              )}

              {currentStepData.id === "health" && (
                <HealthStep
                  form={form}
                  onChange={handleChange}
                  onAssistanceChange={handleAssistanceChange}
                  showErrors={showErrors}
                />
              )}

              {currentStepData.id === "medication" && (
                <MedicationStep
                  form={form}
                  onChange={handleChange}
                  onToggleArray={handleToggleArray}
                />
              )}

              {currentStepData.id === "routine" && (
                <RoutineStep
                  form={form}
                  onChange={handleChange}
                  onToggleArray={handleToggleArray}
                />
              )}

              {currentStepData.id === "cognitive" && (
                <CognitiveStep
                  form={form}
                  onChange={handleChange}
                  onToggleArray={handleToggleArray}
                  showErrors={showErrors}
                />
              )}

              {currentStepData.id === "work" && (
                <WorkStep
                  form={form}
                  onChange={handleChange}
                  onToggleArray={handleToggleArray}
                  showErrors={showErrors}
                />
              )}
            </div>

            <div className="mt-8 grid gap-3 border-t border-[#ead7c8] pt-5 sm:grid-cols-[auto_1fr_auto] sm:items-center">
              <button
                type="button"
                onClick={handlePrevious}
                disabled={
                  currentStep === 0 ||
                  isDraftLoading ||
                  isDraftSaving ||
                  isSubmitting
                }
                className="rounded-xl border border-[#ead7c8] bg-white px-5 py-2 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-40"
              >
                ← 이전
              </button>

              <div className="flex flex-col items-center gap-2">
                {!isEditMode && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleSaveDraft()
                    }
                    disabled={
                      isDraftLoading ||
                      isDraftSaving ||
                      isSubmitting
                    }
                    className="rounded-xl border border-[#738178] bg-white px-5 py-2 text-sm font-semibold text-[#526158] transition hover:bg-[#f3eee7] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isDraftLoading
                      ? "임시 저장 확인 중..."
                      : isDraftSaving
                        ? "임시 저장 중..."
                        : "임시 저장"}
                  </button>
                )}
                {isEditMode &&
                  editBlockReason && (
                    <p className="max-w-md text-center text-xs font-semibold text-red-500">
                      {editBlockReason}
                    </p>
                  )}
                
                <span className="text-sm text-slate-400">
                  단계 {currentStep + 1} / {steps.length}
                </span>

                {draftMessage && (
                  <p className="text-center text-xs font-medium text-emerald-600">
                    {draftMessage}
                  </p>
                )}

                {draftErrorMessage && (
                  <p className="text-center text-xs font-medium text-red-500">
                    {draftErrorMessage}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleNext}
                disabled={
                  isDraftLoading ||
                  isDraftSaving ||
                  isSubmitting ||
                  Boolean(editBlockReason)
                }
                className="rounded-xl bg-[#b85c3d] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {currentStep ===
                  steps.length - 1
                    ? isSubmitting
                      ? (
                          isEditMode
                            ? "수정 중..."
                            : "등록 중..."
                        )
                      : (
                          isEditMode
                            ? "수정 완료"
                            : "등록 완료"
                        )
                    : "다음 →"}
              </button>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}

function StepNavigator({ currentStep }: { currentStep: number }) {
  return (
    <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
      {steps.map((step, index) => {
        const isActive = index === currentStep;
        const isDone = index < currentStep;

        return (
          <div key={step.id} className="flex flex-col items-center gap-2">
            <div className="flex w-full items-center">
              <div
                className={`h-px flex-1 ${
                  index === 0
                    ? "bg-transparent"
                    : isDone || isActive
                      ? "bg-[#1f3b2d]"
                      : "bg-[#e4d7c8]"
                }`}
              />

              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full border text-sm ${
                  isActive
                    ? "border-[#1f3b2d] bg-white text-[#1f3b2d]"
                    : isDone
                      ? "border-[#1f3b2d] bg-[#1f3b2d] text-white"
                      : "border-slate-200 bg-white text-slate-300"
                }`}
              >
                <AppIcon
                  name={step.icon}
                  size={15}
                  strokeWidth={2}
                />
              </div>

              <div
                className={`h-px flex-1 ${
                  index === steps.length - 1
                    ? "bg-transparent"
                    : index < currentStep
                      ? "bg-[#1f3b2d]"
                      : "bg-[#e4d7c8]"
                }`}
              />
            </div>

            <span
              className={`text-xs ${
                isActive ? "font-bold text-[#1f3b2d]" : "text-slate-400"
              }`}
            >
              {step.shortLabel}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function BasicStep({
  form,
  onChange,
  showErrors,
}: {
  form: FormState;
  onChange: (key: keyof FormState, value: string) => void;
  showErrors: boolean;
}) {
  return (
    <div className="space-y-7">
      <NoticeBox
        title="환자의 기본 신상정보를 입력합니다"
        description="간병인이 가장 먼저 파악해야 할 정보입니다."
      />

      <div className="grid gap-5 md:grid-cols-2">
        <TextInput
          required
          label="성함"
          value={form.name}
          onChange={(value) => onChange("name", value)}
          placeholder="예: 홍길동"
          error={showErrors && !form.name.trim() ? "성함을 입력해 주세요." : ""}
        />

        <TextInput
          required
          label="생년월일 (MM/DD/YYYY)"
          value={form.birthDate}
          onChange={(value) => onChange("birthDate", formatBirthDate(value))}
          placeholder="05/12/1955"
          maxLength={10}
          error={
            showErrors && !isValidDate(form.birthDate)
              ? "생년월일은 MM/DD/YYYY 형식으로 입력해 주세요."
              : ""
          }
        />
      </div>

      <div className="grid gap-5 md:grid-cols-4">
        <RadioGroup
          required
          label="성별"
          value={form.gender}
          options={["남", "여"]}
          onChange={(value) => onChange("gender", value)}
        />

        <SelectInput
          label="혈액형"
          value={form.bloodType}
          onChange={(value) => onChange("bloodType", value)}
          options={["A", "B", "O", "AB", "모름"]}
        />

        <TextInput
          label="키 (cm)"
          value={form.height}
          onChange={(value) => onChange("height", value)}
          placeholder="예: 165"
        />

        <TextInput
          label="몸무게 (kg)"
          value={form.weight}
          onChange={(value) => onChange("weight", value)}
          placeholder="예: 60"
        />
      </div>

      <SelectInput
        required
        label="환자와 보호자(본인)의 관계"
        value={form.relation}
        onChange={(value) => onChange("relation", value)}
        options={["자녀", "배우자", "형제/자매", "친척", "기타"]}
        error={
          showErrors && !form.relation ? "환자와의 관계를 선택해 주세요." : ""
        }
      />

      <SectionTitle title="진단 및 알러지" />

      <TextInput
        label="주 진단명 + 기타 병력"
        value={form.diagnosis}
        onChange={(value) => onChange("diagnosis", value)}
        placeholder="예: 알츠하이머병, 고혈압, 당뇨"
      />
      
      <TextAreaInput
        required={Boolean(form.diagnosis.trim())}
        label="질환별 주의사항 (절대 금지 행동)"
        value={form.diseasePrecaution}
        onChange={(value) =>
          onChange("diseasePrecaution",value)}
        placeholder={
          form.diagnosis.trim()
            ? "입력한 질환과 관련된 절대 금지 행동 또는 주의사항을 작성해 주세요."
            : "주 진단명 또는 기타 병력을 입력하면 필수 항목으로 변경됩니다."
        }
        maxLength={1000}
        error={
          showErrors &&
          Boolean(
            form.diagnosis.trim()
          ) &&
          !form.diseasePrecaution.trim()
            ? "주 진단명 또는 기타 병력을 입력한 경우 질환별 주의사항을 작성해야 합니다."
            : ""
        }
      />

      <TextInput
        label="알러지"
        value={form.allergy}
        onChange={(value) => onChange("allergy", value)}
        placeholder="예: 페니실린, 갑각류"
      />

      <SectionTitle title="의료 보험" />

      <div className="grid gap-5 md:grid-cols-2">
        <SelectInput
          label="의료보장 종류"
          value={form.insuranceType}
          onChange={(value) => onChange("insuranceType", value)}
          options={["건강보험", "의료급여", "기타", "모름"]}
        />

        <SelectInput
          label="장기요양 등급"
          value={form.longTermCareGrade}
          onChange={(value) => onChange("longTermCareGrade", value)}
          options={[
            "1등급",
            "2등급",
            "3등급",
            "4등급",
            "5등급",
            "인지지원등급",
            "없음",
            "모름",
          ]}
        />
      </div>
    </div>
  );
}

function ContactStep({
  form,
  onChange,
  showErrors,
}: {
  form: FormState;
  onChange: (key: keyof FormState, value: string) => void;
  showErrors: boolean;
}) {
  return (
    <div className="space-y-7">
      <NoticeBox
        title="응급 상황 시 연락할 보호자 정보입니다"
        description="주보호자 정보는 필수 입력입니다."
      />

      <SectionTitle title="주 보호자 (의사결정자)" />

      <div className="grid gap-5 md:grid-cols-2">
        <TextInput
          required
          label="성함"
          value={form.primaryGuardianName}
          onChange={(value) => onChange("primaryGuardianName", value)}
          placeholder="예: 홍길순"
          error={
            showErrors && !form.primaryGuardianName.trim()
              ? "주 보호자 성함을 입력해 주세요."
              : ""
          }
        />

        <TextInput
          required
          label="연락처"
          value={form.primaryGuardianPhone}
          onChange={(value) =>
            onChange("primaryGuardianPhone", formatPhoneNumber(value))
          }
          placeholder="010-1234-5678"
          maxLength={13}
          error={
            showErrors && !isValidPhone(form.primaryGuardianPhone)
              ? "연락처는 010-0000-0000 형식으로 입력해 주세요."
              : ""
          }
        />
      </div>

      <SectionTitle title="부 보호자 (선택)" />

      <div className="grid gap-5 md:grid-cols-2">
        <TextInput
          label="성함"
          value={form.subGuardianName}
          onChange={(value) => onChange("subGuardianName", value)}
          placeholder="부 보호자 이름"
        />

        <TextInput
          label="연락처"
          value={form.subGuardianPhone}
          onChange={(value) =>
            onChange("subGuardianPhone", formatPhoneNumber(value))
          }
          placeholder="010-xxxx-xxxx"
          maxLength={13}
        />
      </div>

      <SectionTitle title="비상 연락처 (선택)" />

      <div className="grid gap-5 md:grid-cols-2">
        <TextInput
          label="성함"
          value={form.emergencyName}
          onChange={(value) => onChange("emergencyName", value)}
          placeholder="친척 등"
        />

        <TextInput
          label="연락처"
          value={form.emergencyPhone}
          onChange={(value) =>
            onChange("emergencyPhone", formatPhoneNumber(value))
          }
          placeholder="010-xxxx-xxxx"
          maxLength={13}
        />
      </div>

      <SectionTitle title="주치의 · 병원 · 단골 약국" />

      <div className="grid gap-5 md:grid-cols-3">
        <TextInput
          label="주치의 성함"
          value={form.doctorName}
          onChange={(value) => onChange("doctorName", value)}
          placeholder="예: 김의사"
        />

        <TextInput
          label="병원명"
          value={form.hospitalName}
          onChange={(value) => onChange("hospitalName", value)}
          placeholder="예: OO종합병원"
        />

        <TextInput
          label="병원 연락처"
          value={form.hospitalPhone}
          onChange={(value) => onChange("hospitalPhone", value)}
          placeholder="02-xxxx-xxxx"
        />
      </div>

      <TextInput
        label="단골 약국"
        value={form.pharmacyName}
        onChange={(value) => onChange("pharmacyName", value)}
        placeholder="예: OO약국"
      />
    </div>
  );
}

function HomeStep({
  form,
  onChange,
  onToggleArray,
  onSafetyDeviceToggle,
  showErrors,
}: {
  form: FormState;
  onChange: (
    key: keyof FormState,
    value: string
  ) => void;
  onToggleArray: (
    key: keyof FormState,
    value: string
  ) => void;
  onSafetyDeviceToggle: (
    value: string
  ) => void;
  showErrors: boolean;
}) {
  return (
    <div className="space-y-7">
      <NoticeBox
        title="의료·물리적 이동 난이도와 낙상 위험 요소를 미리 파악"
        description="간병인의 방문 준비와 안전 계획에 활용됩니다."
      />

      <TextInput
        required
        label="주소"
        value={form.address}
        onChange={(value) => onChange("address", value)}
        placeholder="예: 서울시 강남구 테헤란로 123, 101동 202호"
        error={showErrors && !form.address.trim() ? "주소를 입력해 주세요." : ""}
      />

      <div className="grid gap-5 md:grid-cols-4">
        <RadioGroup
          label="엘리베이터"
          value={form.elevator}
          options={["있음", "없음"]}
          onChange={(value) => onChange("elevator", value)}
        />

        <TextInput
          label="거주 층수"
          value={form.floor}
          onChange={(value) => onChange("floor", value)}
          placeholder="3"
        />

        <SelectInput
          label="계단"
          value={form.stairs}
          onChange={(value) => onChange("stairs", value)}
          options={["없음", "낮음", "많음"]}
        />

        <SelectInput
          label="문턱"
          value={form.doorThreshold}
          onChange={(value) => onChange("doorThreshold", value)}
          options={["없음", "낮음", "높음"]}
        />
      </div>

      <CheckboxGroup
        required
        label="안전장치 (복수 선택)"
        selected={form.safetyDevices}
        options={safetyDeviceOptions}
        disabledOptions={
          form.safetyDevices
            .includes("없음")
            ? safetyDeviceOptions
                .filter(
                  (option) =>
                    option !== "없음"
                )
            : []
        }
        onToggle={onSafetyDeviceToggle}
        error={showErrors &&form.safetyDevices.length ===0? "안전장치가 없다면 '없음'을 선택해 주세요.": ""}
      />

      <div className="grid gap-5 md:grid-cols-2">
        <SelectInput
          label="침대 형태"
          value={form.bedType}
          onChange={(value) => onChange("bedType", value)}
          options={["일반 침대", "전동 침대", "바닥 생활", "기타"]}
        />

        <CheckboxGroup
          label="냉·난방"
          selected={form.heatingCooling}
          options={["에어컨", "보일러", "선풍기", "전기장판"]}
          onToggle={(value) => onToggleArray("heatingCooling", value)}
        />
      </div>

      <SelectInput
        label="반려동물"
        value={form.pets}
        onChange={(value) => onChange("pets", value)}
        options={["없음", "강아지", "고양이", "기타"]}
      />

      <TextAreaInput
        label="주변 편의시설"
        value={form.nearbyFacilities}
        onChange={(value) => onChange("nearbyFacilities", value)}
        placeholder="예: 병원 도보 5분, 약국 도보 3분, 마트 도보 10분"
      />
    </div>
  );
}

function HealthStep({
  form,
  onChange,
  onAssistanceChange,
  showErrors,
}: {
  form: FormState;
  onChange: (key: keyof FormState, value: string) => void;
  onAssistanceChange: (
    group: "adl" | "iadl",
    item: string,
    value: string
  ) => void;
  showErrors: boolean;
}) {
  return (
    <div className="space-y-7">
      <NoticeBox
        title="일상생활 수행 능력(ADL/IADL) 평가"
        description="케어 계획 수립의 핵심 정보입니다."
      />

      <div className="grid gap-5 md:grid-cols-2">
        <SelectInput
          required
          label="인지 상태"
          value={form.cognitiveStatus}
          onChange={(value) => onChange("cognitiveStatus", value)}
          options={["정상", "경도 치매", "중증 치매", "기타"]}
          error={
            showErrors && !form.cognitiveStatus
              ? "인지 상태를 선택해 주세요."
              : ""
          }
        />

        <SelectInput
          required
          label="의식 수준"
          value={form.consciousness}
          onChange={(value) => onChange("consciousness", value)}
          options={["명료", "혼돈", "반응 저하", "기타"]}
          error={
            showErrors && !form.consciousness
              ? "의식 수준을 선택해 주세요."
              : ""
          }
        />

        <SelectInput
          required
          label="이동 유형"
          value={form.mobilityType}
          onChange={(value) => onChange("mobilityType", value)}
          options={["독립 보행", "보행 보조", "휠체어", "침상 생활"]}
          error={
            showErrors && !form.mobilityType
              ? "이동 유형을 선택해 주세요."
              : ""
          }
        />

        <SelectInput
          required
          label="식이 유형"
          value={form.mealType}
          onChange={(value) => onChange("mealType", value)}
          options={["일반식", "연식", "죽식", "튜브식", "기타"]}
          error={
            showErrors && !form.mealType ? "식이 유형을 선택해 주세요." : ""
          }
        />

        <TextAreaInput
        required
        label="선호/비선호 음식 및 식사 형태"
        value={form.foodPreference}
        onChange={(value) => onChange("foodPreference", value)}
        placeholder={"식연하곤란 여부, 삼키기 어려운 음식, 선호·비선호 음식과 \n간식 정보를 작성해 주세요.\n해당 사항이 없으면 '없음'이라고 입력해 주세요."}
        maxLength={1000}
        error={
          showErrors &&
          !form.foodPreference.trim()
            ? "선호·비선호 음식 및 식사 형태를 입력해 주세요.\n해당 사항이 없으면 '없음'이라고 입력해 주세요."
            : ""
        }
        />
      </div>

      <SectionTitle title="ADL 평가" />

      <AssistanceGrid
        title="ADL 평가 (일상생활 수행능력)"
        items={adlItems}
        values={form.adl}
        onChange={(item, value) => onAssistanceChange("adl", item, value)}
      />

      <SectionTitle title="IADL 평가" />

      <AssistanceGrid
        title="IADL 평가 (도구적 일상생활)"
        items={iadlItems}
        values={form.iadl}
        onChange={(item, value) => onAssistanceChange("iadl", item, value)}
      />
    </div>
  );
}

function MedicationStep({
  form,
  onChange,
  onToggleArray,
}: {
  form: FormState;
  onChange: (key: keyof FormState, value: string) => void;
  onToggleArray: (key: keyof FormState, value: string) => void;
}) {
  return (
    <div className="space-y-7">
      <NoticeBox
        tone="warning"
        title="의도 · 투약 실수 예방"
        description="약 이름, 용량, 복용 시간, 식전/식후를 기록해 간병인이 정확히 챙길 수 있도록 합니다."
      />

      <SectionTitle title="복용 약물 목록" />

      <div className="grid gap-5 md:grid-cols-[1.2fr_0.6fr_1fr_0.6fr]">
        <TextInput
          label="약 이름"
          value={form.medicationName}
          onChange={(value) => onChange("medicationName", value)}
          placeholder="예: 도네페질"
        />

        <TextInput
          label="용량"
          value={form.medicationDose}
          onChange={(value) => onChange("medicationDose", value)}
          placeholder="5mg"
        />

        <CheckboxGroup
          label="복용 시간"
          selected={form.medicationTime}
          options={["아침", "점심", "저녁", "취침"]}
          onToggle={(value) => onToggleArray("medicationTime", value)}
        />

        <SelectInput
          label="식전/후"
          value={form.medicationAfterMeal}
          onChange={(value) => onChange("medicationAfterMeal", value)}
          options={["식전", "식후", "무관"]}
        />
      </div>

      <TextInput
        label="용도 · 주의 사항"
        value={form.medicationNote}
        onChange={(value) => onChange("medicationNote", value)}
        placeholder="예: 치매 진행 억제, 공복에 먹지 말 것"
      />

      <button
        type="button"
        className="w-full rounded-2xl border border-dashed border-[#ead7c8] px-4 py-3 text-sm font-semibold text-slate-500 hover:text-[#b85c3d]"
      >
        + 약 추가
      </button>

      <SectionTitle title="특수 투약 · 처치" />

      <CheckboxGroup
        label="해당 항목 체크"
        selected={form.specialTreatments}
        options={[
          "인슐린 주사",
          "흡입기",
          "산소 공급기",
          "경관 영양",
          "도뇨관/소변줄",
          "상처 드레싱",
        ]}
        onToggle={(value) => onToggleArray("specialTreatments", value)}
      />

      <TextInput
        label="인슐린 상세"
        value={form.insulinNote}
        onChange={(value) => onChange("insulinNote", value)}
        placeholder="예: 아침 식전 10단위, 저녁 식전 8단위"
      />

      <SectionTitle title="최근 의료 이력" />

      <div className="grid gap-5 md:grid-cols-2">
        <TextInput
          label="최근 입원"
          value={form.recentAdmission}
          onChange={(value) => onChange("recentAdmission", value)}
          placeholder="예: 2024.03 폐렴으로 7일 입원"
        />

        <TextInput
          label="최근 수술"
          value={form.recentSurgery}
          onChange={(value) => onChange("recentSurgery", value)}
          placeholder="예: 2023.09 고관절 수술"
        />

        <TextInput
          label="정기 진료 주기"
          value={form.regularCareCycle}
          onChange={(value) => onChange("regularCareCycle", value)}
          placeholder="예: 내과 월 1회, 안과 3개월"
        />

        <TextInput
          label="다음 예정 진료일"
          value={form.nextAppointment}
          onChange={(value) => onChange("nextAppointment", value)}
          placeholder="예: 2025.05.10 14:00 내과"
        />
      </div>
    </div>
  );
}

function RoutineStep({
  form,
  onChange,
  onToggleArray,
}: {
  form: FormState;
  onChange: (key: keyof FormState, value: string) => void;
  onToggleArray: (key: keyof FormState, value: string) => void;
}) {
  return (
    <div className="space-y-7">
      <NoticeBox
        title="의도: 하루 일과 · 식사 · 배설 · 위생 패턴 파악"
        description="환자의 규칙적인 리듬을 유지하기 위한 핵심 정보입니다."
      />

      <TextAreaInput
        label="하루 일과 요약"
        value={form.dailyRoutine}
        onChange={(value) => onChange("dailyRoutine", value)}
        placeholder={`예:\n07:00 기상\n07:30 세면 · 양치\n08:00 아침 식사 + 약\n10:00 산책 1시간\n12:00 점심 식사`}
      />
      <TextAreaInput
        label="수면 전 루틴"
        value={form.sleepPatternDetail}
        onChange={(value) => onChange("sleepPatternDetail", value)}
        placeholder="잠들기 전 루틴을 명시해주세요."
        maxLength={1000}
      />

      <SectionTitle title="식사 및 영양" />

      <RadioGroup
        label="간병인에게 식사 준비를 요청하시겠습니까?"
        value={form.mealPreparation}
        options={["네, 필요합니다", "아니요, 필요 없습니다"]}
        onChange={(value) => onChange("mealPreparation", value)}
      />

      <SectionTitle title="배설 및 위생 케어" />

      <div className="grid gap-5 md:grid-cols-2">
        <SelectInput
          label="배설 양상"
          value={form.bowelPattern}
          onChange={(value) => onChange("bowelPattern", value)}
          options={["정상", "변비", "설사", "실금", "기타"]}
        />

        <SelectInput
          label="기저귀 교체 횟수"
          value={form.diaperChange}
          onChange={(value) => onChange("diaperChange", value)}
          options={["없음", "1~2회", "3~4회", "5회 이상"]}
        />

        <TextInput
          label="변비 · 설사 이력"
          value={form.constipationHistory}
          onChange={(value) => onChange("constipationHistory", value)}
          placeholder="예: 만성 변비, 주 2회 설사"
        />

        <TextInput
          label="야간 배뇨 횟수"
          value={form.nightBathroomCount}
          onChange={(value) => onChange("nightBathroomCount", value)}
          placeholder="예: 2~3회"
        />

        <SelectInput
          label="체위 변경 주기"
          value={form.positionChangeCycle}
          onChange={(value) => onChange("positionChangeCycle", value)}
          options={["불필요", "2시간마다", "4시간마다", "기타"]}
        />

        <TextInput
          label="욕창 유무 · 부위"
          value={form.pressureSore}
          onChange={(value) => onChange("pressureSore", value)}
          placeholder="예: 미골 부위 1단계"
        />

        <SelectInput
          label="낙상 이력"
          value={form.fallHistory}
          onChange={(value) => onChange("fallHistory", value)}
          options={["없음", "최근 1개월", "최근 6개월", "1년 이내"]}
        />

        <SelectInput
          label="목욕 주기"
          value={form.bathCycle}
          onChange={(value) => onChange("bathCycle", value)}
          options={["매일", "주 2~3회", "주 1회", "기타"]}
        />
      </div>
    </div>
  );
}

function CognitiveStep({
  form,
  onChange,
  onToggleArray,
  showErrors,
}: {
  form: FormState;
  onChange: (
    key: keyof FormState,
    value: string
  ) => void;
  onToggleArray: (
    key: keyof FormState,
    value: string
  ) => void;
  showErrors: boolean;
}) {
  return (
    <div className="space-y-7">
      <NoticeBox
        tone="danger"
        title="레드 플래그: 폭력 · 자해 · 배회 이력은 계약 전 반드시 공유"
        description="정확한 기록이 환자와 간병인 모두를 보호합니다."
      />

      <SectionTitle title="의사소통 · 인지" />

      <div className="grid gap-5 md:grid-cols-2">
        <SelectInput
          label="의사소통"
          value={form.communication}
          onChange={(value) => onChange("communication", value)}
          options={["원활", "부분 가능", "어려움", "불가능"]}
        />

        <TextInput
          label="시력 · 청력"
          value={form.visionHearing}
          onChange={(value) => onChange("visionHearing", value)}
          placeholder="예: 돋보기 착용, 보청기 착용"
        />
      </div>

      <TextInput
        label="기억력 · 지남력"
        value={form.memoryJudgement}
        onChange={(value) => onChange("memoryJudgement", value)}
        placeholder="예: 최근 일 기억 흐림, 시간/장소 혼동 있음"
      />

      <SectionTitle title="문제 행동 체크리스트" />

      <CheckboxGroup
        label=""
        selected={form.riskBehaviors}
        options={[
          "배회",
          "야간 각성 · 수면장애",
          "폭언",
          "신체 폭력",
          "거부 행동",
          "망상 · 환각",
          "반복 질문",
          "우울 · 무기력",
          "불안 · 초조",
          "자해 위험",
        ]}
        onToggle={(value) => onToggleArray("riskBehaviors", value)}
      />
      <TextAreaInput
        required
        label="문제 행동 및 돌발 상황 대응 매뉴얼"
        value={form.unexpectedManual}
        onChange={(value) => onChange("unexpectedManual", value)}
        placeholder="환자가 갑자기 화를 내거나 배회할 때 진정시키는 방법을 보호자가 미리 적어주세요."
        maxLength={1000}
        error={
          showErrors &&
          !form.unexpectedManual.trim()
            ? "돌발 상황 대응 매뉴얼을 입력해 주세요. 해당 사항이 없으면 '없음'이라고 입력해 주세요."
            : ""
        }
      />

      <SectionTitle title="비상 상황 대응" />

      <div className="grid gap-5 md:grid-cols-2">
        <TextInput
          required
          label="응급 이송 병원"
          value={form.emergencyHospital}
          onChange={(value) => onChange("emergencyHospital", value)}
          placeholder="예: OO병원 응급실"
          error={
            showErrors &&
            !form.emergencyHospital.trim()
              ? "응급 이송 병원을 입력해 주세요."
              : ""
          }
        />

        <RadioGroup
          required
          label="119 호출 권한"
          value={form.emergencyDecision}
          options={["간병인 판단", "가족 승인"]}
          onChange={(value) => onChange("emergencyDecision", value)}
          error={
            showErrors &&
            !form.emergencyDecision
              ? "119 호출 권한을 선택해 주세요."
              : ""
          }
        />
      </div>
    </div>
  );
}

function WorkStep({
  form,
  onChange,
  onToggleArray,
  showErrors,
}: {
  form: FormState;
  onChange: (key: keyof FormState, value: string) => void;
  onToggleArray: (key: keyof FormState, value: string) => void;
  showErrors: boolean;
}) {
  return (
    <div className="space-y-7">
      <NoticeBox
        title="근무 조건 사전 합의"
        description="실제 케어 시 다시 조율하지만, 기대 조건을 미리 기재하면 매칭이 수월합니다."
      />

      <div className="grid gap-5 md:grid-cols-2">
        <SelectInput
          required
          label="근무 형태"
          value={form.workType}
          onChange={(value) => onChange("workType", value)}
          options={["방문형", "입주형", "야간형", "단기 돌봄"]}
          error={
            showErrors && !form.workType ? "근무 형태를 선택해 주세요." : ""
          }
        />

        <CheckboxGroup
          label="근무 요일"
          selected={form.workDays}
          options={["월", "화", "수", "목", "금", "토", "일"]}
          onToggle={(value) => onToggleArray("workDays", value)}
        />

        <TextInput
          label="근무 시간"
          value={form.workTime}
          onChange={(value) => onChange("workTime", value)}
          placeholder="예: 08:00 ~ 18:00"
        />

        <TextInput
          label="휴게 시간"
          value={form.breakTime}
          onChange={(value) => onChange("breakTime", value)}
          placeholder="예: 13:00 ~ 14:00"
        />

        <CheckboxGroup
          label="식사 제공"
          selected={form.mealSupport}
          options={["3식 제공", "일부 제공", "미제공"]}
          onToggle={(value) => onToggleArray("mealSupport", value)}
        />

        <CheckboxGroup
          label="숙소"
          selected={form.residenceType ? [form.residenceType] : []}
          options={["독방", "공동", "거실", "출퇴근"]}
          onToggle={(value) => onChange("residenceType", value)}
        />

        <TextInput
          label="희망 급여"
          value={form.desiredPay}
          onChange={(value) => onChange("desiredPay", value)}
          placeholder="예: 월 300만원"
        />

        <TextInput
          label="교통비 · 유류비"
          value={form.transportSupport}
          onChange={(value) => onChange("transportSupport", value)}
          placeholder="예: 식비 월 10만원"
        />
      </div>

      <CheckboxGroup
        label="업무 제외 항목"
        selected={form.excludedTasks}
        options={["가족 식사", "가족 세탁", "대청소·이사", "반려동물 관리", "타인 접대"]}
        onToggle={(value) => onToggleArray("excludedTasks", value)}
      />

      <SectionTitle title="추가 요청사항" />

      <TextAreaInput
        label="환자 · 보호자가 간병인에게 전할 추가 요청"
        value={form.guardianRequest}
        onChange={(value) => onChange("guardianRequest", value)}
        placeholder="예: 아버지께서 고집이 있으셔서 존댓말 꼭 써주세요. 음악 틀어드리는 것을 좋아하십니다."
      />

      <TextAreaInput
        label="특이사항"
        value={form.specialNote}
        onChange={(value) => onChange("specialNote", value)}
        placeholder="기타 주의점이나 특기할 사항을 기재하세요."
      />

      <div className="rounded-3xl bg-[#738178] p-5 text-white">
        <p className="font-bold">모든 섹션 작성이 완료되었습니다</p>
        <p className="mt-2 text-sm">
          아래 등록 완료 버튼을 누르면 환자 정보와 설문지를 저장합니다.
        </p>
      </div>
    </div>
  );
}

function NoticeBox({
  title,
  description,
  tone = "default",
}: {
  title: string;
  description: string;
  tone?: "default" | "warning" | "danger";
}) {
  const styles = {
    default: "bg-[#738178] text-white",
    warning: "border border-yellow-200 bg-yellow-50 text-slate-800",
    danger: "border border-red-200 bg-red-50 text-slate-800",
  };

  return (
    <div className={`rounded-3xl p-5 ${styles[tone]}`}>
      <p className="font-bold">● {title}</p>
      <p className="mt-2 text-sm opacity-90">{description}</p>
    </div>
  );
}

function SectionTitle({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-px flex-1 bg-[#ead7c8]" />
      <h3 className="shrink-0 font-bold text-slate-700">{title}</h3>
      <div className="h-px flex-1 bg-[#ead7c8]" />
    </div>
  );
}

function TextInput({
  label,
  value,
  onChange,
  placeholder,
  required = false,
  error = "",
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (
    value: string
  ) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
  maxLength?: number;
}) {
  return (
    <label
      className="block"
      data-invalid={
        error
          ? "true"
          : undefined
      }
    >
      <span className="text-sm font-medium text-slate-700">
        {required && (
          <span className="text-red-500">
            *{" "}
          </span>
        )}

        {label}
      </span>

      <input
        value={value}
        maxLength={maxLength}
        onChange={(event) =>
          onChange(
            event.target.value
          )
        }
        placeholder={placeholder}
        aria-invalid={
          Boolean(error)
        }
        className={`mt-2 w-full rounded-2xl border px-3 py-2.5 text-sm outline-none transition focus:ring-2 ${
          error
            ? "border-red-400 focus:border-red-400 focus:ring-red-200"
            : "border-[#ddcdbd] focus:border-[#b85c3d] focus:ring-[#b85c3d]/20"
        }`}
      />

      {error && (
        <p className="mt-1 text-xs text-red-500">
          {error}
        </p>
      )}
    </label>
  );
}

function TextAreaInput({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  required = false,
  error = "",
}: {
  label: string;
  value: string;
  onChange: (
    value: string
  ) => void;
  placeholder?: string;
  maxLength?: number;
  required?: boolean;
  error?: string;
}) {
  return (
    <label className="block" data-invalid={error? "true": undefined}>
      <span className="text-sm font-medium text-slate-700">
        {required && (
          <span className="text-red-500">
            *{" "}
          </span>
        )}

        {label}
      </span>

      <textarea
        value={value}
        maxLength={maxLength}
        onChange={(event) =>
          onChange(
            event.target.value
          )
        }
        placeholder={
          placeholder
        }
        className={`mt-2 min-h-28 w-full rounded-2xl border px-3 py-2.5 text-sm outline-none transition focus:ring-2 ${
          error
            ? "border-red-400 focus:border-red-400 focus:ring-red-200"
            : "border-[#ddcdbd] focus:border-[#b85c3d] focus:ring-[#b85c3d]/20"
        }`}
      />

      {error && (
        <p className="whitespace-pre-line mt-1 text-xs text-red-500">
          {error}
        </p>
      )}
    </label>
  );
}

function SelectInput({
  label,
  value,
  onChange,
  options,
  required = false,
  error = "",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  required?: boolean;
  error?: string;
}) {
  return (
    <label className="block" data-invalid={error? "true": undefined}>
      <span className="text-sm font-medium text-slate-700">
        {required && <span className="text-red-500">* </span>}
        {label}
      </span>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        className={`mt-2 w-full rounded-2xl border px-3 py-2.5 text-sm outline-none transition focus:ring-2 ${
          error
            ? "border-red-400 focus:border-red-400 focus:ring-red-200"
            : "border-[#ddcdbd] focus:border-[#b85c3d] focus:ring-[#b85c3d]/20"
        }`}
      >
        <option value="">선택</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>

      {error && <p className="whitespace-pre-line mt-1 text-xs text-red-500">{error}</p>}
    </label>
  );
}

function RadioGroup({
  label,
  value,
  options,
  onChange,
  required = false,
  error = "",
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (
    value: string
  ) => void;
  required?: boolean;
  error?: string;
}) {
  return (
    <div data-invalid={error? "true": undefined}>
      <p className="text-sm font-medium text-slate-700">
        {required && (
          <span className="text-red-500">
            *{" "}
          </span>
        )}

        {label}
      </p>

      <div
        className={`mt-3 flex flex-wrap gap-4 rounded-xl ${
          error
            ? "border border-red-300 bg-red-50/40 p-3"
            : ""
        }`}
      >
        {options.map(
          (option) => (
            <label
              key={option}
              className="flex items-center gap-2 text-sm"
            >
              <input
                type="radio"
                checked={
                  value === option
                }
                onChange={() =>
                  onChange(option)
                }
                className="h-4 w-4 accent-[#1f3b2d]"
              />

              {option}
            </label>
          )
        )}
      </div>

      {error && (
        <p className="whitespace-pre-line mt-1 text-xs text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}

function CheckboxGroup({
  label,
  selected,
  options,
  onToggle,
  required = false,
  error = "",
  disabledOptions = [],
}: {
  label: string;
  selected: string[];
  options: readonly string[];
  onToggle: (
    value: string
  ) => void;
  required?: boolean;
  error?: string;
  disabledOptions?: string[];
}) {
  return (
    <div data-invalid={error? "true": undefined}>
      {label && (
        <p className="text-sm font-medium text-slate-700">
          {required && (
            <span className="text-red-500">
              *{" "}
            </span>
          )}

          {label}
        </p>
      )}

      <div
        className={`mt-3 flex flex-wrap gap-4 rounded-xl ${
          error
            ? "border border-red-300 bg-red-50/40 p-3"
            : ""
        }`}
      >
        {options.map(
          (option) => {
            const isDisabled =
              disabledOptions.includes(
                option
              );

            return (
              <label
                key={option}
                title={
                  isDisabled
                    ? "'없음'을 해제한 뒤 선택할 수 있습니다."
                    : undefined
                }
                className={`flex items-center gap-2 text-sm ${
                  isDisabled
                    ? "cursor-not-allowed text-slate-300"
                    : "cursor-pointer text-slate-700"
                }`}
              >
                <input
                  type="checkbox"
                  checked={
                    selected.includes(
                      option
                    )
                  }
                  disabled={
                    isDisabled
                  }
                  onChange={() => {
                    if (
                      !isDisabled
                    ) {
                      onToggle(
                        option
                      );
                    }
                  }}
                  className="h-4 w-4 accent-[#1f3b2d] disabled:cursor-not-allowed"
                />

                {option}
              </label>
            );
          }
        )}
      </div>

      {selected.includes(
        "없음"
      ) && (
        <p className="mt-2 text-xs text-slate-400">
          다른 안전장치를 선택하려면
          먼저 ‘없음’을 해제해 주세요.
        </p>
      )}

      {error && (
        <p className="mt-1 text-xs text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}

function AssistanceGrid({
  title,
  items,
  values,
  onChange,
}: {
  title: string;
  items: string[];
  values: Record<string, string>;
  onChange: (item: string, value: string) => void;
}) {
  return (
    <div>
      <p className="mb-4 text-sm font-bold text-slate-700">{title}</p>

      <div className="space-y-5">
        {items.map((item) => (
          <div key={item}>
            <p className="mb-2 text-sm font-medium text-slate-700">
              <span className="text-red-500">* </span>
              {item}
            </p>

            <div className="inline-flex overflow-hidden rounded-2xl border border-[#ddcdbd]">
              {assistanceOptions.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => onChange(item, option)}
                  className={`px-5 py-2 text-sm transition ${
                    values[item] === option
                      ? "bg-[#1f3b2d] text-white"
                      : "bg-white text-slate-700 hover:bg-[#fffaf6]"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function validateStep(
  step: StepId,
  form: FormState
) {
  const errors: string[] =
    [];

  if (step === "basic") {
    if (!form.name.trim()) {
      errors.push(
        "성함을 입력해야 합니다."
      );
    }

    if (
      !isValidDate(
        form.birthDate
      )
    ) {
      errors.push(
        "생년월일은 MM/DD/YYYY 형식으로 입력해야 합니다."
      );
    }

    if (!form.gender) {
      errors.push(
        "성별을 선택해야 합니다."
      );
    }

    if (!form.relation) {
      errors.push(
        "환자와 보호자의 관계를 선택해야 합니다."
      );
    }

    if (
      form.diagnosis.trim() &&
      !form.diseasePrecaution
        .trim()
    ) {
      errors.push(
        "주 진단명 또는 기타 병력을 입력한 경우 질환별 주의사항을 작성해야 합니다."
      );
    }
  }

  if (step === "contact") {
    if (
      !form.primaryGuardianName
        .trim()
    ) {
      errors.push(
        "주 보호자 성함을 입력해야 합니다."
      );
    }

    if (
      !isValidPhone(
        form.primaryGuardianPhone
      )
    ) {
      errors.push(
        "주 보호자 연락처는 010-0000-0000 형식이어야 합니다."
      );
    }
  }

  if (step === "home") {
    if (!form.address.trim()) {
      errors.push(
        "주소를 입력해야 합니다."
      );
    }

    if (
      form.safetyDevices
        .length === 0
    ) {
      errors.push(
        "안전장치가 없다면 '없음'을 선택해야 합니다."
      );
    }
  }

  if (step === "health") {
    if (
      !form.cognitiveStatus
    ) {
      errors.push(
        "인지 상태를 선택해야 합니다."
      );
    }

    if (
      !form.consciousness
    ) {
      errors.push(
        "의식 수준을 선택해야 합니다."
      );
    }

    if (!form.mobilityType) {
      errors.push(
        "이동 유형을 선택해야 합니다."
      );
    }

    if (!form.mealType) {
      errors.push(
        "식이 유형을 선택해야 합니다."
      );
    }

    if (
      !form.foodPreference
        .trim()
    ) {
      errors.push(
        "선호·비선호 음식 및 식사 형태를 입력해야 합니다."
      );
    }
  }

  if (
    step === "cognitive"
  ) {
    if (
      !form.unexpectedManual
        .trim()
    ) {
      errors.push(
        "돌발 상황 대응 매뉴얼을 입력해야 합니다."
      );
    }

    if (
      !form.emergencyHospital
        .trim()
    ) {
      errors.push(
        "응급 이송 병원을 입력해야 합니다."
      );
    }

    if (
      !form.emergencyDecision
    ) {
      errors.push(
        "119 호출 권한을 선택해야 합니다."
      );
    }
  }

  if (step === "work") {
    if (!form.workType) {
      errors.push(
        "근무 형태를 선택해야 합니다."
      );
    }
  }

  return errors;
}

function formatBirthDate(value: string) {
  const numbers = value.replace(/\D/g, "").slice(0, 8);

  if (numbers.length <= 2) {
    return numbers;
  }

  if (numbers.length <= 4) {
    return `${numbers.slice(0, 2)}/${numbers.slice(2)}`;
  }

  return `${numbers.slice(0, 2)}/${numbers.slice(2, 4)}/${numbers.slice(4)}`;
}

function formatPhoneNumber(value: string) {
  const numbers = value.replace(/\D/g, "").slice(0, 11);

  if (numbers.length <= 3) {
    return numbers;
  }

  if (numbers.length <= 7) {
    return `${numbers.slice(0, 3)}-${numbers.slice(3)}`;
  }

  return `${numbers.slice(0, 3)}-${numbers.slice(3, 7)}-${numbers.slice(7)}`;
}

function isValidDate(value: string) {
  if (
    !/^(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])\/(19|20)\d{2}$/.test(value)
  ) {
    return false;
  }

  const [month, day, year] = value.split("/").map(Number);
  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function isValidPhone(value: string) {
  return /^010-\d{4}-\d{4}$/.test(value.trim());
}

function scrollModalToTop() {
  requestAnimationFrame(() => {
    const scrollTarget = document.querySelector("main > section > div");

    if (scrollTarget) {
      scrollTarget.scrollTo({ top: 0, behavior: "smooth" });
    }
  });
}

function scrollToFirstInvalidField() {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const firstInvalidField =
        document.querySelector<HTMLElement>(
          '[data-invalid="true"]'
        );

      if (!firstInvalidField) {
        return;
      }

      firstInvalidField.scrollIntoView({
        behavior: "smooth",
        block: "center",
        inline: "nearest",
      });

      const focusableElement =
        firstInvalidField.querySelector<
          HTMLInputElement
          | HTMLTextAreaElement
          | HTMLSelectElement
          | HTMLButtonElement
        >(
          [
            "input:not(:disabled)",
            "textarea:not(:disabled)",
            "select:not(:disabled)",
            "button:not(:disabled)",
          ].join(", ")
        );

      window.setTimeout(() => {
        focusableElement?.focus({
          preventScroll: true,
        });
      }, 350);
    });
  });
}

// 날짜 변환 함수
function toIsoDate(value: string) {
  const [month, day, year] = value.split("/");

  if (!month || !day || !year) {
    return null;
  }

  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

function cloneInitialForm():
  FormState {
  return {
    ...initialForm,

    safetyDevices: [],
    heatingCooling: [],
    medicationTime: [],
    specialTreatments: [],
    riskBehaviors: [],
    workDays: [],
    mealSupport: [],
    excludedTasks: [],

    adl: {
      ...defaultAdl,
    },

    iadl: {
      ...defaultIadl,
    },
  };
}


function normalizeDraftFormData(
  value: unknown
): FormState {
  const normalized =
    cloneInitialForm();

  if (!isRecord(value)) {
    return normalized;
  }

  const normalizedRecord =
    normalized as unknown as Record<
      string,
      unknown
    >;

  const defaultRecord =
    initialForm as unknown as Record<
      string,
      unknown
    >;

  Object.keys(
    defaultRecord
  ).forEach((key) => {
    if (
      key === "adl" ||
      key === "iadl"
    ) {
      return;
    }

    const defaultValue =
      defaultRecord[key];

    const candidate =
      value[key];

    if (
      typeof defaultValue ===
        "string" &&
      typeof candidate ===
        "string"
    ) {
      normalizedRecord[key] =
        candidate;

      return;
    }

    if (
      Array.isArray(
        defaultValue
      ) &&
      Array.isArray(
        candidate
      )
    ) {
      normalizedRecord[key] =
        candidate.filter(
          (
            item
          ): item is string =>
            typeof item ===
              "string"
        );
    }
  });

  normalized.adl =
    normalizeAssistanceRecord(
      value.adl,
      defaultAdl
    );

  normalized.iadl =
    normalizeAssistanceRecord(
      value.iadl,
      defaultIadl
    );

  return normalized;
}


function normalizeAssistanceRecord(
  value: unknown,
  defaults: Record<
    string,
    string
  >
) {
  const normalized = {
    ...defaults,
  };

  if (!isRecord(value)) {
    return normalized;
  }

  Object.keys(
    defaults
  ).forEach((key) => {
    const candidate =
      value[key];

    if (
      typeof candidate ===
      "string"
    ) {
      normalized[key] =
        candidate;
    }
  });

  return normalized;
}


function clampDraftStep(
  value: number
) {
  if (
    !Number.isInteger(value)
  ) {
    return 0;
  }

  return Math.min(
    Math.max(value, 0),
    steps.length - 1
  );
}


function isRecord(
  value: unknown
): value is Record<
  string,
  unknown
> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}


function getApiErrorStatus(
  error: unknown
) {
  return error instanceof
    ApiError
    ? error.status
    : "UNKNOWN";
}


function normalizePatientSurveyForm(
  detail:
    PatientSurveyDetailResponse
): FormState {
  const normalized =
    normalizeDraftFormData(
      detail.patient.profile
    );

  return {
    ...normalized,

    name:
      detail.patient.name,

    birthDate:
      detail.patient.birth_date
        ? toDisplayBirthDate(
            detail.patient
              .birth_date
          )
        : normalized.birthDate,

    gender:
      detail.patient.gender
      ?? normalized.gender,

    relation:
      detail.patient.relation
      ?? normalized.relation,

    diagnosis:
      detail.patient.diagnosis
      ?? normalized.diagnosis,

    address:
      detail.patient.address
      ?? normalized.address,

    specialNote:
      normalized.specialNote
      || detail.patient.memo
      || "",
  };
}


function toDisplayBirthDate(
  value: string
) {
  const [
    year,
    month,
    day,
  ] = value.split("-");

  if (
    !year ||
    !month ||
    !day
  ) {
    return "";
  }

  return (
    `${month}/${day}/${year}`
  );
}