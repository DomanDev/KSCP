"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

import {
  SENIOR_CARE_STORAGE_KEY,
  SENIOR_CARE_UPDATED_EVENT,
  SENIOR_TEST_DEFINITIONS,
  getSeniorTestDefinition,
  getSeniorTestResults,
  type SeniorTestId,
} from "../../_lib/seniorCare";

type PatientTab =
  | "timeline"
  | "ai-schedule"
  | "info"
  | "care-records"
  | "memo"
  | "senior-care";

type AiScheduleView = "vip" | "weekly" | "today";

type MemoCategory = "일반" | "요청" | "질문" | "관찰" | "중요";

type Caregiver = {
  id: string;
  name: string;
  phone: string;
  wage: string;
  status: string;
};

type Medication = {
  id: string;
  name: string;
  dose: string;
  timing: string[];
  note: string;
};

type EmergencyContact = {
  name: string;
  type: string;
  phone: string;
};

type TimelineItem = {
  id: string;
  date: string;
  time: string;
  type: "ai" | "memo" | "care-record";
  title: string;
  status?: string;
  content: string;
};

type AiSchedule = {
  version: string;
  status: string;
  createdAt: string;
  summary: string;
  goals: string[];
  recommendedSchedule: string[];
  cautions: string[];
  weeklySchedule: {
    day: string;
    morning: string;
    afternoon: string;
    evening: string;
  }[];
  todayPlan: {
    time: string;
    title: string;
    detail: string;
  }[];
};

type CareRecord = {
  id: string;
  date: string;
  time: string;
  caregiverName: string;
  observation: string;
  nextMemo: string;
};

type SharedMemo = {
  id: string;
  author: string;
  role: string;
  category: MemoCategory;
  content: string;
  createdAt: string;
};

type SeniorTest = {
  id: SeniorTestId;
  name: string;
  score: number | null;
  status: "미완료" | "완료";
  completedAt?: string;
  resultLabel?: string;
};

type Patient = {
  id: string;
  name: string;
  age: string;
  gender: string;
  condition: string;
  diagnosis: string;
  mobility: string;
  diet: string;
  address: string;
  relation: string;
  caregiver: Caregiver | null;
  medications: Medication[];
  emergencyContacts: EmergencyContact[];
  timeline: TimelineItem[];
  aiSchedules: AiSchedule[];
  careRecords: CareRecord[];
  memos: SharedMemo[];
  seniorTests: SeniorTest[];
};

const sampleAiSchedules: AiSchedule[] = [
  {
    version: "v3",
    status: "승인 대기",
    createdAt: "2026-06-01 12:27",
    summary:
      "최근 보호자 메모에서 식사량 감소와 배변 문제 가능성이 확인되어, 식사 관찰과 컨디션 확인을 강화한 주간 돌봄 계획입니다.",
    goals: [
      "식사량과 수분 섭취 여부를 매 방문마다 확인",
      "배변 여부와 컨디션 변화를 보호자에게 공유",
      "무리하지 않는 범위에서 가벼운 활동 유도",
    ],
    recommendedSchedule: [
      "오전: 컨디션 확인, 복약 여부 확인, 식사량 기록",
      "오후: 가벼운 산책 또는 실내 활동 보조",
      "저녁: 식사 보조, 배변 여부 확인, 보호자 공유 메모 작성",
    ],
    cautions: [
      "식사를 거부하면 억지로 권하지 않고 보호자에게 공유",
      "어지럼증이나 급격한 컨디션 저하가 있으면 즉시 기록",
      "의료 행위는 포함하지 않음",
    ],
    weeklySchedule: [
      {
        day: "월요일",
        morning: "기상 후 컨디션 확인, 복약 여부 체크",
        afternoon: "가벼운 산책 또는 실내 스트레칭 보조",
        evening: "식사량 기록, 배변 여부 보호자 공유",
      },
      {
        day: "수요일",
        morning: "수분 섭취량 확인, 식사 준비 보조",
        afternoon: "인지 자극 대화 및 간단한 활동",
        evening: "복약 확인, 이상 징후 메모 작성",
      },
      {
        day: "금요일",
        morning: "주간 컨디션 변화 정리",
        afternoon: "이동 보조 및 생활공간 정리",
        evening: "다음 주 요청사항 보호자와 공유",
      },
    ],
    todayPlan: [
      {
        time: "09:00",
        title: "방문 시작 및 안부 확인",
        detail: "수면 상태, 기분, 통증 여부를 간단히 확인합니다.",
      },
      {
        time: "10:00",
        title: "복약 및 식사 보조",
        detail: "복약 여부를 확인하고 식사량을 기록합니다.",
      },
      {
        time: "14:00",
        title: "가벼운 활동 보조",
        detail: "컨디션에 따라 실내 걷기 또는 스트레칭을 진행합니다.",
      },
      {
        time: "17:00",
        title: "보호자 공유 메모 작성",
        detail: "식사, 배변, 컨디션 변화를 공유 메모로 남깁니다.",
      },
    ],
  },
  {
    version: "v2",
    status: "승인 대기",
    createdAt: "2026-05-19 09:24",
    summary:
      "일상생활 지원을 중심으로 복약 확인, 식사 보조, 가벼운 산책을 포함한 기본 돌봄 계획입니다.",
    goals: [
      "일상 루틴 안정화",
      "복약 여부 확인",
      "보호자 요청사항 빠른 공유",
    ],
    recommendedSchedule: [
      "오전: 안부 확인 및 복약 체크",
      "오후: 식사 보조 및 주변 정리",
      "저녁: 보호자에게 상태 공유",
    ],
    cautions: [
      "활동량은 당일 컨디션에 맞게 조절",
      "식사량 변화가 있으면 메모 작성",
      "낙상 위험이 있는 동작은 보조 필요",
    ],
    weeklySchedule: [
      {
        day: "화요일",
        morning: "안부 확인 및 복약 체크",
        afternoon: "식사 보조, 주변 환경 정리",
        evening: "보호자에게 간단 상태 공유",
      },
      {
        day: "목요일",
        morning: "컨디션 확인, 수분 섭취 유도",
        afternoon: "가벼운 산책 보조",
        evening: "식사량 및 특이사항 기록",
      },
    ],
    todayPlan: [
      {
        time: "09:30",
        title: "안부 확인",
        detail: "기상 후 상태와 불편한 점을 확인합니다.",
      },
      {
        time: "12:00",
        title: "점심 식사 보조",
        detail: "식사량과 식사 거부 여부를 기록합니다.",
      },
      {
        time: "16:30",
        title: "간단 정리 및 공유",
        detail: "생활공간 정리 후 보호자에게 메모를 남깁니다.",
      },
    ],
  },
  {
    version: "v1",
    status: "완료",
    createdAt: "2026-05-05 01:31",
    summary:
      "초기 등록 정보를 기반으로 생성된 기본 돌봄 계획입니다. 환자 상태 기록이 적어 일반적인 루틴 중심으로 구성되었습니다.",
    goals: [
      "초기 상태 파악",
      "기본 생활 지원",
      "보호자와 간병인 간 기록 흐름 확보",
    ],
    recommendedSchedule: [
      "방문 시 컨디션 확인",
      "식사 및 이동 보조",
      "방문 후 간단한 기록 작성",
    ],
    cautions: [
      "초기 데이터가 부족하므로 기록 누적 필요",
      "반복적인 이상 징후는 공유 메모에 작성",
      "보호자 요청사항을 우선 확인",
    ],
    weeklySchedule: [
      {
        day: "월요일",
        morning: "초기 컨디션 확인",
        afternoon: "식사 및 이동 보조",
        evening: "방문 기록 작성",
      },
      {
        day: "금요일",
        morning: "보호자 요청사항 확인",
        afternoon: "생활 지원",
        evening: "다음 방문 준비사항 정리",
      },
    ],
    todayPlan: [
      {
        time: "10:00",
        title: "기본 상태 확인",
        detail: "컨디션, 식사, 이동 상태를 간단히 확인합니다.",
      },
      {
        time: "13:00",
        title: "일상생활 지원",
        detail: "필요한 이동과 식사 보조를 진행합니다.",
      },
      {
        time: "16:00",
        title: "기록 작성",
        detail: "특이사항을 간단히 정리합니다.",
      },
    ],
  },
];

const patients: Patient[] = [
  {
    id: "jin",
    name: "진OO",
    age: "69세",
    gender: "여자",
    condition: "중증 치매",
    diagnosis: "중증 치매",
    mobility: "휠체어 이동",
    diet: "부드러운 음식",
    address: "경기도 성남시 중원구 대원로 106-202",
    relation: "배우자",
    caregiver: null,
    medications: [],
    emergencyContacts: [
      { name: "신OO", type: "주 보호자", phone: "010-3333-3333" },
      { name: "신OO", type: "비상 연락", phone: "010-3333-3333" },
    ],
    timeline: [],
    aiSchedules: [],
    careRecords: [],
    memos: [],
    seniorTests: createEmptySeniorTests(),
  },
  {
    id: "park",
    name: "박OO",
    age: "68세",
    gender: "남자",
    condition: "정상",
    diagnosis: "루게릭",
    mobility: "독립 보행",
    diet: "일반식",
    address: "경기도 일산 요진 캐슬 101-1001",
    relation: "배우자",
    caregiver: {
      id: "caregiver-kwon",
      name: "권수진",
      phone: "010-1234-5678",
      wage: "시급 20,170원",
      status: "수락됨",
    },
    medications: [
      {
        id: "med-1",
        name: "루게릭 약",
        dose: "10mg",
        timing: ["아침", "저녁"],
        note: "식후 복용",
      },
    ],
    emergencyContacts: [
      { name: "신OO", type: "주 보호자", phone: "010-3333-3333" },
      { name: "신OO", type: "비상 연락", phone: "010-3333-3333" },
    ],
    timeline: [
      {
        id: "timeline-1",
        date: "2026.06.01",
        time: "12:27",
        type: "ai",
        title: "AI v3 생성됨",
        status: "승인 대기",
        content:
          "식사 관찰과 컨디션 확인을 강화한 주간 돌봄 계획이 생성되었습니다.",
      },
      {
        id: "timeline-2",
        date: "2026.05.21",
        time: "07:29",
        type: "memo",
        title: "홍수진 보호자 메모",
        content: "대소변을 안하시네요.",
      },
      {
        id: "timeline-3",
        date: "2026.05.21",
        time: "07:28",
        type: "memo",
        title: "홍수진 보호자 메모",
        content: "식사를 잘 안합니다.",
      },
    ],
    aiSchedules: sampleAiSchedules,
    careRecords: [],
    memos: [
      {
        id: "memo-1",
        author: "홍수진",
        role: "보호자",
        category: "관찰",
        content: "대소변을 안하시네요.",
        createdAt: "5/21 07:29",
      },
      {
        id: "memo-2",
        author: "홍수진",
        role: "보호자",
        category: "관찰",
        content: "식사를 잘 안합니다.",
        createdAt: "5/21 07:28",
      },
    ],
    seniorTests: createEmptySeniorTests(),
  },
  {
    id: "kim",
    name: "김OO",
    age: "85세",
    gender: "남자",
    condition: "경도 치매",
    diagnosis: "경도 치매",
    mobility: "보행 보조기 사용",
    diet: "일반식",
    address: "서울특별시 노원구 힐스테이트 8동 777호",
    relation: "자녀",
    caregiver: {
      id: "caregiver-seo",
      name: "서영수",
      phone: "010-3333-4444",
      wage: "시급 18,992원",
      status: "진행 중",
    },
    medications: [
      {
        id: "med-kim-1",
        name: "혈압약",
        dose: "5mg",
        timing: ["아침"],
        note: "아침 식사 후 복용",
      },
    ],
    emergencyContacts: [
      { name: "김OO", type: "주 보호자", phone: "010-4567-8901" },
    ],
    timeline: [
      {
        id: "kim-timeline-1",
        date: "2026.06.02",
        time: "13:10",
        type: "care-record",
        title: "서영수 간병인 기록",
        content: "식사량은 양호했고 산책을 20분 진행했습니다.",
      },
    ],
    aiSchedules: sampleAiSchedules,
    careRecords: [
      {
        id: "kim-record-1",
        date: "2026.06.02",
        time: "13:10",
        caregiverName: "서영수",
        observation: "식사량 양호, 산책 20분 진행",
        nextMemo: "다음 방문 시 혈압 측정 여부 확인",
      },
    ],
    memos: [],
    seniorTests: createEmptySeniorTests(),
  },
  {
    id: "hwang",
    name: "황OO",
    age: "83세",
    gender: "남자",
    condition: "중증 치매",
    diagnosis: "중증 치매",
    mobility: "부분 보조",
    diet: "부드러운 음식",
    address: "서울특별시 동대문구 자이 3동 714호",
    relation: "자녀",
    caregiver: {
      id: "caregiver-kwon",
      name: "권수진",
      phone: "010-1234-5678",
      wage: "시급 19,345원",
      status: "진행 중",
    },
    medications: [],
    emergencyContacts: [
      { name: "황OO", type: "주 보호자", phone: "010-5678-9012" },
    ],
    timeline: [],
    aiSchedules: sampleAiSchedules,
    careRecords: [],
    memos: [],
    seniorTests: createEmptySeniorTests(),
  },
];

const tabs: { id: PatientTab; label: string; icon: string }[] = [
  { id: "timeline", label: "케어 타임라인", icon: "⟳" },
  { id: "ai-schedule", label: "AI 스케줄", icon: "▣" },
  { id: "info", label: "환자 정보", icon: "♙" },
  { id: "care-records", label: "케어 기록", icon: "▤" },
  { id: "memo", label: "공유 메모", icon: "☵" },
  { id: "senior-care", label: "시니어케어", icon: "🧠" },
];

const memoCategories: MemoCategory[] = [
  "일반",
  "요청",
  "질문",
  "관찰",
  "중요",
];

export default function GuardianPatientDetailPage() {
  const params = useParams<{ patientId: string }>();
  const searchParams = useSearchParams();

  const patient = patients.find(
    (item) => item.id === params.patientId
  );

  const initialTab = getInitialTab(searchParams.get("tab"));

  const [activeTab, setActiveTab] =
    useState<PatientTab>(initialTab);

  const [memoCategory, setMemoCategory] =
    useState<MemoCategory>("일반");

  const [memos, setMemos] = useState<SharedMemo[]>(
    patient?.memos ?? []
  );

  const [seniorTests, setSeniorTests] = useState<SeniorTest[]>(
    patient?.seniorTests ?? []
  );

  useEffect(() => {
    setActiveTab(getInitialTab(searchParams.get("tab")));
  }, [searchParams]);

  useEffect(() => {
    setMemos(patient?.memos ?? []);
  }, [patient?.id]);

  useEffect(() => {
    if (!patient) {
      setSeniorTests([]);
      return;
    }

    const synchronizeSeniorTests = () => {
      const savedResults = getSeniorTestResults(patient.id);

      const synchronizedTests = patient.seniorTests.map((test) => {
        const savedResult = savedResults.find(
          (result) => result.testId === test.id
        );

        if (!savedResult) {
          return {
            ...test,
            score: null,
            status: "미완료" as const,
            completedAt: undefined,
            resultLabel: undefined,
          };
        }

        return {
          ...test,
          score: savedResult.score,
          status: "완료" as const,
          completedAt: savedResult.completedAt,
          resultLabel: savedResult.resultLabel,
        };
      });

      setSeniorTests(synchronizedTests);
    };

    synchronizeSeniorTests();

    const handleStorageChange = (event: StorageEvent) => {
      if (!event.key || event.key === SENIOR_CARE_STORAGE_KEY) {
        synchronizeSeniorTests();
      }
    };

    const handleSeniorCareUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{
        patientId?: string;
      }>;

      if (
        !customEvent.detail?.patientId ||
        customEvent.detail.patientId === patient.id
      ) {
        synchronizeSeniorTests();
      }
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener(
      SENIOR_CARE_UPDATED_EVENT,
      handleSeniorCareUpdated
    );

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(
        SENIOR_CARE_UPDATED_EVENT,
        handleSeniorCareUpdated
      );
    };
  }, [patient]);

  if (!patient) {
    return (
      <>
        <div className="mb-5">
          <Link
            href="/guardian/patients"
            className="text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
          >
            ← 환자 관리로
          </Link>
        </div>

        <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-12 text-center shadow-sm">
          <p className="text-lg font-bold text-slate-700">
            환자 정보를 찾을 수 없습니다.
          </p>

          <p className="mt-2 text-sm text-slate-500">
            현재 등록되지 않은 환자입니다.
          </p>
        </section>
      </>
    );
  }

  const completedTests = seniorTests.filter(
    (test) => test.score !== null
  );

  const nextTest = seniorTests.find(
    (test) => test.score === null
  );

  const totalScore =
    completedTests.length === seniorTests.length &&
    seniorTests.length > 0
      ? Math.round(
          completedTests.reduce(
            (sum, test) => sum + Number(test.score),
            0
          ) / completedTests.length
        )
      : null;

  const mapLinks = getMapLinks(patient.address);

  return (
    <>
      <div className="mb-5">
        <Link
          href="/guardian/patients"
          className="text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
        >
          ← 환자 관리로
        </Link>
      </div>

      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-5">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-blue-50 text-2xl font-bold text-blue-500">
              {patient.name[0]}
            </div>

            <div>
              <h1 className="text-3xl font-bold text-slate-900">
                {patient.name}
              </h1>

              <p className="mt-2 text-sm text-slate-500">
                {patient.age} · {patient.gender} · {patient.condition}
              </p>

              <span className="mt-3 inline-flex rounded-md border border-blue-200 bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-600">
                {patient.diagnosis}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={`/guardian/ai-schedule?patientId=${patient.id}`}
              className="whitespace-nowrap rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              ▣ AI 케어 스케줄 생성
            </Link>

            <Link
              href="/guardian/ai-schedule"
              className="whitespace-nowrap rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
            >
              ▣ 스케줄 관리
            </Link>
          </div>
        </div>
      </header>

      <section className="mb-5 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="border-b border-[#ead7c8] px-5 py-4">
            <h2 className="font-bold text-slate-800">담당 간병인</h2>
          </div>

          <div className="p-5">
            {patient.caregiver ? (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-500 text-xl font-bold text-white">
                    ♙
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-slate-800">
                        {patient.caregiver.name}
                      </p>

                      <span className="rounded-md border border-green-200 bg-green-50 px-2 py-1 text-xs font-semibold text-green-600">
                        {patient.caregiver.status}
                      </span>
                    </div>

                    <p className="mt-1 text-sm text-slate-500">
                      {patient.caregiver.wage}
                    </p>
                  </div>
                </div>

                <a
                  href={`tel:${patient.caregiver.phone}`}
                  className="w-fit rounded-xl border border-[#ead7c8] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
                >
                  전화
                </a>
              </div>
            ) : (
              <div className="py-8 text-center">
                <p className="text-5xl text-slate-200">▱</p>

                <p className="mt-4 text-sm text-slate-500">
                  배정된 간병인이 없습니다.
                </p>

                <Link
                  href={`/guardian/caregivers?patientId=${patient.id}`}
                  className="mt-4 inline-flex rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
                >
                  ♡ 간병인 찾기
                </Link>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="border-b border-[#ead7c8] px-5 py-4">
            <h2 className="font-bold text-slate-800">거주지 주소</h2>
          </div>

          <div className="p-5">
            <p className="text-sm text-slate-700">{patient.address}</p>

            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={mapLinks.naver}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-[#b85c3d] px-3 py-2 text-sm font-semibold text-white"
              >
                네이버 지도
              </a>

              <a
                href={mapLinks.kakao}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-[#ead7c8] bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:text-[#b85c3d]"
              >
                카카오맵
              </a>

              <a
                href={mapLinks.google}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-[#ead7c8] bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:text-[#b85c3d]"
              >
                Google 지도
              </a>
            </div>
          </div>
        </div>
      </section>

      {patient.caregiver && (
        <section className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-bold text-slate-800">
              💡 케어 이어받기 - 빠른 파악
            </h2>

            <p className="text-sm text-slate-400">
              새로 배정된 간병인을 위한 요약
            </p>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <QuickSummaryCard
              label="주요 상태"
              value={patient.condition}
            />
            <QuickSummaryCard
              label="이동 방식"
              value={patient.mobility}
            />
            <QuickSummaryCard
              label="식이"
              value={patient.diet}
            />
          </div>
        </section>
      )}

      <nav className="mb-5 flex overflow-x-auto border-b border-[#d9cabb]">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold transition ${
                isActive
                  ? "border-[#1f3b2d] text-[#1f3b2d]"
                  : "border-transparent text-slate-600 hover:text-[#b85c3d]"
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          );
        })}
      </nav>

      {activeTab === "timeline" && <TimelineTab patient={patient} />}

      {activeTab === "ai-schedule" && (
        <AiScheduleTab key={patient.id} patient={patient} />
      )}

      {activeTab === "info" && <InfoTab patient={patient} />}

      {activeTab === "care-records" && (
        <CareRecordsTab patient={patient} />
      )}

      {activeTab === "memo" && (
        <MemoTab
          memos={memos}
          memoCategory={memoCategory}
          setMemoCategory={setMemoCategory}
          setMemos={setMemos}
        />
      )}

      {activeTab === "senior-care" && (
        <SeniorCareTab
          patient={patient}
          seniorTests={seniorTests}
          completedTests={completedTests.length}
          totalScore={totalScore}
          nextTest={nextTest}
        />
      )}

      <footer className="mt-20 border-t border-[#ead7c8] py-8 text-center text-sm text-slate-500">
        CareAdvisor © 2026 — 비의료 재가 돌봄 플랫폼
      </footer>
    </>
  );
}

function TimelineTab({ patient }: { patient: Patient }) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-[#ead7c8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-bold text-slate-800">
          케어 히스토리 타임라인
        </h2>

        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-purple-600">
            AI {patient.aiSchedules.length}
          </span>

          <span className="rounded-md border border-green-200 bg-green-50 px-2 py-1 text-green-600">
            기록 {patient.careRecords.length}
          </span>

          <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-blue-600">
            메모 {patient.memos.length}
          </span>
        </div>
      </div>

      <div className="p-5">
        {patient.timeline.length === 0 ? (
          <EmptyState message="아직 기록된 케어 이력이 없습니다. AI 스케줄을 생성하고 케어를 시작하면 타임라인에 기록됩니다." />
        ) : (
          <div className="mx-auto max-w-4xl space-y-3">
            {patient.timeline.map((item) => (
              <article
                key={item.id}
                className={`rounded-2xl border-l-4 px-4 py-3 ${
                  item.type === "ai"
                    ? "border-l-purple-500 bg-purple-50"
                    : item.type === "care-record"
                      ? "border-l-green-500 bg-green-50"
                      : "border-l-blue-500 bg-blue-50"
                }`}
              >
                <p className="text-xs text-slate-500">
                  {item.date} · {item.time}
                </p>

                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-slate-800">
                    {item.title}
                  </h3>

                  {item.status && (
                    <span className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-xs text-orange-600">
                      {item.status}
                    </span>
                  )}
                </div>

                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {item.content}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function AiScheduleTab({ patient }: { patient: Patient }) {
  const [selectedVersion, setSelectedVersion] =
    useState(patient.aiSchedules[0]?.version ?? "");
  const [selectedView, setSelectedView] =
    useState<AiScheduleView>("vip");

  const selectedSchedule =
    patient.aiSchedules.find(
      (schedule) => schedule.version === selectedVersion
    ) ?? patient.aiSchedules[0];

  if (!selectedSchedule) {
    return (
      <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-800">
            AI 케어 스케줄
          </h2>

          <Link
            href={`/guardian/ai-schedule?patientId=${patient.id}`}
            className="rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white"
          >
            AI 케어 스케줄 생성
          </Link>
        </div>

        <EmptyState message="아직 생성된 AI 케어 스케줄이 없습니다." />
      </section>
    );
  }

  return (
    <section className="grid gap-5 xl:grid-cols-[280px_1fr]">
      <aside className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-800">
            생성 히스토리
          </h2>
        </div>

        <div className="space-y-2 p-3">
          {patient.aiSchedules.map((schedule) => {
            const isSelected =
              selectedSchedule.version === schedule.version;

            return (
              <button
                key={schedule.version}
                type="button"
                onClick={() =>
                  setSelectedVersion(schedule.version)
                }
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  isSelected
                    ? "border-blue-200 bg-blue-50"
                    : "border-transparent bg-white hover:bg-[#fffaf6]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-slate-800">
                    {schedule.version}
                  </p>

                  <span
                    className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                      schedule.status === "완료"
                        ? "border-green-200 bg-green-50 text-green-600"
                        : "border-orange-200 bg-orange-50 text-orange-600"
                    }`}
                  >
                    {schedule.status}
                  </span>
                </div>

                <p className="mt-2 text-xs text-slate-400">
                  {schedule.createdAt}
                </p>
              </button>
            );
          })}
        </div>
      </aside>

      <div className="space-y-5">
        <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-slate-400">
                선택한 버전
              </p>

              <div className="mt-1 flex items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900">
                  {selectedSchedule.version}
                </h2>

                <span className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-600">
                  {selectedSchedule.status}
                </span>
              </div>
            </div>

            <Link
              href={`/guardian/ai-schedule?patientId=${patient.id}`}
              className="w-fit rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white"
            >
              새 버전 생성
            </Link>
          </div>
        </section>

        <nav className="flex overflow-x-auto border-b border-[#ddcdbd]">
          <ScheduleViewButton
            active={selectedView === "vip"}
            onClick={() => setSelectedView("vip")}
          >
            VIP 돌봄 계획서
          </ScheduleViewButton>

          <ScheduleViewButton
            active={selectedView === "weekly"}
            onClick={() => setSelectedView("weekly")}
          >
            주간 상세 스케줄
          </ScheduleViewButton>

          <ScheduleViewButton
            active={selectedView === "today"}
            onClick={() => setSelectedView("today")}
          >
            오늘 계획
          </ScheduleViewButton>
        </nav>

        {selectedView === "vip" && (
          <VipScheduleView schedule={selectedSchedule} />
        )}

        {selectedView === "weekly" && (
          <WeeklyScheduleView schedule={selectedSchedule} />
        )}

        {selectedView === "today" && (
          <TodayScheduleView schedule={selectedSchedule} />
        )}
      </div>
    </section>
  );
}

function VipScheduleView({ schedule }: { schedule: AiSchedule }) {
  return (
    <div className="space-y-5">
      <ScheduleSection title="AI 권고 요약">
        <p className="text-sm leading-7 text-slate-600">
          {schedule.summary}
        </p>
      </ScheduleSection>

      <ScheduleSection title="주요 목표">
        <ListItems items={schedule.goals} />
      </ScheduleSection>

      <ScheduleSection title="권장 돌봄 일정">
        <ListItems items={schedule.recommendedSchedule} />
      </ScheduleSection>

      <ScheduleSection title="주의 사항">
        <ListItems items={schedule.cautions} />
      </ScheduleSection>
    </div>
  );
}

function WeeklyScheduleView({
  schedule,
}: {
  schedule: AiSchedule;
}) {
  return (
    <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="border-b border-[#ead7c8] px-5 py-4">
        <h2 className="font-bold text-slate-800">
          주간 상세 스케줄
        </h2>
      </div>

      <div className="overflow-x-auto p-5">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold">요일</th>
              <th className="px-4 py-3 font-semibold">오전</th>
              <th className="px-4 py-3 font-semibold">오후</th>
              <th className="px-4 py-3 font-semibold">저녁</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#f0e2d6]">
            {schedule.weeklySchedule.map((item) => (
              <tr key={item.day}>
                <td className="px-4 py-4 font-bold text-slate-800">
                  {item.day}
                </td>

                <td className="px-4 py-4 text-slate-600">
                  {item.morning}
                </td>

                <td className="px-4 py-4 text-slate-600">
                  {item.afternoon}
                </td>

                <td className="px-4 py-4 text-slate-600">
                  {item.evening}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function TodayScheduleView({
  schedule,
}: {
  schedule: AiSchedule;
}) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <h2 className="font-bold text-slate-800">오늘 계획</h2>

      <div className="mt-5 space-y-3">
        {schedule.todayPlan.map((item) => (
          <article
            key={`${item.time}-${item.title}`}
            className="grid gap-3 rounded-2xl border border-[#ead7c8] p-4 sm:grid-cols-[80px_1fr]"
          >
            <p className="font-bold text-blue-600">
              {item.time}
            </p>

            <div>
              <h3 className="font-bold text-slate-800">
                {item.title}
              </h3>

              <p className="mt-1 text-sm leading-6 text-slate-500">
                {item.detail}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function InfoTab({ patient }: { patient: Patient }) {
  return (
    <section className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
      <div className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold text-slate-800">기본 정보</h2>
        </div>

        <div className="space-y-4 p-5 text-sm text-slate-700">
          <InfoRow
            label="성별 / 나이"
            value={`${patient.gender} · ${patient.age}`}
          />
          <InfoRow label="인지 상태" value={patient.condition} />
          <InfoRow label="이동 형태" value={patient.mobility} />
          <InfoRow label="식이" value={patient.diet} />
          <InfoRow label="보호자 관계" value={patient.relation} />
          <InfoRow label="주소" value={patient.address} />

          <div>
            <p className="text-slate-400">진단</p>

            <span className="mt-2 inline-flex rounded-md border border-blue-200 bg-blue-50 px-3 py-1 text-blue-600">
              {patient.diagnosis}
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-5">
        <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
            <h2 className="font-bold text-slate-800">
              복약 정보
            </h2>

            <button
              type="button"
              className="rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white"
            >
              + 복약 추가
            </button>
          </div>

          <div className="p-5">
            {patient.medications.length === 0 ? (
              <EmptyState message="등록된 복약 정보가 없습니다." />
            ) : (
              <div className="space-y-3">
                {patient.medications.map((medication) => (
                  <article
                    key={medication.id}
                    className="rounded-2xl bg-slate-50 p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-bold text-slate-800">
                        {medication.name}

                        <span className="ml-2 rounded-md bg-blue-50 px-2 py-1 text-sm text-blue-600">
                          {medication.dose}
                        </span>
                      </p>

                      <div className="flex gap-3">
                        <button type="button">✎</button>

                        <button
                          type="button"
                          className="text-red-500"
                        >
                          ▢
                        </button>
                      </div>
                    </div>

                    <p className="mt-3 text-sm text-slate-500">
                      {medication.note}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {medication.timing.map((time) => (
                        <span
                          key={time}
                          className="rounded-full border border-yellow-300 bg-yellow-50 px-3 py-1 text-sm text-yellow-700"
                        >
                          {time}
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="border-b border-[#ead7c8] px-5 py-4">
            <h2 className="font-bold text-slate-800">
              비상 연락처
            </h2>
          </div>

          <div className="space-y-3 p-5 text-sm">
            {patient.emergencyContacts.map((contact) => (
              <div
                key={`${contact.name}-${contact.type}`}
                className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="text-slate-700">
                  {contact.name} ({contact.type})
                </span>

                <a
                  href={`tel:${contact.phone}`}
                  className="font-semibold text-[#1f3b2d]"
                >
                  ☎ {contact.phone}
                </a>
              </div>
            ))}
          </div>
        </section>
      </div>
    </section>
  );
}

function CareRecordsTab({ patient }: { patient: Patient }) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
        <h2 className="font-bold text-slate-800">
          간병인 기록
        </h2>

        <span className="text-sm text-slate-500">최근 20회</span>
      </div>

      <div className="p-5">
        {patient.careRecords.length === 0 ? (
          <EmptyState message="아직 기록이 없습니다." />
        ) : (
          <div className="space-y-4">
            {patient.careRecords.map((record) => (
              <article
                key={record.id}
                className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4"
              >
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <p className="font-bold text-slate-800">
                    {record.caregiverName}
                  </p>

                  <p className="text-sm text-slate-500">
                    {record.date} · {record.time}
                  </p>
                </div>

                <p className="mt-3 text-sm text-slate-700">
                  관찰 사항: {record.observation}
                </p>

                <p className="mt-2 text-sm text-slate-500">
                  다음 방문 메모: {record.nextMemo}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function MemoTab({
  memos,
  memoCategory,
  setMemoCategory,
  setMemos,
}: {
  memos: SharedMemo[];
  memoCategory: MemoCategory;
  setMemoCategory: (category: MemoCategory) => void;
  setMemos: Dispatch<SetStateAction<SharedMemo[]>>;
}) {
  const [memoContent, setMemoContent] = useState("");

  const handleAddMemo = () => {
    const trimmedContent = memoContent.trim();

    if (!trimmedContent) {
      return;
    }

    const now = new Date();

    const newMemo: SharedMemo = {
      id: `memo-${now.getTime()}`,
      author: "홍수진",
      role: "보호자",
      category: memoCategory,
      content: trimmedContent,
      createdAt: new Intl.DateTimeFormat("ko-KR", {
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(now),
    };

    setMemos((previousMemos) => [
      newMemo,
      ...previousMemos,
    ]);

    setMemoContent("");
  };

  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-bold text-slate-800">
          공유 메모
        </h2>

        <p className="text-sm text-slate-400">
          보호자 ↔ 간병인 실시간 공유
        </p>
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        {memoCategories.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setMemoCategory(category)}
            className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
              memoCategory === category
                ? "border-[#b85c3d] bg-[#fff1e8] text-[#b85c3d]"
                : "border-[#ead7c8] bg-white text-slate-600"
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      <textarea
        value={memoContent}
        onChange={(event) =>
          setMemoContent(event.target.value)
        }
        placeholder="간병인에게 전달할 내용을 남겨주세요. 예: 오늘은 컨디션이 안 좋아요."
        className="h-28 w-full resize-none rounded-xl border border-[#ead7c8] bg-white p-4 text-sm outline-none focus:border-[#b85c3d]"
      />

      <div className="mt-3 flex justify-end">
        <button
          type="button"
          disabled={!memoContent.trim()}
          onClick={handleAddMemo}
          className={`rounded-xl px-5 py-3 text-sm font-semibold transition ${
            memoContent.trim()
              ? "bg-[#b85c3d] text-white hover:bg-[#a64f34]"
              : "cursor-not-allowed bg-slate-200 text-slate-400"
          }`}
        >
          공유하기
        </button>
      </div>

      <div className="mt-6 space-y-4">
        {memos.length === 0 ? (
          <EmptyState message="아직 공유된 메모가 없습니다." />
        ) : (
          memos.map((memo) => (
            <article
              key={memo.id}
              className="rounded-2xl bg-slate-50 p-4"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="font-bold text-slate-800">
                  {memo.author}

                  <span className="ml-2 rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-xs text-purple-600">
                    {memo.role}
                  </span>

                  <span className="ml-2 rounded-md border border-green-200 bg-green-50 px-2 py-1 text-xs text-green-600">
                    {memo.category}
                  </span>
                </p>

                <p className="text-sm text-slate-400">
                  {memo.createdAt}
                </p>
              </div>

              <p className="mt-2 text-sm leading-6 text-slate-700">
                {memo.content}
              </p>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

function SeniorCareTab({
  patient,
  seniorTests,
  completedTests,
  totalScore,
  nextTest,
}: {
  patient: Patient;
  seniorTests: SeniorTest[];
  completedTests: number;
  totalScore: number | null;
  nextTest: SeniorTest | undefined;
}) {
  return (
    <section className="space-y-5">
      <div className="rounded-3xl bg-[#738178] p-6 text-white">
        <p className="font-bold">참고용 데이터입니다.</p>

        <p className="mt-3 text-sm leading-6 text-white/85">
          시니어케어 검사 결과는 의료 진단이 아닙니다.
          모든 검사가 완료되어야 종합 점수가 확정됩니다.
        </p>
      </div>

      <section className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="grid gap-6 lg:grid-cols-[180px_1fr] lg:items-center">
          <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-full border-[10px] border-slate-100 text-center">
            <div>
              <p className="text-4xl font-bold text-yellow-500">
                {completedTests}
                <span className="text-lg text-slate-500">
                  /6
                </span>
              </p>

              <p className="mt-1 text-sm text-slate-500">
                검사 완료
              </p>
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-bold text-[#b85c3d]">
              {totalScore === null
                ? "종합 점수 미확정"
                : `종합 점수 ${totalScore}점`}
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              {totalScore === null
                ? `6개 검사를 모두 완료하면 종합 점수가 확정됩니다. 남은 ${
                    seniorTests.length - completedTests
                  }개 검사를 진행해 주세요.`
                : "모든 검사가 완료되었습니다. 검사 결과는 참고용으로 활용해 주세요."}
            </p>

            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all"
                style={{
                  width: `${
                    (completedTests /
                      Math.max(seniorTests.length, 1)) *
                    100
                  }%`,
                }}
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {seniorTests.map((test) => (
                <span
                  key={test.id}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                    test.status === "완료"
                      ? "border-green-200 bg-green-50 text-green-600"
                      : "border-slate-200 bg-slate-50 text-slate-500"
                  }`}
                >
                  {test.name}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#ead7c8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold text-slate-800">
              6개 검사 진행 현황
            </h2>

            <p className="mt-1 text-sm text-slate-400">
              건강 테스트 페이지에서 완료한 결과가 자동으로
              반영됩니다.
            </p>
          </div>

          {nextTest ? (
            <Link
              href={`/guardian/health-test?patientId=${patient.id}&test=${nextTest.id}`}
              className="w-fit whitespace-nowrap rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white"
            >
              다음 검사: {nextTest.name}
            </Link>
          ) : (
            <Link
              href={`/guardian/health-test?patientId=${patient.id}`}
              className="w-fit whitespace-nowrap rounded-xl border border-green-200 bg-green-50 px-4 py-2 text-sm font-semibold text-green-600"
            >
              검사 기록 보기
            </Link>
          )}
        </div>

        <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
          {seniorTests.map((test) => {
            const definition =
              getSeniorTestDefinition(test.id);

            return (
              <article
                key={test.id}
                className="rounded-2xl border border-[#ead7c8] bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl">
                        {definition?.icon ?? "●"}
                      </span>

                      <h3 className="font-bold text-slate-800">
                        {test.name}
                      </h3>
                    </div>

                    <p className="mt-2 text-xs text-slate-400">
                      {definition?.domain ?? "인지 기능"}
                    </p>
                  </div>

                  <span
                    className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                      test.status === "완료"
                        ? "border-green-200 bg-green-50 text-green-600"
                        : "border-slate-200 bg-slate-50 text-slate-500"
                    }`}
                  >
                    {test.status}
                  </span>
                </div>

                <div className="mt-4 rounded-xl bg-slate-50 px-3 py-3">
                  {test.score === null ? (
                    <p className="text-sm text-slate-500">
                      아직 수행하지 않음
                    </p>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-400">
                          최근 점수
                        </p>

                        <p className="mt-1 text-xl font-bold text-blue-600">
                          {test.score}점
                        </p>
                      </div>

                      {test.resultLabel && (
                        <ResultBadge
                          score={test.score}
                          label={test.resultLabel}
                        />
                      )}
                    </div>
                  )}
                </div>

                {test.completedAt && (
                  <p className="mt-3 text-xs text-slate-400">
                    완료일 {formatDateTime(test.completedAt)}
                  </p>
                )}

                <Link
                  href={`/guardian/health-test?patientId=${patient.id}&test=${test.id}`}
                  className={`mt-4 inline-flex rounded-lg px-4 py-2 text-sm font-semibold ${
                    test.status === "완료"
                      ? "border border-[#ddcdbd] bg-white text-slate-600"
                      : "bg-[#b85c3d] text-white"
                  }`}
                >
                  {test.status === "완료"
                    ? "다시 검사"
                    : "시작"}
                </Link>
              </article>
            );
          })}
        </div>
      </section>
    </section>
  );
}

function ScheduleViewButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold transition ${
        active
          ? "border-[#1f3b2d] text-[#1f3b2d]"
          : "border-transparent text-slate-600 hover:text-[#b85c3d]"
      }`}
    >
      {children}
    </button>
  );
}

function ScheduleSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="border-b border-[#ead7c8] px-5 py-4">
        <h2 className="font-bold text-slate-800">{title}</h2>
      </div>

      <div className="p-5">{children}</div>
    </section>
  );
}

function ListItems({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3 text-sm leading-6 text-slate-600">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#b85c3d]" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function QuickSummaryCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-[#fffaf6] p-4">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-2 font-bold text-slate-800">{value}</p>
    </div>
  );
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="grid gap-1 sm:grid-cols-[120px_1fr]">
      <span className="text-slate-400">{label}</span>
      <span className="font-medium text-slate-700">{value}</span>
    </div>
  );
}

function ResultBadge({
  score,
  label,
}: {
  score: number;
  label: string;
}) {
  const className =
    score >= 80
      ? "border-green-200 bg-green-50 text-green-600"
      : score >= 60
        ? "border-amber-200 bg-amber-50 text-amber-600"
        : "border-red-200 bg-red-50 text-red-600";

  return (
    <span
      className={`inline-flex rounded-md border px-2 py-1 text-xs font-semibold ${className}`}
    >
      {label}
    </span>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="py-12 text-center">
      <p className="text-5xl text-slate-200">▱</p>
      <p className="mt-4 text-sm text-slate-500">{message}</p>
    </div>
  );
}

function createEmptySeniorTests(): SeniorTest[] {
  return SENIOR_TEST_DEFINITIONS.map((test) => ({
    id: test.id,
    name: test.name,
    score: null,
    status: "미완료",
  }));
}

function getInitialTab(tab: string | null): PatientTab {
  if (tab === "memo") return "memo";
  if (tab === "care-records") return "care-records";
  if (tab === "ai-schedule") return "ai-schedule";
  if (tab === "info") return "info";
  if (tab === "senior-care") return "senior-care";
  return "timeline";
}

function getMapLinks(address: string) {
  const encodedAddress = encodeURIComponent(address);

  return {
    naver: `https://map.naver.com/p/search/${encodedAddress}`,
    kakao: `https://map.kakao.com/link/search/${encodedAddress}`,
    google: `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`,
  };
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
