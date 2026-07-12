"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import {
  caregiverPatients,
  caregiverProfile,
  type CaregiverPatient,
  type MemoCategory,
  type SharedMemo,
} from "../../_data/caregiverDashboard";

type PatientTab =
  | "timeline"
  | "info"
  | "today-care"
  | "care-records"
  | "shared-memo"
  | "senior-care"
  | "ai-guide";

type StoredMemoMap = Record<string, SharedMemo[]>;

const SHARED_MEMO_STORAGE_KEY = "careadvisor:caregiver:shared-memos:v1";

const tabs: { id: PatientTab; label: string; icon: string }[] = [
  { id: "timeline", label: "케어 타임라인", icon: "◷" },
  { id: "info", label: "환자 정보", icon: "♙" },
  { id: "today-care", label: "오늘 케어", icon: "◷" },
  { id: "care-records", label: "케어 기록", icon: "▤" },
  { id: "shared-memo", label: "공유 메모", icon: "☵" },
  { id: "senior-care", label: "시니어케어", icon: "♡" },
  { id: "ai-guide", label: "AI 인수인계 가이드", icon: "♢" },
];

const memoCategories: MemoCategory[] = ["일반", "요청", "질문", "관찰", "중요"];

export default function CaregiverPatientDetailPage() {
  const params = useParams<{ patientId: string }>();
  const searchParams = useSearchParams();
  const patient = caregiverPatients.find((item) => item.id === params.patientId);
  const tabParam = searchParams.get("tab") as PatientTab | null;
  const activeTab = tabs.some((tab) => tab.id === tabParam) ? tabParam ?? "timeline" : "timeline";

  const [storedMemos, setStoredMemos] = useState<SharedMemo[]>([]);
  const [memoCategory, setMemoCategory] = useState<MemoCategory>("관찰");
  const [memoContent, setMemoContent] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    if (!patient) {
      return;
    }

    const stored = readStoredMemos();
    setStoredMemos(stored[patient.id] ?? []);
  }, [patient]);

  const sharedMemos = useMemo(() => {
    if (!patient) {
      return [] as SharedMemo[];
    }

    return [...storedMemos, ...patient.sharedMemos];
  }, [patient, storedMemos]);

  if (!patient) {
    return (
      <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-10 text-center shadow-sm">
        <h1 className="text-xl font-bold text-slate-800">환자 정보를 찾을 수 없습니다.</h1>
        <p className="mt-2 text-sm text-slate-500">배정된 환자 목록에서 다시 선택해 주세요.</p>
        <Link
          href="/caregiver/patients"
          className="mt-6 inline-flex rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
        >
          환자관리로 이동
        </Link>
      </section>
    );
  }

  function handleSaveMemo() {
    if (!patient || !memoContent.trim()) {
      setSaveMessage("공유할 메모 내용을 입력해 주세요.");
      return;
    }

    const newMemo: SharedMemo = {
      id: `caregiver-memo-${Date.now()}`,
      author: caregiverProfile.name,
      role: "간병인",
      category: memoCategory,
      content: memoContent.trim(),
      createdAt: formatNow(),
    };

    const nextStoredMemos = [newMemo, ...storedMemos];
    const stored = readStoredMemos();
    stored[patient.id] = nextStoredMemos;
    saveStoredMemos(stored);
    setStoredMemos(nextStoredMemos);
    setMemoContent("");
    setSaveMessage("보호자와 관리자가 확인할 수 있는 공유 메모로 임시 저장되었습니다.");
  }

  return (
    <>
      <Link
        href="/caregiver/patients"
        className="mb-4 inline-flex text-sm font-semibold text-slate-500 transition hover:text-[#b85c3d]"
      >
        ← 환자 목록으로
      </Link>

      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-blue-50 text-2xl font-bold text-blue-500">
              {patient.name[0]}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-slate-900">{patient.name}</h1>
                <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600">
                  {patient.status}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-500">
                {patient.age} · {patient.gender} · {patient.mobility} · {patient.condition}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {patient.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <Link
            href={`/caregiver/care-records?patientId=${patient.id}`}
            className="inline-flex w-full justify-center rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] sm:w-auto"
          >
            ✎ 오늘 기록 작성
          </Link>
        </div>
      </header>

      <section className="mb-5 grid gap-4 xl:grid-cols-[1fr_0.7fr]">
        <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="text-blue-500">⌖</span>
            <div>
              <h2 className="font-bold text-slate-900">거주지 주소</h2>
              <p className="mt-2 text-sm text-slate-600">{patient.address}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {['네이버 지도', '카카오맵', 'Google 지도'].map((label) => (
                  <button
                    key={label}
                    type="button"
                    className="rounded-lg border border-[#ead7c8] bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </article>

        <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
          <h2 className="font-bold text-slate-900">비상 연락처</h2>
          <div className="mt-4 space-y-2 text-sm">
            {patient.emergencyContacts.map((contact) => (
              <div key={`${contact.name}-${contact.phone}`} className="flex items-center justify-between gap-4">
                <span className="text-slate-600">
                  {contact.name} <span className="text-slate-400">({contact.relation})</span>
                </span>
                <span className="font-semibold text-slate-800">⌁ {contact.phone}</span>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-bold text-slate-900">케어 이어받기 — 빠른 파악</h2>
            <div className="mt-4 space-y-2 text-sm text-slate-600">
              {patient.careTimeline.slice(0, 3).length > 0 ? (
                patient.careTimeline.slice(0, 3).map((item) => (
                  <p key={item.id}>· {item.date} {item.time} · {item.content}</p>
                ))
              ) : (
                <p>최근 요약 정보가 없습니다. 환자 정보와 공유 메모를 먼저 확인해 주세요.</p>
              )}
            </div>
          </div>
          <span className="text-xs text-slate-400">새로 배정된 케어기버를 위한 요약</span>
        </div>
      </section>

      <nav className="mb-4 flex gap-5 overflow-x-auto border-b border-[#ddcdbd] text-sm font-semibold text-slate-600">
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            href={`/caregiver/patients/${patient.id}?tab=${tab.id}`}
            className={`shrink-0 border-b-2 px-1 pb-3 transition ${
              activeTab === tab.id
                ? "border-[#1f3b2d] text-[#1f3b2d]"
                : "border-transparent hover:text-[#b85c3d]"
            }`}
          >
            {tab.icon} {tab.label}
          </Link>
        ))}
      </nav>

      {activeTab === "timeline" && <TimelineTab patient={patient} />}
      {activeTab === "info" && <PatientInfoTab patient={patient} />}
      {activeTab === "today-care" && <TodayCareTab patient={patient} />}
      {activeTab === "care-records" && <CareRecordsTab patient={patient} />}
      {activeTab === "shared-memo" && (
        <SharedMemoTab
          memos={sharedMemos}
          category={memoCategory}
          content={memoContent}
          saveMessage={saveMessage}
          onCategoryChange={setMemoCategory}
          onContentChange={setMemoContent}
          onSave={handleSaveMemo}
        />
      )}
      {activeTab === "senior-care" && <SeniorCareTab patient={patient} />}
      {activeTab === "ai-guide" && <AiGuideTab patient={patient} />}
    </>
  );
}

function TimelineTab({ patient }: { patient: CaregiverPatient }) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
        <h2 className="font-bold text-slate-900">케어 히스토리 타임라인</h2>
        <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600">
          {patient.careTimeline.length}
        </span>
      </div>
      <div className="p-5">
        {patient.careTimeline.length === 0 ? (
          <EmptyState text="아직 타임라인 기록이 없습니다." />
        ) : (
          <div className="space-y-4">
            {patient.careTimeline.map((item) => (
              <article key={item.id} className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-400">{item.date} · {item.time}</p>
                    <h3 className="mt-1 font-bold text-slate-900">{item.title}</h3>
                  </div>
                  <span className="w-fit rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-600">
                    {item.type}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-600">{item.content}</p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function PatientInfoTab({ patient }: { patient: CaregiverPatient }) {
  return (
    <section className="grid gap-5 xl:grid-cols-[1fr_1fr]">
      <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <SectionHeader title="ADL 평가 (일상생활 수행 능력)" />
        <div className="space-y-3 p-5 text-sm text-slate-600">
          <InfoRow label="식사" value={patient.adl.meal} badge />
          <InfoRow label="목욕/세면" value={patient.adl.bathing} badge />
          <InfoRow label="착탈의" value={patient.adl.dressing} badge />
          <InfoRow label="화장실" value={patient.adl.toilet} badge />
          <InfoRow label="이동" value={patient.adl.movement} badge />
          <InfoRow label="체위변경" value={patient.adl.hygiene} badge />
        </div>
      </article>

      <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <SectionHeader title="복약 정보" count={patient.medications.length} />
        <div className="p-5">
          {patient.medications.length === 0 ? (
            <EmptyState text="등록된 복약 정보가 없습니다." />
          ) : (
            <div className="space-y-3">
              {patient.medications.map((medication) => (
                <div key={medication.name} className="rounded-2xl bg-[#fffaf6] p-4">
                  <p className="font-bold text-slate-900">{medication.name}</p>
                  <p className="mt-2 text-sm text-slate-500">현재 복용 · {medication.dose}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {medication.timing.map((time) => (
                      <span
                        key={time}
                        className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-700"
                      >
                        {time}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold leading-5 text-amber-700">
                복약 알림/챙겨드리기는 비의료 보조입니다. 의료 행위는 허용되지 않습니다.
              </p>
            </div>
          )}
        </div>
      </article>

      <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <SectionHeader title="기본 정보" />
        <div className="space-y-3 p-5 text-sm text-slate-600">
          <InfoRow label="성별/나이" value={`${patient.gender} · ${patient.age}`} />
          <InfoRow label="인지 상태" value={patient.cognitiveStatus} />
          <InfoRow label="이동 형태" value={patient.mobility} />
          <InfoRow label="진단" value={patient.tags.join(", ") || "-"} />
          <InfoRow label="의식 수준" value="alert" />
        </div>
      </article>

      <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <SectionHeader title="주의사항 / 특이사항" />
        <div className="space-y-3 p-5 text-sm text-slate-600">
          {patient.specialNotes.map((note) => (
            <p key={note} className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-3">
              {note}
            </p>
          ))}
        </div>
      </article>

      <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm xl:col-span-1">
        <SectionHeader title="보호자 정보" />
        <div className="space-y-3 p-5 text-sm text-slate-600">
          <InfoRow label="이름" value={patient.guardian.name} />
          <InfoRow label="연락처" value={patient.guardian.phone} />
          <InfoRow label="이메일" value={patient.guardian.email} />
          <InfoRow label="관계" value={patient.guardian.relation} />
        </div>
      </article>
    </section>
  );
}

function TodayCareTab({ patient }: { patient: CaregiverPatient }) {
  return (
    <section className="grid gap-5 xl:grid-cols-[0.5fr_1fr]">
      <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <SectionHeader title="생성 히스토리" count={patient.todayCareVersions.length} />
        <div className="p-5">
          {patient.todayCareVersions.length === 0 ? (
            <EmptyState text="아직 스케줄 없음" />
          ) : (
            <div className="space-y-3">
              {patient.todayCareVersions.map((version) => (
                <div key={version.id} className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
                  <p className="font-bold text-slate-900">{version.title}</p>
                  <p className="mt-1 text-xs text-slate-400">{version.createdAt}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </article>

      <article className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
        {patient.todayCareVersions.length === 0 ? (
          <EmptyState text="좌측에서 버전을 선택하세요" />
        ) : (
          <div>
            <h2 className="font-bold text-slate-900">오늘 케어 항목</h2>
            <div className="mt-4 space-y-3">
              {patient.todayCareVersions[0].items.map((item, index) => (
                <p key={item} className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-3 text-sm text-slate-600">
                  {index + 1}. {item}
                </p>
              ))}
            </div>
          </div>
        )}
      </article>
    </section>
  );
}

function CareRecordsTab({ patient }: { patient: CaregiverPatient }) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
        <h2 className="font-bold text-slate-900">케어 히스토리</h2>
        <span className="text-sm text-slate-400">최근 10회 기록</span>
      </div>
      <div className="divide-y divide-[#f0e2d6]">
        {patient.careRecords.length === 0 ? (
          <div className="p-5"><EmptyState text="케어 기록이 없습니다." /></div>
        ) : (
          patient.careRecords.map((record, index) => (
            <article key={record.id} className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-bold text-slate-900">{record.createdAt}</h3>
                  <p className="mt-2 text-sm text-slate-500">{record.summary}</p>
                </div>
                <div className="w-24 text-right">
                  <p className="text-sm font-bold text-slate-700">{record.score}</p>
                  <div className="mt-2 h-1.5 rounded-full bg-slate-100">
                    <div className="h-1.5 rounded-full bg-emerald-500" style={{ width: `${scoreToPercent(record.score)}%` }} />
                  </div>
                </div>
              </div>
              {index === 1 && (
                <div className="mt-4 rounded-2xl bg-[#fffaf6] p-4 text-sm leading-6 text-slate-600">
                  <p className="text-xs font-semibold text-slate-400">관찰 사항</p>
                  <p className="mt-1">{record.observation}</p>
                  <p className="mt-3 text-xs font-semibold text-slate-400">다음 케어기버 인수인계 메모</p>
                  <p className="mt-1 font-semibold text-slate-800">{record.nextMemo}</p>
                </div>
              )}
            </article>
          ))
        )}
      </div>
    </section>
  );
}

function SharedMemoTab({
  memos,
  category,
  content,
  saveMessage,
  onCategoryChange,
  onContentChange,
  onSave,
}: {
  memos: SharedMemo[];
  category: MemoCategory;
  content: string;
  saveMessage: string;
  onCategoryChange: (category: MemoCategory) => void;
  onContentChange: (content: string) => void;
  onSave: () => void;
}) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
        <div className="flex items-center gap-2">
          <h2 className="font-bold text-slate-900">공유 메모</h2>
          <span className="rounded-md border border-[#ead7c8] px-2 py-0.5 text-xs font-bold text-slate-500">
            {memos.length}
          </span>
        </div>
        <span className="text-xs text-slate-400">보호자 · 관리자 확인용</span>
      </div>

      <div className="border-b border-[#f0e2d6] p-5">
        <div className="mb-3 flex flex-wrap gap-2">
          {memoCategories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onCategoryChange(item)}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
                category === item
                  ? "border-[#b85c3d] bg-[#fff1e8] text-[#b85c3d]"
                  : "border-[#ead7c8] bg-white text-slate-600"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <textarea
          value={content}
          onChange={(event) => onContentChange(event.target.value)}
          rows={5}
          maxLength={500}
          placeholder="보호자와 관리자에게 공유할 진행사항을 메모해 주세요. 예: 오전에 가벼운 산책 완료, 식사량 적음, 다음 방문 시 확인 필요"
          className="w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm leading-6 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
        />
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-400">{content.length}/500 · 의료 판단이 아닌 비의료 돌봄 진행사항만 작성합니다.</p>
          <button
            type="button"
            onClick={onSave}
            className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
          >
            공유하기
          </button>
        </div>
        {saveMessage && (
          <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
            {saveMessage}
          </p>
        )}
      </div>

      <div className="space-y-3 p-5">
        {memos.length === 0 ? (
          <EmptyState text="공유 메모가 없습니다." />
        ) : (
          memos.map((memo) => (
            <article key={memo.id} className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500 font-bold text-white">
                    {memo.author[0]}
                  </span>
                  <h3 className="font-bold text-slate-900">{memo.author}</h3>
                  <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600">
                    {memo.role}
                  </span>
                  <span className="rounded-md border border-green-200 bg-green-50 px-2 py-1 text-xs font-semibold text-green-700">
                    {memo.category}
                  </span>
                </div>
                <span className="text-xs text-slate-400">{memo.createdAt}</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-700">{memo.content}</p>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

function SeniorCareTab({ patient }: { patient: CaregiverPatient }) {
  const completedCount = patient.seniorCareTests.filter((test) => test.status === "완료").length;

  return (
    <section className="space-y-5">
      <article className="rounded-2xl bg-slate-700 px-5 py-4 text-white shadow-sm">
        <p className="font-bold">참고용 데이터입니다</p>
        <p className="mt-2 text-sm text-slate-200">
          시니어케어 검사 결과는 의료 진단이 아닙니다. 모든 검사가 완료되어야 종합 점수가 확정됩니다.
        </p>
      </article>

      <article className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-center md:gap-16">
          <div className="flex h-32 w-32 items-center justify-center rounded-full border-8 border-slate-100 text-center">
            <div>
              <p className="text-3xl font-bold text-orange-500">{completedCount}</p>
              <p className="text-xs text-slate-400">/6 검사 완료</p>
            </div>
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#b85c3d]">종합 점수 미확정</h2>
            <p className="mt-2 text-sm text-slate-500">
              6개 검사를 모두 완료하면 정확한 종합 점수와 등급이 확정됩니다. 남은 {6 - completedCount}개 검사를 진행해 주세요.
            </p>
          </div>
        </div>
      </article>

      <article className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <SectionHeader title="6개 검사 진행 현황" count={completedCount} />
        <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
          {patient.seniorCareTests.map((test) => (
            <div key={test.id} className="rounded-2xl border border-[#ead7c8] bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900">{test.name}</h3>
                  <p className="mt-2 text-sm text-slate-400">{test.note}</p>
                </div>
                <span
                  className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                    test.status === "완료"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-slate-50 text-slate-500"
                  }`}
                >
                  {test.status}
                </span>
              </div>
              {test.score && <p className="mt-3 text-sm font-bold text-blue-600">{test.score}</p>}
            </div>
          ))}
        </div>
      </article>
    </section>
  );
}

function AiGuideTab({ patient }: { patient: CaregiverPatient }) {
  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
        <h2 className="font-bold text-slate-900">AI 인수인계 가이드</h2>
        <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700">
          준비 중
        </span>
      </div>
      <div className="p-5">
        <p className="rounded-2xl bg-[#fffaf6] p-4 text-sm leading-6 text-slate-600">
          아직 자동 생성 기능은 연결되지 않았습니다. 현재는 mock 데이터 기반의 간단한 인수인계 체크리스트만 표시합니다.
        </p>
        <div className="mt-4 space-y-3">
          {patient.aiGuide.map((guide, index) => (
            <p key={guide} className="rounded-2xl border border-[#ead7c8] px-4 py-3 text-sm text-slate-600">
              {index + 1}. {guide}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}

function SectionHeader({ title, count }: { title: string; count?: number }) {
  return (
    <div className="flex items-center justify-between border-b border-[#ead7c8] px-5 py-4">
      <h2 className="font-bold text-slate-900">{title}</h2>
      {typeof count === "number" && (
        <span className="rounded-md border border-[#ead7c8] px-2 py-0.5 text-xs font-bold text-slate-500">
          {count}
        </span>
      )}
    </div>
  );
}

function InfoRow({ label, value, badge = false }: { label: string; value: string; badge?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-slate-400">{label}</span>
      {badge ? (
        <span className="rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-600">
          {value}
        </span>
      ) : (
        <span className="text-right font-semibold text-slate-800">{value}</span>
      )}
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#ead7c8] bg-white py-12 text-center text-sm text-slate-400">
      {text}
    </div>
  );
}

function scoreToPercent(score: string) {
  const [value, max] = score.split("/").map(Number);

  if (!value || !max || Number.isNaN(value) || Number.isNaN(max)) {
    return 0;
  }

  return Math.min(100, Math.round((value / max) * 100));
}

function readStoredMemos(): StoredMemoMap {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    const value = window.localStorage.getItem(SHARED_MEMO_STORAGE_KEY);
    const parsed = value ? JSON.parse(value) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function saveStoredMemos(value: StoredMemoMap) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(SHARED_MEMO_STORAGE_KEY, JSON.stringify(value));
}

function formatNow() {
  const date = new Date();
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
