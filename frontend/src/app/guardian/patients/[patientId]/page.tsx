"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";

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
  id: string;
  name: string;
  score: number | null;
  status: "미완료" | "완료";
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

const patients: Patient[] = [
  {
    id: "jin",
    name: "진OO",
    age: "69세",
    gender: "여자",
    condition: "중증 치매",
    diagnosis: "중증 치매",
    mobility: "wheelchair",
    diet: "soft",
    address: "경기도 성남시 중원구 대원로 106-202",
    relation: "배우자",
    caregiver: null,
    medications: [],
    emergencyContacts: [
      { name: "신OO", type: "primary", phone: "010-3333-3333" },
      { name: "신OO", type: "emergency", phone: "010-3333-3333" },
    ],
    timeline: [],
    aiSchedules: [],
    careRecords: [],
    memos: [],
    seniorTests: [
      { id: "go-no-go", name: "Go / No-Go", score: null, status: "미완료" },
      { id: "corsi", name: "Corsi 블록", score: null, status: "미완료" },
      {
        id: "trail-making",
        name: "Trail Making",
        score: null,
        status: "미완료",
      },
      {
        id: "shape-copy",
        name: "도형 따라 그리기",
        score: null,
        status: "미완료",
      },
      { id: "clock", name: "시계 그리기", score: null, status: "미완료" },
      { id: "maze", name: "미로 찾기", score: null, status: "미완료" },
    ],
  },
  {
    id: "park",
    name: "박OO",
    age: "68세",
    gender: "남자",
    condition: "정상",
    diagnosis: "무게",
    mobility: "independent",
    diet: "normal",
    address: "경기도 일산 요진 캐슬 101-1001",
    relation: "배우자",
    caregiver: {
      id: "caregiver-kwon",
      name: "권OO",
      phone: "010-1234-5678",
      wage: "시급 20,170원",
      status: "수락됨",
    },
    medications: [
      {
        id: "med-1",
        name: "루게릭 약",
        dose: "10",
        timing: ["아침", "저녁"],
        note: "언제 복용",
      },
    ],
    emergencyContacts: [
      { name: "신OO", type: "primary", phone: "010-3333-3333" },
      { name: "신OO", type: "emergency", phone: "010-3333-3333" },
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
          "최근 보호자 메모에서 식사량 감소와 배변 문제 가능성이 확인되어, 식사 관찰과 컨디션 체크를 강화한 주간 돌봄 계획이 생성되었습니다.",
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
    aiSchedules: [
      {
        version: "v3",
        status: "승인 대기",
        createdAt: "2026-06-01 12:27",
        summary:
          "최근 보호자 메모에서 식사량 감소와 배변 문제 가능성이 확인되어, 식사 관찰과 컨디션 체크를 강화한 주간 돌봄 계획입니다.",
        goals: [
          "식사량과 수분 섭취 여부를 매 방문마다 확인",
          "배변 여부를 보호자와 공유",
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
    ],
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
    seniorTests: [
      { id: "go-no-go", name: "Go / No-Go", score: null, status: "미완료" },
      { id: "corsi", name: "Corsi 블록", score: null, status: "미완료" },
      {
        id: "trail-making",
        name: "Trail Making",
        score: null,
        status: "미완료",
      },
      {
        id: "shape-copy",
        name: "도형 따라 그리기",
        score: null,
        status: "미완료",
      },
      { id: "clock", name: "시계 그리기", score: null, status: "미완료" },
      { id: "maze", name: "미로 찾기", score: null, status: "미완료" },
    ],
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

const memoCategories: MemoCategory[] = ["일반", "요청", "질문", "관찰", "중요"];

function getMapLinks(address: string) {
  const encodedAddress = encodeURIComponent(address);

  return {
    naver: `https://map.naver.com/p/search/${encodedAddress}`,
    kakao: `https://map.kakao.com/link/search/${encodedAddress}`,
    google: `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`,
  };
}

export default function GuardianPatientDetailPage() {
  const params = useParams<{ patientId: string }>();
  const searchParams = useSearchParams();

  const patient = patients.find((item) => item.id === params.patientId);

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
                    현재 mock data에 등록되지 않은 환자입니다.
                    </p>
                  </section>
            </>
        );
    }

  const initialTab = getInitialTab(searchParams.get("tab"));

  const [activeTab, setActiveTab] = useState<PatientTab>(initialTab);
  const [memoCategory, setMemoCategory] = useState<MemoCategory>("일반");

  const completedTests = patient.seniorTests.filter(
    (test) => test.score !== null
  );

  const nextTest = patient.seniorTests.find((test) => test.score === null);

  const totalScore =
    completedTests.length === patient.seniorTests.length
      ? completedTests.reduce((sum, test) => sum + Number(test.score), 0)
      : null;

  const mapLinks = getMapLinks(patient.address);

  return (
    <>
      <div className="mb-5">
        <Link
          href="/guardian/patients"
          className="text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
        >
          ← 대시보드로
        </Link>
      </div>

      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-5">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-50 text-2xl font-bold text-blue-500">
              {patient.name[0]}
            </div>

            <div>
              <h1 className="text-3xl font-bold">{patient.name}</h1>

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
              className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
            >
              ▣ AI 케어 스케줄 생성
            </Link>

            <Link
              href="/guardian/ai-schedule"
              className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
            >
              ▣ 스케줄 관리
            </Link>
          </div>
        </div>
      </header>

      <section className="mb-5 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="border-b border-[#ead7c8] px-5 py-4">
            <h2 className="font-bold">담당 간병인</h2>
          </div>

          <div className="p-5">
            {patient.caregiver ? (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-500 text-xl font-bold text-white">
                    ♙
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold">{patient.caregiver.name}</p>

                      <span className="rounded-md border border-green-200 bg-green-50 px-2 py-1 text-xs font-semibold text-green-600">
                        {patient.caregiver.status}
                      </span>
                    </div>

                    <p className="mt-1 text-sm text-slate-500">
                      {patient.caregiver.wage}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <a
                    href={`tel:${patient.caregiver.phone}`}
                    className="rounded-xl border border-[#ead7c8] bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:text-[#b85c3d]"
                  >
                    전화
                  </a>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center">
                <p className="text-5xl text-slate-200">▱</p>

                <p className="mt-4 text-sm text-slate-500">
                  배정된 간병인이 없습니다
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
            <h2 className="font-bold">거주지 주소</h2>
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
          <div className="flex items-center justify-between">
            <h2 className="font-bold">💡 케어 이어받기 - 빠른 파악</h2>
            <p className="text-sm text-slate-400">
              새로 배정된 간병인을 위한 요약
            </p>
          </div>
        </section>
      )}

      <nav className="mb-5 flex flex-wrap gap-2 border-b border-[#d9cabb]">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`border-b-2 px-3 py-3 text-sm font-semibold transition ${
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

      {activeTab === "ai-schedule" && <AiScheduleTab patient={patient} />}

      {activeTab === "info" && <InfoTab patient={patient} />}

      {activeTab === "care-records" && <CareRecordsTab patient={patient} />}

      {activeTab === "memo" && (
        <MemoTab
          patient={patient}
          memoCategory={memoCategory}
          setMemoCategory={setMemoCategory}
        />
      )}

      {activeTab === "senior-care" && (
        <SeniorCareTab
          patient={patient}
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

function getInitialTab(tab: string | null): PatientTab {
  if (tab === "memo") return "memo";
  if (tab === "care-records") return "care-records";
  if (tab === "ai-schedule") return "ai-schedule";
  if (tab === "info") return "info";
  if (tab === "senior-care") return "senior-care";

  return "timeline";
}

function TimelineTab({ patient }: { patient: Patient }) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-3">
        <h2 className="text-sm font-bold">케어 히스토리 타임라인</h2>

        <div className="flex gap-2 text-xs">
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
          <EmptyState message="아직 기록된 케어 이력이 없습니다. AI 스케줄을 생성하고 케어를 시작하면 타임라인에 쌓입니다." />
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
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs text-slate-500">
                      {item.date} · {item.time}
                    </p>

                    <h3 className="mt-1 text-sm font-bold">{item.title}</h3>
                  </div>

                  {item.status && (
                    <span className="h-fit w-fit rounded-md border border-yellow-300 bg-yellow-50 px-2 py-1 text-xs font-semibold text-yellow-700">
                      {item.status}
                    </span>
                  )}
                </div>

                <p className="mt-2 text-xs leading-5 text-slate-600">
                  {item.content}
                </p>

                {item.type === "ai" && (
                  <button className="mt-2 text-xs font-semibold text-purple-600">
                    상세 보기 →
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function AiScheduleTab({ patient }: { patient: Patient }) {
  const [selectedVersion, setSelectedVersion] = useState(
    patient.aiSchedules[0]?.version ?? ""
  );

  const [selectedView, setSelectedView] = useState<AiScheduleView>("vip");

  const selectedSchedule =
    patient.aiSchedules.find(
      (schedule) => schedule.version === selectedVersion
    ) ?? patient.aiSchedules[0];

  return (
    <section className="grid gap-5 xl:grid-cols-[0.45fr_1.55fr]">
      <div className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold">생성 히스토리</h2>
        </div>

        <div>
          {patient.aiSchedules.length === 0 ? (
            <div className="p-5">
              <EmptyState message="아직 생성된 AI 스케줄이 없습니다." />
            </div>
          ) : (
            patient.aiSchedules.map((schedule) => (
              <button
                key={schedule.version}
                type="button"
                onClick={() => setSelectedVersion(schedule.version)}
                className={`block w-full border-b border-[#f0e2d6] px-5 py-4 text-left transition hover:bg-[#fffaf6] ${
                  selectedSchedule?.version === schedule.version
                    ? "bg-blue-50"
                    : "bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className="font-bold">{schedule.version}</p>

                  <span
                    className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                      schedule.status === "완료"
                        ? "border-green-300 bg-green-50 text-green-600"
                        : "border-yellow-300 bg-yellow-50 text-yellow-700"
                    }`}
                  >
                    {schedule.status}
                  </span>
                </div>

                <p className="mt-2 text-sm text-slate-500">
                  생성 {schedule.createdAt}
                </p>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#ead7c8] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="font-bold">선택한 버전: </span>

            {selectedSchedule ? (
              <>
                <span className="rounded-md border border-yellow-300 bg-yellow-50 px-2 py-1 text-sm font-semibold text-yellow-700">
                  {selectedSchedule.version} · {selectedSchedule.status}
                </span>

                <span className="ml-3 text-sm text-slate-500">
                  {selectedSchedule.createdAt}
                </span>
              </>
            ) : (
              <span className="text-sm text-slate-500">없음</span>
            )}
          </div>

          <Link
            href={`/guardian/ai-schedule?patientId=${patient.id}`}
            className="rounded-xl bg-[#b85c3d] px-4 py-2 text-center text-sm font-semibold text-white"
          >
            AI 케어 스케줄 생성
          </Link>
        </div>

        <div className="p-5">
          {selectedSchedule ? (
            <>
              <div className="mb-5 rounded-2xl bg-purple-50 p-4">
                <p className="text-sm font-bold text-purple-800">
                  {selectedSchedule.version} 요약
                </p>

                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {selectedSchedule.summary}
                </p>
              </div>

              <div className="mb-5 flex flex-wrap gap-4 border-b border-[#ead7c8]">
                <button
                  type="button"
                  onClick={() => setSelectedView("vip")}
                  className={`border-b-2 px-2 py-3 text-sm font-semibold transition ${
                    selectedView === "vip"
                      ? "border-[#1f3b2d] text-[#1f3b2d]"
                      : "border-transparent text-slate-600 hover:text-[#b85c3d]"
                  }`}
                >
                  VIP 돌봄 계획서
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedView("weekly")}
                  className={`border-b-2 px-2 py-3 text-sm font-semibold transition ${
                    selectedView === "weekly"
                      ? "border-[#1f3b2d] text-[#1f3b2d]"
                      : "border-transparent text-slate-600 hover:text-[#b85c3d]"
                  }`}
                >
                  주간 상세 스케줄
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedView("today")}
                  className={`border-b-2 px-2 py-3 text-sm font-semibold transition ${
                    selectedView === "today"
                      ? "border-[#1f3b2d] text-[#1f3b2d]"
                      : "border-transparent text-slate-600 hover:text-[#b85c3d]"
                  }`}
                >
                  오늘 계획
                </button>
              </div>

              {selectedView === "vip" && (
                <div className="grid gap-4 lg:grid-cols-3">
                  <div className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
                    <h3 className="font-bold">돌봄 목표</h3>

                    <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                      {selectedSchedule.goals.map((goal) => (
                        <li key={goal}>· {goal}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
                    <h3 className="font-bold">권장 일정</h3>

                    <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                      {selectedSchedule.recommendedSchedule.map((item) => (
                        <li key={item}>· {item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
                    <h3 className="font-bold">주의사항</h3>

                    <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                      {selectedSchedule.cautions.map((caution) => (
                        <li key={caution}>· {caution}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {selectedView === "weekly" && (
                <div className="overflow-x-auto rounded-2xl border border-[#ead7c8]">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="bg-[#fffaf6] text-slate-600">
                      <tr>
                        <th className="px-4 py-3 font-semibold">요일</th>
                        <th className="px-4 py-3 font-semibold">오전</th>
                        <th className="px-4 py-3 font-semibold">오후</th>
                        <th className="px-4 py-3 font-semibold">저녁</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#f0e2d6]">
                      {selectedSchedule.weeklySchedule.map((item) => (
                        <tr key={item.day} className="bg-white">
                          <td className="px-4 py-4 font-bold text-[#b85c3d]">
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
              )}

              {selectedView === "today" && (
                <div className="space-y-3">
                  {selectedSchedule.todayPlan.map((item) => (
                    <article
                      key={`${item.time}-${item.title}`}
                      className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <p className="text-sm font-bold text-[#b85c3d]">
                            {item.time}
                          </p>

                          <h3 className="mt-1 font-bold">{item.title}</h3>

                          <p className="mt-2 text-sm leading-6 text-slate-600">
                            {item.detail}
                          </p>
                        </div>

                        <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600">
                          오늘 계획
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              <div className="mt-5 rounded-2xl border border-[#ead7c8] bg-white p-4">
                <h3 className="font-bold">버전별 진행 내역</h3>

                <p className="mt-2 text-sm leading-6 text-slate-600">
                  이 영역은 나중에 AI API와 DB가 연결되면 선택한 버전의 상세
                  계획, 승인 상태, 보호자 피드백, 간병인 수행 기록을 표시하도록
                  교체하면 된다.
                </p>
              </div>
            </>
          ) : (
            <EmptyState message="AI 스케줄을 생성하면 버전별 계획이 표시됩니다." />
          )}
        </div>
      </div>
    </section>
  );
}

function InfoTab({ patient }: { patient: Patient }) {
  return (
    <section className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
      <div className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold">기본 정보</h2>
        </div>

        <div className="space-y-4 p-5 text-sm text-slate-700">
          <p>성별/나이 : {patient.gender} · {patient.age}</p>
          <p>인지 상태 : {patient.condition}</p>
          <p>이동 형태 : {patient.mobility}</p>
          <p>식이 : {patient.diet}</p>
          <p>주소 : {patient.address}</p>

          <p>진단</p>

          <span className="inline-flex rounded-md border border-blue-200 bg-blue-50 px-3 py-1 text-blue-600">
            {patient.diagnosis}
          </span>
        </div>
      </div>

      <div className="space-y-5">
        <div className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
            <h2 className="font-bold">복약 정보</h2>

            <button className="rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white">
              + 복약 추가
            </button>
          </div>

          <div className="p-5">
            {patient.medications.length === 0 ? (
              <EmptyState message="등록된 복약 정보가 없습니다." />
            ) : (
              patient.medications.map((med) => (
                <div key={med.id} className="rounded-2xl bg-slate-50 p-4">
                  <div className="flex justify-between">
                    <p className="font-bold">
                      {med.name}

                      <span className="ml-2 rounded-md bg-blue-50 px-2 py-1 text-sm text-blue-600">
                        {med.dose}
                      </span>
                    </p>

                    <div className="flex gap-3">
                      <button>✎</button>
                      <button className="text-red-500">▢</button>
                    </div>
                  </div>

                  <p className="mt-3 text-sm text-slate-500">{med.note}</p>

                  <div className="mt-3 flex gap-2">
                    {med.timing.map((time) => (
                      <span
                        key={time}
                        className="rounded-full border border-yellow-300 bg-yellow-50 px-3 py-1 text-sm text-yellow-700"
                      >
                        {time}
                      </span>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="border-b border-[#ead7c8] px-5 py-4">
            <h2 className="font-bold">비상 연락처</h2>
          </div>

          <div className="space-y-3 p-5 text-sm">
            {patient.emergencyContacts.map((contact) => (
              <div key={contact.type} className="flex justify-between">
                <span>
                  {contact.name} ({contact.type})
                </span>

                <span>☎ {contact.phone}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function CareRecordsTab({ patient }: { patient: Patient }) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
        <h2 className="font-bold">간병인 기록</h2>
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
                <div className="flex justify-between">
                  <p className="font-bold">{record.caregiverName}</p>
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
  patient,
  memoCategory,
  setMemoCategory,
}: {
  patient: Patient;
  memoCategory: MemoCategory;
  setMemoCategory: (category: MemoCategory) => void;
}) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-bold">공유 메모</h2>

        <p className="text-sm text-slate-400">보호자 ↔ 간병인 실시간 공유</p>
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
        placeholder="간병인에게 전달할 내용을 남겨주세요. 예: 오늘은 컨디션이 안 좋아요."
        className="h-28 w-full rounded-xl border border-[#ead7c8] bg-white p-4 text-sm outline-none focus:border-[#b85c3d]"
      />

      <div className="mt-3 flex justify-end">
        <button className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white">
          공유하기
        </button>
      </div>

      <div className="mt-6 space-y-4">
        {patient.memos.map((memo) => (
          <article key={memo.id} className="rounded-2xl bg-slate-50 p-4">
            <div className="flex justify-between">
              <p className="font-bold">
                {memo.author}

                <span className="ml-2 rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-xs text-purple-600">
                  {memo.role}
                </span>

                <span className="ml-2 rounded-md border border-green-200 bg-green-50 px-2 py-1 text-xs text-green-600">
                  {memo.category}
                </span>
              </p>

              <p className="text-sm text-slate-400">{memo.createdAt}</p>
            </div>

            <p className="mt-2 text-sm text-slate-700">{memo.content}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function SeniorCareTab({
  patient,
  completedTests,
  totalScore,
  nextTest,
}: {
  patient: Patient;
  completedTests: number;
  totalScore: number | null;
  nextTest: SeniorTest | undefined;
}) {
  return (
    <section className="space-y-5">
      <div className="rounded-3xl bg-[#738178] p-6 text-white">
        <p className="font-bold">참고용 데이터입니다</p>

        <p className="mt-3 text-sm">
          시니어케어 검사 결과는 의료 진단이 아닙니다. 모든 검사가 완료되어야
          종합 점수가 확정됩니다.
        </p>
      </div>

      <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="grid gap-5 lg:grid-cols-[0.35fr_1fr] lg:items-center">
          <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-full border-[10px] border-slate-100 text-center">
            <div>
              <p className="text-4xl font-bold text-yellow-500">
                {totalScore ?? 0}
                <span className="text-lg text-slate-500">/6</span>
              </p>

              <p className="text-sm text-slate-500">검사 완료</p>
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-bold text-[#b85c3d]">
              {totalScore === null
                ? "종합 점수 미확정"
                : `종합 점수 ${totalScore}점`}
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              6개 검사를 모두 완료하면 정확한 종합 점수와 등급이 확정됩니다.
              남은 {6 - completedTests}개 검사를 진행해주세요.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {patient.seniorTests.map((test) => (
                <span
                  key={test.id}
                  className="rounded-full bg-[#b85c3d] px-3 py-1 text-sm font-semibold text-white"
                >
                  {test.name}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold">6개 검사 진행 현황</h2>

          {nextTest && (
            <Link
              href={`/guardian/health-test?patientId=${patient.id}&test=${nextTest.id}`}
              className="rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white"
            >
              다음 검사: {nextTest.name}
            </Link>
          )}
        </div>

        <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
          {patient.seniorTests.map((test) => (
            <article
              key={test.id}
              className="rounded-2xl border border-[#ead7c8] bg-white p-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold">{test.name}</h3>

                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-500">
                  {test.status}
                </span>
              </div>

              <p className="mt-4 text-sm text-slate-500">
                {test.score === null ? "아직 수행하지 않음" : `${test.score}점`}
              </p>

              <Link
                href={`/guardian/health-test?patientId=${patient.id}&test=${test.id}`}
                className="mt-4 inline-flex rounded-lg bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white"
              >
                시작
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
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