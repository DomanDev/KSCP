"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

type AssignmentStatus = "요청" | "취소" | "수락" | "진행";

type Patient = {
  id: string;
  name: string;
  age: string;
  gender: string;
  condition: string;
  address: string;
};

type Caregiver = {
  id: string;
  name: string;
  age: string;
  gender: string;
  phone: string;
  experience: string;
  introduction: string;
  services: string[];
  regions: string[];
  languages: string[];
  hourlyWage: number;
  rating: number;
  reviewCount: number;
  available: boolean;
  certifications: string[];
  preferredWorkType: string[];
  recentReview: string;
  availability: {
    day: string;
    hours: number[];
  }[];
};

type Assignment = {
  id: string;
  patientId: string;
  caregiverId: string;
  hourlyWage: number;
  status: AssignmentStatus;
  memo: string;
  requestedAt: string;
};

const weekDays = ["월", "화", "수", "목", "금", "토", "일"];

const hours = [
  6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23,
];

const patients: Patient[] = [
  {
    id: "jin",
    name: "진OO",
    age: "69세",
    gender: "여자",
    condition: "중증 치매",
    address: "경기도 성남시 중원구 대원로 106-202",
  },
  {
    id: "park",
    name: "박OO",
    age: "68세",
    gender: "남자",
    condition: "정상",
    address: "경기도 일산 요진 캐슬 101-1001",
  },
  {
    id: "kim",
    name: "김OO",
    age: "85세",
    gender: "남자",
    condition: "경도 치매",
    address: "서울특별시 노원구 힐스테이트 8동 777호",
  },
  {
    id: "hwang",
    name: "황OO",
    age: "83세",
    gender: "남자",
    condition: "중증 치매",
    address: "서울특별시 동대문구 자이 3동 714호",
  },
];

const caregivers: Caregiver[] = [
  {
    id: "caregiver-kang",
    name: "강기훈",
    age: "58세",
    gender: "남자",
    phone: "010-1111-2222",
    experience: "1년",
    introduction:
      "1년 경력의 전문 요양보호사입니다. 비의료 돌봄 서비스를 정성껏 제공합니다.",
    services: ["신체", "수면", "이동", "가사", "안전", "운동"],
    regions: ["강서구", "성동구", "송파구", "노원구"],
    languages: ["한국어", "영어"],
    hourlyWage: 24031,
    rating: 4.9,
    reviewCount: 8,
    available: true,
    certifications: ["요양보호사", "치매전문교육", "응급상황 대응교육"],
    preferredWorkType: ["평일 오전", "평일 오후", "전일"],
    recentReview: "시간 약속을 잘 지키고 이동 보조가 안정적이었습니다.",
    availability: createAvailability([9, 10, 11, 12, 13, 14, 15, 16, 17]),
  },
  {
    id: "caregiver-kwon",
    name: "권수진",
    age: "54세",
    gender: "여자",
    phone: "010-1234-5678",
    experience: "10년",
    introduction:
      "복약 알림, 인지 활동, 운동 보조를 중심으로 꼼꼼하게 기록하는 편입니다.",
    services: ["운동", "복약", "이동", "인지"],
    regions: ["마포구", "동대문구"],
    languages: ["한국어"],
    hourlyWage: 20170,
    rating: 4.7,
    reviewCount: 32,
    available: true,
    certifications: ["요양보호사", "인지활동 지도"],
    preferredWorkType: ["방문형", "오전"],
    recentReview: "메모 공유가 빠르고 보호자와 소통이 좋았습니다.",
    availability: createAvailability([7, 8, 9, 10, 11]),
  },
  {
    id: "caregiver-kim",
    name: "김성민",
    age: "61세",
    gender: "남자",
    phone: "010-2222-3333",
    experience: "6년",
    introduction:
      "야간 돌봄과 안전 확인 경험이 있으며, 수면 패턴 관찰과 생활 보조를 담당했습니다.",
    services: ["수면", "안전", "신체", "가사"],
    regions: ["성동구", "양천구", "서초구", "마포구"],
    languages: ["한국어"],
    hourlyWage: 23730,
    rating: 4.1,
    reviewCount: 56,
    available: true,
    certifications: ["요양보호사", "야간 돌봄 경험"],
    preferredWorkType: ["야간형", "입주형"],
    recentReview: "야간에 자주 깨시는 어르신 케어를 차분하게 진행했습니다.",
    availability: createAvailability([18, 19, 20, 21, 22, 23]),
  },
  {
    id: "caregiver-seo",
    name: "서영수",
    age: "49세",
    gender: "여자",
    phone: "010-3333-4444",
    experience: "7년",
    introduction:
      "가사 보조, 정서 지원, 복약 알림을 안정적으로 수행합니다.",
    services: ["가사", "복약", "이동", "정서", "안전"],
    regions: ["양천구", "영등포구", "성북구"],
    languages: ["한국어"],
    hourlyWage: 22267,
    rating: 4.0,
    reviewCount: 5,
    available: true,
    certifications: ["요양보호사", "가사 지원 경력"],
    preferredWorkType: ["방문형", "오후"],
    recentReview: "어르신 말벗과 식사 준비를 잘 도와주셨습니다.",
    availability: createAvailability([13, 14, 15, 16, 17, 18]),
  },
  {
    id: "caregiver-shin",
    name: "신복순",
    age: "63세",
    gender: "여자",
    phone: "010-4444-5555",
    experience: "12년",
    introduction:
      "치매 어르신 케어 경험이 많고, 반복 질문이나 불안 증상에 차분하게 대응합니다.",
    services: ["이동", "가사", "안전", "인지"],
    regions: ["성동구", "마포구", "강동구", "강서구"],
    languages: ["한국어"],
    hourlyWage: 23050,
    rating: 4.6,
    reviewCount: 58,
    available: true,
    certifications: ["요양보호사", "치매전문교육", "인지활동 지원"],
    preferredWorkType: ["방문형", "입주형"],
    recentReview: "치매 어르신과 대화할 때 매우 침착하고 안정적이었습니다.",
    availability: createAvailability([8, 9, 10, 11, 12, 13, 14]),
  },
];

const initialAssignments: Assignment[] = [
  {
    id: "assign-1",
    patientId: "jin",
    caregiverId: "caregiver-yoon",
    hourlyWage: 20000,
    status: "취소",
    memo: "",
    requestedAt: "2026-06-03 09:10",
  },
  {
    id: "assign-2",
    patientId: "park",
    caregiverId: "caregiver-kwon",
    hourlyWage: 20170,
    status: "수락",
    memo: "",
    requestedAt: "2026-06-03 09:30",
  },
  {
    id: "assign-3",
    patientId: "park",
    caregiverId: "caregiver-kang",
    hourlyWage: 25000,
    status: "취소",
    memo: "",
    requestedAt: "2026-06-03 10:05",
  },
  {
    id: "assign-4",
    patientId: "kim",
    caregiverId: "caregiver-seo",
    hourlyWage: 18992,
    status: "진행",
    memo: "오전 방문 (9시~13시)",
    requestedAt: "2026-06-03 10:30",
  },
  {
    id: "assign-5",
    patientId: "hwang",
    caregiverId: "caregiver-kwon",
    hourlyWage: 19345,
    status: "진행",
    memo: "이른 오전 방문 (7시~11시)",
    requestedAt: "2026-06-03 11:00",
  },
];

const serviceBadgeStyle: Record<string, string> = {
  신체: "border-pink-200 bg-pink-50 text-pink-600",
  수면: "border-purple-200 bg-purple-50 text-purple-600",
  이동: "border-orange-200 bg-orange-50 text-orange-600",
  가사: "border-blue-200 bg-blue-50 text-blue-600",
  안전: "border-sky-200 bg-sky-50 text-sky-600",
  운동: "border-lime-200 bg-lime-50 text-lime-600",
  복약: "border-indigo-200 bg-indigo-50 text-indigo-600",
  인지: "border-teal-200 bg-teal-50 text-teal-600",
  정서: "border-green-200 bg-green-50 text-green-600",
};

const statusOptions: AssignmentStatus[] = ["요청", "취소", "수락", "진행"];

export default function GuardianCaregiversPage() {
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [selectedCaregiverId, setSelectedCaregiverId] = useState("");
  const [detailCaregiverId, setDetailCaregiverId] = useState("");
  const [hourlyWage, setHourlyWage] = useState("");
  const [memo, setMemo] = useState("");
  const [assignments, setAssignments] =
    useState<Assignment[]>(initialAssignments);

  const selectedPatient = patients.find(
    (patient) => patient.id === selectedPatientId
  );

  const selectedCaregiver = caregivers.find(
    (caregiver) => caregiver.id === selectedCaregiverId
  );

  const detailCaregiver = caregivers.find(
    (caregiver) => caregiver.id === detailCaregiverId
  );

  const canAssign =
    Boolean(selectedPatientId) &&
    Boolean(selectedCaregiverId) &&
    Number(hourlyWage.replace(/,/g, "")) > 0;

  const sortedAssignments = useMemo(() => {
    return [...assignments].sort((a, b) =>
      b.requestedAt.localeCompare(a.requestedAt)
    );
  }, [assignments]);

  const handleSelectCaregiver = (caregiver: Caregiver) => {
    setSelectedCaregiverId(caregiver.id);
    setDetailCaregiverId(caregiver.id);
    setHourlyWage(formatNumber(caregiver.hourlyWage));
  };

  const handleOpenCaregiverDetail = (caregiver: Caregiver) => {
    setDetailCaregiverId(caregiver.id);
  };

  const handleCloseCaregiverDetail = () => {
    setDetailCaregiverId("");
  };

  const handleHourlyWageChange = (value: string) => {
    const onlyNumbers = value.replace(/\D/g, "").slice(0, 8);
    setHourlyWage(formatNumber(Number(onlyNumbers)));
  };

  const handleAssign = () => {
    if (!canAssign || !selectedPatient || !selectedCaregiver) return;

    const wage = Number(hourlyWage.replace(/,/g, ""));

    const newAssignment: Assignment = {
      id: `assign-${Date.now()}`,
      patientId: selectedPatient.id,
      caregiverId: selectedCaregiver.id,
      hourlyWage: wage,
      status: "요청",
      memo,
      requestedAt: formatDateTime(new Date()),
    };

    setAssignments((prev) => [newAssignment, ...prev]);
    setMemo("");
  };

  const handleStatusChange = (
    assignmentId: string,
    nextStatus: AssignmentStatus
  ) => {
    setAssignments((prev) =>
      prev.map((assignment) =>
        assignment.id === assignmentId
          ? {
              ...assignment,
              status: nextStatus,
            }
          : assignment
      )
    );
  };

  return (
    <>
      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl text-[#b85c3d]">♡</span>
              <h1 className="text-2xl font-bold text-blue-900">간병인 배정</h1>
            </div>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              환자와 간병인을 선택하고 시급을 입력해 배정 요청을 생성합니다.
              간병인 이름을 클릭하면 우측 상세 패널이 열립니다.
            </p>
          </div>

          <Link
            href="/guardian/patients"
            className="w-fit whitespace-nowrap rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
          >
            환자 관리로 이동
          </Link>
        </div>
      </header>

      <section className="mb-5 rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold">간병인 배정</h2>
        </div>

        <div className="p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(160px,180px)_110px]">
            <SelectBox
              value={selectedPatientId}
              onChange={setSelectedPatientId}
              placeholder="환자 선택"
              options={patients.map((patient) => ({
                value: patient.id,
                label: `${patient.name} · ${patient.age} · ${patient.condition}`,
              }))}
            />

            <SelectBox
              value={selectedCaregiverId}
              onChange={(value) => {
                setSelectedCaregiverId(value);
                setDetailCaregiverId(value);

                const caregiver = caregivers.find((item) => item.id === value);
                if (caregiver) {
                  setHourlyWage(formatNumber(caregiver.hourlyWage));
                }
              }}
              placeholder="간병인 선택"
              options={caregivers.map((caregiver) => ({
                value: caregiver.id,
                label: `${caregiver.name} · ${formatNumber(
                  caregiver.hourlyWage
                )}원`,
              }))}
            />

            <input
              value={hourlyWage}
              onChange={(event) => handleHourlyWageChange(event.target.value)}
              placeholder="시급(원)"
              className="min-w-0 rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
            />

            <button
              type="button"
              onClick={handleAssign}
              disabled={!canAssign}
              className={`min-h-[52px] min-w-[110px] whitespace-nowrap rounded-xl px-5 py-3 text-sm font-semibold transition ${
                canAssign
                  ? "bg-[#b85c3d] text-white hover:bg-[#a64f34]"
                  : "cursor-not-allowed bg-slate-200 text-slate-400"
              }`}
            >
              배정
            </button>
          </div>

          <div className="mt-3">
            <input
              value={memo}
              onChange={(event) => setMemo(event.target.value)}
              placeholder="메모 입력 예: 오전 방문 가능, 주 3회 요청, 식사 보조 중심"
              className="w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
            />
          </div>
        </div>
      </section>

      <section className="mb-5 rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] px-5 py-4">
          <h2 className="font-bold">사용 가능한 간병인</h2>
        </div>

        <div className="overflow-x-auto p-5">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="w-[140px] px-4 py-3 font-semibold">이름</th>
                <th className="px-4 py-3 font-semibold">서비스</th>
                <th className="px-4 py-3 font-semibold">지역</th>
                <th className="w-[130px] px-4 py-3 font-semibold">시급</th>
                <th className="w-[160px] px-4 py-3 font-semibold">평점</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#f0e2d6]">
              {caregivers.map((caregiver) => {
                const isSelected = selectedCaregiverId === caregiver.id;

                return (
                  <tr
                    key={caregiver.id}
                    className={isSelected ? "bg-blue-50" : "bg-white"}
                  >
                    <td className="px-4 py-4">
                      <button
                        type="button"
                        onClick={() => handleOpenCaregiverDetail(caregiver)}
                        className="font-semibold text-slate-800 underline-offset-4 transition hover:text-[#b85c3d] hover:underline"
                      >
                        {caregiver.name}
                      </button>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-1.5">
                        {caregiver.services.map((service) => (
                          <span
                            key={service}
                            className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                              serviceBadgeStyle[service] ??
                              "border-slate-200 bg-slate-50 text-slate-600"
                            }`}
                          >
                            {serviceIcon(service)} {service}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {caregiver.regions.join(", ")}
                    </td>

                    <td className="px-4 py-4 font-semibold text-slate-700">
                      {formatNumber(caregiver.hourlyWage)}원
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <span className="text-yellow-400">
                          {renderStars(caregiver.rating)}
                        </span>
                        <span className="text-slate-400">
                          ({caregiver.reviewCount})
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end border-t border-[#ead7c8] px-5 py-4">
          <div className="flex items-center gap-3 text-sm text-slate-500">
            <button className="rounded-full border border-[#1f3b2d] px-2 py-1 font-bold text-[#1f3b2d]">
              1
            </button>
            <button>2</button>
            <button>3</button>
            <button>›</button>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#ead7c8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold">배정 현황</h2>
            <p className="mt-1 text-sm text-slate-400">
              상태는 요청, 취소, 수락, 진행 중 하나로 관리합니다.
            </p>
          </div>

          <div className="rounded-xl bg-[#fffaf6] px-4 py-2 text-sm text-slate-600">
            총 {assignments.length}건
          </div>
        </div>

        <div className="overflow-x-auto p-5">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">환자</th>
                <th className="px-4 py-3 font-semibold">간병인</th>
                <th className="px-4 py-3 font-semibold">상태</th>
                <th className="px-4 py-3 font-semibold">시급</th>
                <th className="px-4 py-3 font-semibold">메모</th>
                <th className="px-4 py-3 font-semibold">요청일</th>
                <th className="px-4 py-3 font-semibold">상태 변경</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#f0e2d6]">
              {sortedAssignments.map((assignment) => {
                const patient = patients.find(
                  (item) => item.id === assignment.patientId
                );
                const caregiver = caregivers.find(
                  (item) => item.id === assignment.caregiverId
                );

                return (
                  <tr key={assignment.id} className="bg-white">
                    <td className="px-4 py-4 font-semibold text-slate-800">
                      {patient?.name ?? "알 수 없음"}
                    </td>

                    <td className="px-4 py-4">
                      {caregiver ? (
                        <button
                          type="button"
                          onClick={() => handleOpenCaregiverDetail(caregiver)}
                          className="text-slate-700 underline-offset-4 transition hover:text-[#b85c3d] hover:underline"
                        >
                          {caregiver.name}
                        </button>
                      ) : (
                        <span className="text-slate-700">
                          {getUnknownCaregiverName(assignment.caregiverId)}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-4">
                      <StatusBadge status={assignment.status} />
                    </td>

                    <td className="px-4 py-4 font-semibold text-slate-700">
                      {formatNumber(assignment.hourlyWage)}원
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {assignment.memo || "-"}
                    </td>

                    <td className="px-4 py-4 text-slate-500">
                      {assignment.requestedAt}
                    </td>

                    <td className="px-4 py-4">
                      <select
                        value={assignment.status}
                        onChange={(event) =>
                          handleStatusChange(
                            assignment.id,
                            event.target.value as AssignmentStatus
                          )
                        }
                        className="rounded-lg border border-[#ddcdbd] bg-white px-3 py-2 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
                      >
                        {statusOptions.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {detailCaregiver && (
        <CaregiverDetailDrawer
          caregiver={detailCaregiver}
          selectedCaregiverId={selectedCaregiverId}
          onClose={handleCloseCaregiverDetail}
          onSelect={handleSelectCaregiver}
        />
      )}
    </>
  );
}

function CaregiverDetailDrawer({
  caregiver,
  selectedCaregiverId,
  onClose,
  onSelect,
}: {
  caregiver: Caregiver;
  selectedCaregiverId: string;
  onClose: () => void;
  onSelect: (caregiver: Caregiver) => void;
}) {
  const [activeTab, setActiveTab] = useState<"profile" | "assignment">(
    "profile"
  );
  const isSelected = selectedCaregiverId === caregiver.id;

  return (
    <div className="fixed inset-0 z-50 bg-black/45">
      <button
        type="button"
        aria-label="닫기"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <aside className="absolute right-0 top-0 flex h-full w-full max-w-[620px] flex-col bg-white shadow-2xl">
        <header className="flex h-12 shrink-0 items-center justify-end border-b border-[#ead7c8] px-5">
          <button
            type="button"
            onClick={onClose}
            className="text-2xl text-slate-400 transition hover:text-slate-700"
            aria-label="상세 닫기"
          >
            ×
          </button>
        </header>

        <div className="shrink-0 bg-emerald-50 px-6 py-6">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-3xl text-white">
              ♙
            </div>

            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                {caregiver.name}
              </h2>

              <div className="mt-2 flex items-center gap-2 text-sm">
                <span className="text-yellow-400">
                  {renderStars(caregiver.rating)}
                </span>
                <span className="font-semibold text-slate-700">
                  {caregiver.rating.toFixed(1)}
                </span>
                <span className="text-slate-500">
                  ({caregiver.reviewCount})
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-3">
            <StatBox
              label="기본 시급(원)"
              value={`${formatNumber(caregiver.hourlyWage)}원`}
            />
            <StatBox label="서비스 수" value={`${caregiver.services.length}`} />
            <StatBox label="리뷰 수" value={`${caregiver.reviewCount}`} />
          </div>
        </div>

        <nav className="flex shrink-0 gap-6 border-b border-[#ead7c8] px-6">
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={`border-b-2 py-4 text-sm font-bold transition ${
              activeTab === "profile"
                ? "border-[#1f3b2d] text-[#1f3b2d]"
                : "border-transparent text-slate-500 hover:text-[#b85c3d]"
            }`}
          >
            프로필
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("assignment")}
            className={`border-b-2 py-4 text-sm font-bold transition ${
              activeTab === "assignment"
                ? "border-[#1f3b2d] text-[#1f3b2d]"
                : "border-transparent text-slate-500 hover:text-[#b85c3d]"
            }`}
          >
            배정
          </button>
        </nav>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {activeTab === "profile" && (
            <div className="space-y-5">
              <DetailCard title="자기소개">
                <p className="text-sm leading-6 text-slate-600">
                  {caregiver.introduction}
                </p>
              </DetailCard>

              <DetailCard title="서비스">
                <div className="flex flex-wrap gap-2">
                  {caregiver.services.map((service) => (
                    <span
                      key={service}
                      className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                        serviceBadgeStyle[service] ??
                        "border-slate-200 bg-slate-50 text-slate-600"
                      }`}
                    >
                      {serviceIcon(service)} {service}
                    </span>
                  ))}
                </div>
              </DetailCard>

              <div className="grid gap-4 md:grid-cols-2">
                <DetailCard title="서비스 가능 지역">
                  <div className="flex flex-wrap gap-2">
                    {caregiver.regions.map((region) => (
                      <span
                        key={region}
                        className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600"
                      >
                        {region}
                      </span>
                    ))}
                  </div>
                </DetailCard>

                <DetailCard title="언어">
                  <div className="flex flex-wrap gap-2">
                    {caregiver.languages.map((language) => (
                      <span
                        key={language}
                        className="rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-600"
                      >
                        {language}
                      </span>
                    ))}
                  </div>
                </DetailCard>
              </div>

              <DetailCard title="가능 요일 · 시간대">
                <AvailabilityTable caregiver={caregiver} />
                <p className="mt-3 text-xs text-slate-400">
                  각 셀은 시간 단위입니다. 실제 배정 시 세부 시간은 관리자 또는
                  보호자와 조율합니다.
                </p>
              </DetailCard>

              <DetailCard title="보유 자격">
                <div className="space-y-2">
                  {caregiver.certifications.map((certification) => (
                    <p
                      key={certification}
                      className="rounded-xl border border-[#ead7c8] bg-white px-3 py-2 text-sm text-slate-600"
                    >
                      · {certification}
                    </p>
                  ))}
                </div>
              </DetailCard>

              <DetailCard title="최근 후기">
                <p className="text-sm leading-6 text-slate-600">
                  {caregiver.recentReview}
                </p>
              </DetailCard>
            </div>
          )}

          {activeTab === "assignment" && (
            <div className="space-y-5">
              <DetailCard title="배정 전 확인사항">
                <div className="space-y-3 text-sm leading-6 text-slate-600">
                  <p>· 현재 선택한 간병인을 배정 폼에 반영할 수 있습니다.</p>
                  <p>· 보호자 페이지에서는 기본 상태가 “요청”으로 저장됩니다.</p>
                  <p>
                    · 관리자 페이지에서는 요청, 취소, 수락, 진행 상태를 일괄
                    관리하면 됩니다.
                  </p>
                </div>
              </DetailCard>

              <DetailCard title="간병인 요약">
                <div className="space-y-3 text-sm text-slate-600">
                  <DetailRow label="이름" value={caregiver.name} />
                  <DetailRow label="연락처" value={caregiver.phone} />
                  <DetailRow
                    label="시급"
                    value={`${formatNumber(caregiver.hourlyWage)}원`}
                  />
                  <DetailRow label="경력" value={caregiver.experience} />
                  <DetailRow
                    label="가능 지역"
                    value={caregiver.regions.join(", ")}
                  />
                </div>
              </DetailCard>
            </div>
          )}
        </div>

        <footer className="shrink-0 border-t border-[#ead7c8] bg-white px-6 py-4">
          <button
            type="button"
            onClick={() => onSelect(caregiver)}
            className={`w-full rounded-xl px-4 py-3 text-sm font-semibold transition ${
              isSelected
                ? "bg-[#1f3b2d] text-white"
                : "bg-[#b85c3d] text-white hover:bg-[#a64f34]"
            }`}
          >
            {isSelected ? "선택된 간병인" : "이 간병인 선택"}
          </button>
        </footer>
      </aside>
    </div>
  );
}

function DetailCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#ead7c8] bg-white">
      <div className="border-b border-[#ead7c8] px-4 py-3">
        <h3 className="font-bold text-slate-800">{title}</h3>
      </div>

      <div className="p-4">{children}</div>
    </section>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#ead7c8] bg-white px-3 py-3 text-center">
      <p className="text-xs font-semibold text-slate-400">{label}</p>
      <p className="mt-2 font-bold text-emerald-600">{value}</p>
    </div>
  );
}

function AvailabilityTable({ caregiver }: { caregiver: Caregiver }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] border-collapse text-center text-xs">
        <thead>
          <tr>
            <th className="w-12 border border-slate-100 bg-white px-2 py-2 text-slate-600">
              요일
            </th>
            {hours.map((hour) => (
              <th
                key={hour}
                className="border border-slate-100 bg-white px-2 py-2 text-slate-500"
              >
                {hour}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {weekDays.map((day) => {
            const availableHours =
              caregiver.availability.find((item) => item.day === day)?.hours ??
              [];

            return (
              <tr key={day}>
                <td className="border border-slate-100 bg-white px-2 py-2 font-semibold text-slate-600">
                  {day}
                </td>

                {hours.map((hour) => {
                  const isAvailable = availableHours.includes(hour);

                  return (
                    <td
                      key={`${day}-${hour}`}
                      className={`h-7 border border-slate-100 ${
                        isAvailable ? "bg-emerald-100" : "bg-white"
                      }`}
                    />
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-[#f0e2d6] pb-2">
      <span className="text-slate-400">{label}</span>
      <span className="text-right font-semibold text-slate-700">{value}</span>
    </div>
  );
}

function SelectBox({
  value,
  onChange,
  placeholder,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  options: {
    value: string;
    label: string;
  }[];
}) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="min-w-0 rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
    >
      <option value="">{placeholder}</option>

      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

function StatusBadge({ status }: { status: AssignmentStatus }) {
  const statusStyle: Record<AssignmentStatus, string> = {
    요청: "border-yellow-300 bg-yellow-50 text-yellow-700",
    취소: "border-red-300 bg-red-50 text-red-600",
    수락: "border-blue-300 bg-blue-50 text-blue-600",
    진행: "border-green-300 bg-green-50 text-green-600",
  };

  return (
    <span
      className={`rounded-md border px-2 py-1 text-xs font-semibold ${statusStyle[status]}`}
    >
      {status}
    </span>
  );
}

function serviceIcon(service: string) {
  const iconMap: Record<string, string> = {
    신체: "🛏",
    수면: "🌙",
    이동: "♿",
    가사: "🧺",
    안전: "🛡",
    운동: "🏃",
    복약: "⏰",
    인지: "🧠",
    정서: "💬",
  };

  return iconMap[service] ?? "·";
}

function renderStars(rating: number) {
  const fullStars = Math.floor(rating);
  const hasHalf = rating % 1 >= 0.5;
  const emptyStars = 5 - fullStars - (hasHalf ? 1 : 0);

  return `${"★".repeat(fullStars)}${hasHalf ? "◐" : ""}${"☆".repeat(
    emptyStars
  )}`;
}

function formatNumber(value: number | string) {
  const numberValue =
    typeof value === "number"
      ? value
      : Number(value.toString().replace(/,/g, ""));

  if (!numberValue) return "";

  return numberValue.toLocaleString("ko-KR");
}

function formatDateTime(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  const hour = `${date.getHours()}`.padStart(2, "0");
  const minute = `${date.getMinutes()}`.padStart(2, "0");

  return `${year}-${month}-${day} ${hour}:${minute}`;
}

function getUnknownCaregiverName(caregiverId: string) {
  const fallbackMap: Record<string, string> = {
    "caregiver-yoon": "윤금자",
  };

  return fallbackMap[caregiverId] ?? "알 수 없음";
}

function createAvailability(availableHours: number[]) {
  return weekDays.map((day) => ({
    day,
    hours: availableHours,
  }));
}