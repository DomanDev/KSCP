"use client";

import { useMemo, useState } from "react";

type AvailabilityGrid = Record<string, number[]>;

type CaregiverProfile = {
  id: string;
  name: string;
  email: string;
  introduction: string;
  services: string[];
  serviceAreas: string[];
  languages: string[];
  baseHourlyRate: string;
  certifications: string[];
  availability: AvailabilityGrid;
};

type TagField = "services" | "serviceAreas" | "languages" | "certifications";

type CaregiverNotification = {
  id: string;
  caregiverId: string;
  category: string;
  title: string;
  description: string;
  time: string;
  source: string;
};

const profileStorageKey = "careadvisor:admin:caregiver-profiles:v1";
const caregiverNotificationStorageKey = "careadvisor:caregiver:messages:v1";

const weekDays = ["월", "화", "수", "목", "금", "토", "일"];
const hours = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];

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

const initialCaregivers: CaregiverProfile[] = [
  {
    id: "caregiver-jun",
    name: "전말순",
    email: "caregiver12@demo.com",
    introduction: "14년 경력의 전문 요양보호사입니다. 비의료 돌봄 서비스를 정성껏 제공합니다.",
    services: ["정서 돌봄", "식사 · 영양", "운동 보조", "수면 돌봄", "안전 관리", "인지 활동"],
    serviceAreas: ["영등포구", "노원구", "성북구"],
    languages: ["한국어"],
    baseHourlyRate: "21486",
    certifications: ["요양보호사", "치매전문교육"],
    availability: createAvailability([9, 10, 11, 12, 13, 14, 15, 16]),
  },
  {
    id: "caregiver-kwon",
    name: "권수진",
    email: "caregiver01@demo.com",
    introduction: "13년 경력의 전문 요양보호사입니다. 이동 보조와 인지 활동을 중심으로 돌봄을 제공합니다.",
    services: ["운동 보조", "복약 알림", "이동 지원", "인지 활동"],
    serviceAreas: ["마포구", "동대문구"],
    languages: ["한국어", "영어"],
    baseHourlyRate: "21800",
    certifications: ["요양보호사", "응급처치교육"],
    availability: createAvailability([9, 10, 11, 12, 13, 14, 15, 16], ["월", "화", "수", "목", "금"]),
  },
  {
    id: "caregiver-han",
    name: "한옥자",
    email: "caregiver02@demo.com",
    introduction: "야간 안전 확인과 생활 가사 보조 경험이 많은 케어기버입니다.",
    services: ["생활 가사", "안전 관리", "수면 돌봄", "정서 돌봄"],
    serviceAreas: ["강서구", "양천구"],
    languages: ["한국어"],
    baseHourlyRate: "20500",
    certifications: ["요양보호사"],
    availability: createAvailability([18, 19, 20, 21, 22, 23], ["월", "수", "금", "토"]),
  },
];

export default function AdminProfilePage() {
  const [caregivers, setCaregivers] = useState<CaregiverProfile[]>(initialCaregivers);
  const [selectedCaregiverId, setSelectedCaregiverId] = useState("");
  const [tagInputs, setTagInputs] = useState<Record<TagField, string>>({
    services: "",
    serviceAreas: "",
    languages: "",
    certifications: "",
  });
  const [noticeMessage, setNoticeMessage] = useState("");

  const selectedCaregiver = useMemo(
    () => caregivers.find((caregiver) => caregiver.id === selectedCaregiverId) ?? null,
    [caregivers, selectedCaregiverId]
  );

  function updateSelectedCaregiver(nextProfile: CaregiverProfile, reason: string) {
    const nextCaregivers = caregivers.map((caregiver) =>
      caregiver.id === nextProfile.id ? nextProfile : caregiver
    );

    setCaregivers(nextCaregivers);
    setNoticeMessage(`${nextProfile.name} 간병인에게 프로필 수정 알림이 전송되었습니다.`);

    if (typeof window !== "undefined") {
      window.localStorage.setItem(profileStorageKey, JSON.stringify(nextCaregivers));
      appendCaregiverNotification({
        id: createCaregiverNotificationId(nextProfile.id),
        caregiverId: nextProfile.id,
        category: "프로필",
        title: "관리자가 케어기버 프로필을 수정했습니다.",
        description: `${reason} 항목이 관리자에 의해 변경되었습니다. 내 프로필 화면에서 최신 내용을 확인해 주세요.`,
        time: formatNow(),
        source: "관리자",
      });
    }
  }

  function updateField<K extends keyof CaregiverProfile>(key: K, value: CaregiverProfile[K]) {
    if (!selectedCaregiver) {
      return;
    }

    updateSelectedCaregiver({ ...selectedCaregiver, [key]: value }, getFieldLabel(key));
  }

  function addTag(field: TagField) {
    if (!selectedCaregiver) {
      return;
    }

    const value = tagInputs[field].trim();
    if (!value) {
      return;
    }

    const currentValues = selectedCaregiver[field];
    if (currentValues.includes(value)) {
      setTagInputs((current) => ({ ...current, [field]: "" }));
      return;
    }

    updateSelectedCaregiver(
      { ...selectedCaregiver, [field]: [...currentValues, value] },
      getFieldLabel(field)
    );
    setTagInputs((current) => ({ ...current, [field]: "" }));
  }

  function removeTag(field: TagField, value: string) {
    if (!selectedCaregiver) {
      return;
    }

    updateSelectedCaregiver(
      { ...selectedCaregiver, [field]: selectedCaregiver[field].filter((item) => item !== value) },
      getFieldLabel(field)
    );
  }

  function toggleService(service: string) {
    if (!selectedCaregiver) {
      return;
    }

    const nextServices = selectedCaregiver.services.includes(service)
      ? selectedCaregiver.services.filter((item) => item !== service)
      : [...selectedCaregiver.services, service];

    updateSelectedCaregiver({ ...selectedCaregiver, services: nextServices }, "제공 서비스");
  }

  function setPresetAvailability(targetHours: number[], targetDays = ["월", "화", "수", "목", "금"]) {
    if (!selectedCaregiver) {
      return;
    }

    updateSelectedCaregiver(
      { ...selectedCaregiver, availability: createAvailability(targetHours, targetDays) },
      "가능 요일 · 시간대"
    );
  }

  function toggleAvailability(day: string, hour: number) {
    if (!selectedCaregiver) {
      return;
    }

    const currentHours = selectedCaregiver.availability[day] ?? [];
    const nextHours = currentHours.includes(hour)
      ? currentHours.filter((item) => item !== hour)
      : [...currentHours, hour].sort((a, b) => a - b);

    updateSelectedCaregiver(
      {
        ...selectedCaregiver,
        availability: {
          ...selectedCaregiver.availability,
          [day]: nextHours,
        },
      },
      "가능 요일 · 시간대"
    );
  }

  return (
    <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">케어기버 프로필</h1>
        <div className="mt-5 rounded-2xl bg-[#6f7a72] px-5 py-3 text-sm font-semibold text-white">
          관리자 모드: 케어기버를 선택하여 프로필을 확인·수정할 수 있습니다.
        </div>
      </header>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="text-sm font-semibold text-slate-700">수정할 케어기버 선택:</label>
        <select
          value={selectedCaregiverId}
          onChange={(event) => {
            setSelectedCaregiverId(event.target.value);
            setNoticeMessage("");
          }}
          className="w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20 sm:max-w-sm"
        >
          <option value="">케어기버 선택</option>
          {caregivers.map((caregiver) => (
            <option key={caregiver.id} value={caregiver.id}>
              {caregiver.name} · {caregiver.email}
            </option>
          ))}
        </select>
      </div>

      {!selectedCaregiver ? (
        <div className="rounded-3xl border border-dashed border-[#ead7c8] bg-[#fffaf6] px-5 py-16 text-center text-sm text-slate-400">
          케어기버를 선택하면 프로필 편집 화면이 표시됩니다.
        </div>
      ) : (
        <div className="space-y-7">
          <p className="text-sm text-slate-400">
            {selectedCaregiver.name}님의 프로필을 편집 중입니다. 수정 시 해당 간병인 메시지함에 알림이 전송됩니다.
          </p>

          {noticeMessage && (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
              {noticeMessage}
            </p>
          )}

          <label className="block">
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-slate-700">자기소개</span>
              <span className="text-xs text-slate-400">{selectedCaregiver.introduction.length} / 2000</span>
            </div>
            <textarea
              value={selectedCaregiver.introduction}
              onChange={(event) => updateField("introduction", event.target.value.slice(0, 2000))}
              rows={5}
              className="w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm leading-6 outline-none transition focus:border-[#1f3b2d] focus:ring-2 focus:ring-[#1f3b2d]/15"
              placeholder="케어기버 자기소개를 입력하세요."
            />
          </label>

          <section>
            <p className="mb-2 text-sm font-semibold text-slate-700">제공 서비스</p>
            <div className="rounded-xl border border-[#ddcdbd] bg-white p-3">
              <div className="flex flex-wrap gap-2">
                {serviceOptions.map((service) => {
                  const selected = selectedCaregiver.services.includes(service);
                  return (
                    <button
                      key={service}
                      type="button"
                      onClick={() => toggleService(service)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? "border-[#1f3b2d] bg-[#1f3b2d] text-white"
                          : "border-[#ead7c8] bg-white text-slate-500 hover:border-[#b85c3d] hover:text-[#b85c3d]"
                      }`}
                    >
                      {service}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section>
            <div className="mb-2 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-700">가능 요일 · 시간대</p>
                <p className="mt-1 text-xs text-slate-400">
                  각 셀은 1시간 단위입니다. 클릭하면 선택·해제되며, 변경 시 간병인에게 알림이 전송됩니다.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <PresetButton label="평일 09-17시" onClick={() => setPresetAvailability([9, 10, 11, 12, 13, 14, 15, 16])} />
                <PresetButton label="평일 오전 (06-11)" onClick={() => setPresetAvailability([6, 7, 8, 9, 10])} />
                <PresetButton label="평일 야간 (18-23)" onClick={() => setPresetAvailability([18, 19, 20, 21, 22])} />
                <PresetButton label="전 요일 24시간" onClick={() => setPresetAvailability(hours, weekDays)} />
                <PresetButton label="전체 지우기" onClick={() => setPresetAvailability([])} />
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#ead7c8]">
              <table className="w-full min-w-[980px] border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-500">
                    <th className="w-28 border-b border-r border-[#ead7c8] px-3 py-2 text-left font-semibold">요일 / 시간</th>
                    {hours.map((hour) => (
                      <th key={hour} className="border-b border-r border-[#ead7c8] px-3 py-2 text-center font-semibold">
                        {hour}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {weekDays.map((day) => (
                    <tr key={day}>
                      <th className="border-r border-[#ead7c8] bg-white px-3 py-3 text-left font-bold text-slate-700">{day}</th>
                      {hours.map((hour) => {
                        const selected = selectedCaregiver.availability[day]?.includes(hour) ?? false;
                        return (
                          <td key={`${day}-${hour}`} className="border-r border-t border-[#f0e2d6] p-0">
                            <button
                              type="button"
                              onClick={() => toggleAvailability(day, hour)}
                              className={`h-8 w-full transition ${selected ? "bg-blue-500 hover:bg-blue-600" : "bg-white hover:bg-blue-50"}`}
                              aria-label={`${day} ${hour}시 ${selected ? "해제" : "선택"}`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <TagInputSection
            title="서비스 가능 지역"
            values={selectedCaregiver.serviceAreas}
            inputValue={tagInputs.serviceAreas}
            placeholder="예: 서울 강남구"
            onInputChange={(value) => setTagInputs((current) => ({ ...current, serviceAreas: value }))}
            onAdd={() => addTag("serviceAreas")}
            onRemove={(value) => removeTag("serviceAreas", value)}
          />

          <TagInputSection
            title="언어"
            values={selectedCaregiver.languages}
            inputValue={tagInputs.languages}
            placeholder="예: 영어"
            onInputChange={(value) => setTagInputs((current) => ({ ...current, languages: value }))}
            onAdd={() => addTag("languages")}
            onRemove={(value) => removeTag("languages", value)}
          />

          <label className="block max-w-xs">
            <span className="text-sm font-semibold text-slate-700">기본 시급(원)</span>
            <input
              value={selectedCaregiver.baseHourlyRate}
              onChange={(event) => updateField("baseHourlyRate", event.target.value.replace(/[^0-9]/g, ""))}
              className="mt-2 w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#1f3b2d] focus:ring-2 focus:ring-[#1f3b2d]/15"
              placeholder="기본 시급"
            />
          </label>

          <TagInputSection
            title="자격증"
            values={selectedCaregiver.certifications}
            inputValue={tagInputs.certifications}
            placeholder="예: 응급처치교육"
            onInputChange={(value) => setTagInputs((current) => ({ ...current, certifications: value }))}
            onAdd={() => addTag("certifications")}
            onRemove={(value) => removeTag("certifications", value)}
          />
        </div>
      )}
    </section>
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

function Tag({ value, onRemove }: { value: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
      {value}
      <button type="button" onClick={onRemove} className="text-slate-400 hover:text-red-500" aria-label={`${value} 삭제`}>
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

function createAvailability(targetHours: number[], targetDays = ["월", "화", "수", "목", "금"]): AvailabilityGrid {
  return weekDays.reduce<AvailabilityGrid>((acc, day) => {
    acc[day] = targetDays.includes(day) ? [...targetHours] : [];
    return acc;
  }, {});
}

function appendCaregiverNotification(notification: CaregiverNotification) {
  const previous = readCaregiverNotifications();
  window.localStorage.setItem(caregiverNotificationStorageKey, JSON.stringify([notification, ...previous]));
}

function readCaregiverNotifications(): CaregiverNotification[] {
  try {
    const stored = window.localStorage.getItem(caregiverNotificationStorageKey);
    if (!stored) {
      return [];
    }

    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function createCaregiverNotificationId(
    caregiverId: string
  ): string {
    return (
      `caregiver-profile-${caregiverId}-` +
      Date.now()
    );
  }

function formatNow() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hour = String(now.getHours()).padStart(2, "0");
  const minute = String(now.getMinutes()).padStart(2, "0");

  return `${month}.${day} ${hour}:${minute}`;
}

function getFieldLabel(field: keyof CaregiverProfile | TagField) {
  const labels: Record<string, string> = {
    introduction: "자기소개",
    services: "제공 서비스",
    serviceAreas: "서비스 가능 지역",
    languages: "언어",
    baseHourlyRate: "기본 시급",
    certifications: "자격증",
    availability: "가능 요일 · 시간대",
  };

  return labels[field] ?? "프로필";
}
