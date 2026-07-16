"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";

import { caregiverProfile } from "../../_data/caregiverDashboard";

type ProfileTab = "profile" | "caregiver" | "account";
type Gender = "남자" | "여자" | "기타";
type PasswordStep = "verify" | "change";

type ProfileForm = {
  name: string;
  email: string;
  phone: string;
  birthDate: string;
  gender: Gender;
  address: string;
};

type CaregiverSummary = {
  label: string;
  value: string;
};

const CAREGIVER_PROFILE_EDIT_STORAGE_KEY = "careadvisor:caregiver:account-profile:v1";

const initialProfile: ProfileForm = {
  name: caregiverProfile.name,
  email: "caregiver01@demo.com",
  phone: "010-7851-1852",
  birthDate: "",
  gender: "여자",
  address: "서울특별시 마포구",
};

const caregiverSummaries: CaregiverSummary[] = [
  { label: "역할", value: caregiverProfile.role },
  { label: "기본 시급", value: `${caregiverProfile.baseHourlyRate.toLocaleString()}원` },
  { label: "주간 근무 한도", value: `${caregiverProfile.weeklyHourLimit}시간` },
  { label: "검수 상태", value: "승인 완료" },
];

export default function CaregiverProfileEditPage() {
  const [activeTab, setActiveTab] = useState<ProfileTab>("profile");
  const [profile, setProfile] = useState<ProfileForm>(initialProfile);
  const [profileImage, setProfileImage] = useState("");
  const [formError, setFormError] = useState("");
  const [imageError, setImageError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    try {
      const stored = window.localStorage.getItem(CAREGIVER_PROFILE_EDIT_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<ProfileForm>;
        setProfile((current) => ({
          ...current,
          ...parsed,
          email: current.email,
        }));
      }
    } catch {
      // 손상된 임시 데이터는 무시합니다.
    }
  }, []);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const handleProfileChange = (key: keyof ProfileForm, value: string) => {
    setProfile((previous) => ({
      ...previous,
      [key]: value,
    }));

    setFormError("");
    setSaveMessage("");
  };

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png"];

    if (!allowedTypes.includes(file.type)) {
      setImageError("JPG 또는 PNG 형식의 이미지만 업로드할 수 있습니다.");
      event.target.value = "";
      return;
    }

    const maxFileSize = 5 * 1024 * 1024;

    if (file.size > maxFileSize) {
      setImageError("프로필 이미지는 5MB 이하만 업로드할 수 있습니다.");
      event.target.value = "";
      return;
    }

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }

    const objectUrl = URL.createObjectURL(file);
    objectUrlRef.current = objectUrl;

    setProfileImage(objectUrl);
    setImageError("");
    setSaveMessage("");
  };

  const handleSaveProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!profile.name.trim()) {
      setFormError("이름을 입력해 주세요.");
      return;
    }

    if (profile.phone && !/^010-\d{4}-\d{4}$/.test(profile.phone)) {
      setFormError("전화번호를 010-0000-0000 형식으로 입력해 주세요.");
      return;
    }

    if (profile.birthDate && !isValidBirthDate(profile.birthDate)) {
      setFormError("생년월일을 MM/DD/YYYY 형식으로 입력해 주세요.");
      return;
    }

    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        CAREGIVER_PROFILE_EDIT_STORAGE_KEY,
        JSON.stringify({
          name: profile.name,
          phone: profile.phone,
          birthDate: profile.birthDate,
          gender: profile.gender,
          address: profile.address,
        })
      );
    }

    setFormError("");
    setSaveMessage("프로필 정보가 저장되었습니다. 현재는 localStorage 기반 mock 동작입니다.");
  };

  return (
    <>
      <main className="mx-auto w-full max-w-4xl">
        <Link
          href="/caregiver/profile"
          className="mb-4 inline-flex text-sm font-semibold text-slate-500 transition hover:text-[#b85c3d]"
        >
          ← 내 프로필로
        </Link>

        <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <ProfileAvatar name={profile.name} imageUrl={profileImage} size="large" />

            <div className="min-w-0 flex-1">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h1 className="truncate text-2xl font-bold text-slate-900">{profile.name}</h1>
                  <p className="mt-1 text-sm text-slate-400">
                    {caregiverProfile.role} · {profile.email}
                  </p>
                </div>
                <span className="w-fit rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-bold text-green-700">
                  프로필 수정
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-[#ead7c8] pt-4">
            <p className="text-sm text-slate-400">
              계정 기본 정보와 보안 설정을 관리합니다. 제공 서비스·가능 시간은 내 프로필 화면에서 관리합니다.
            </p>
          </div>
        </section>

        <nav className="mt-5 flex overflow-x-auto border-b border-[#ddcdbd]">
          <TabButton active={activeTab === "profile"} onClick={() => setActiveTab("profile")}>
            ▣ 내 정보
          </TabButton>
          <TabButton active={activeTab === "caregiver"} onClick={() => setActiveTab("caregiver")}>
            ♙ 케어기버 정보
          </TabButton>
          <TabButton active={activeTab === "account"} onClick={() => setActiveTab("account")}>
            ▣ 계정
          </TabButton>
        </nav>

        {saveMessage && (
          <div className="mt-4 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {saveMessage}
          </div>
        )}

        {activeTab === "profile" && (
          <section className="mt-5 overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
            <CardHeader title="기본 정보" description="이름 · 전화번호 · 프로필 사진" icon="▣" />

            <form onSubmit={handleSaveProfile} className="p-5 sm:p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <ProfileAvatar name={profile.name} imageUrl={profileImage} size="medium" />

                <div>
                  <p className="font-bold text-slate-800">프로필 사진</p>
                  <p className="mt-2 text-sm leading-6 text-slate-400">
                    권장 크기 512×512 이상, JPG 또는 PNG 형식을 사용할 수 있습니다.
                  </p>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={handleImageChange}
                    className="hidden"
                  />

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-xl border border-[#ddcdbd] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                    >
                      ▣ 사진 업로드
                    </button>

                    {profileImage && (
                      <button
                        type="button"
                        onClick={() => {
                          if (objectUrlRef.current) {
                            URL.revokeObjectURL(objectUrlRef.current);
                            objectUrlRef.current = null;
                          }

                          setProfileImage("");
                          setImageError("");

                          if (fileInputRef.current) {
                            fileInputRef.current.value = "";
                          }
                        }}
                        className="rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-500 transition hover:bg-red-50"
                      >
                        사진 삭제
                      </button>
                    )}
                  </div>

                  {imageError && <p className="mt-2 text-xs text-red-500">{imageError}</p>}
                </div>
              </div>

              <div className="mt-6 grid gap-5 md:grid-cols-2">
                <FormField label="이름" required>
                  <input
                    value={profile.name}
                    onChange={(event) => handleProfileChange("name", event.target.value)}
                    placeholder="이름 입력"
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="이메일" description="🔒 이메일은 계정 식별 정보이므로 변경할 수 없습니다.">
                  <div className="relative">
                    <input
                      value={profile.email}
                      disabled
                      aria-disabled="true"
                      className="w-full cursor-not-allowed rounded-xl border border-slate-300 bg-slate-200 px-4 py-3 pr-11 text-sm font-medium text-slate-500 opacity-100 outline-none"
                    />
                    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true">
                      🔒
                    </span>
                  </div>
                </FormField>

                <FormField label="전화번호">
                  <input
                    value={profile.phone}
                    onChange={(event) => handleProfileChange("phone", formatPhoneNumber(event.target.value))}
                    placeholder="010-0000-0000"
                    maxLength={13}
                    inputMode="numeric"
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="생년월일">
                  <input
                    value={profile.birthDate}
                    onChange={(event) => handleProfileChange("birthDate", formatBirthDate(event.target.value))}
                    placeholder="MM/DD/YYYY"
                    maxLength={10}
                    inputMode="numeric"
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="성별">
                  <div className="inline-flex overflow-hidden rounded-xl border border-[#ddcdbd]">
                    {(["남자", "여자", "기타"] as Gender[]).map((gender) => (
                      <button
                        key={gender}
                        type="button"
                        onClick={() => handleProfileChange("gender", gender)}
                        className={`min-w-16 border-r border-[#ddcdbd] px-4 py-3 text-sm font-semibold transition last:border-r-0 ${
                          profile.gender === gender
                            ? "bg-[#1f3b2d] text-white"
                            : "bg-white text-slate-600 hover:bg-[#fffaf6]"
                        }`}
                      >
                        {gender}
                      </button>
                    ))}
                  </div>
                </FormField>

                <FormField label="주소">
                  <input
                    value={profile.address}
                    onChange={(event) => handleProfileChange("address", event.target.value)}
                    placeholder="시/도 · 구 · 동 또는 상세 주소"
                    className={inputClassName}
                  />
                </FormField>
              </div>

              {formError && (
                <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                className="mt-6 rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
              >
                ▣ 저장
              </button>
            </form>
          </section>
        )}

        {activeTab === "caregiver" && (
          <section className="mt-5 overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
            <CardHeader
              title="케어기버 정보"
              description="운영 검수와 매칭에 사용되는 케어기버 기본 정보입니다. 제공 서비스와 가능 시간은 내 프로필에서 관리합니다."
              icon="♙"
            />

            <div className="p-5">
              <div className="overflow-hidden rounded-2xl border border-[#ddcdbd]">
                {caregiverSummaries.map((item, index) => (
                  <AccountRow key={item.label} label={item.label} isLast={index === caregiverSummaries.length - 1}>
                    <span className="font-medium text-slate-700">{item.value}</span>
                  </AccountRow>
                ))}
              </div>

              <Link
                href="/caregiver/profile"
                className="mt-5 inline-flex rounded-xl border border-[#ddcdbd] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
              >
                제공 서비스·가능 시간 관리로 이동
              </Link>
            </div>
          </section>
        )}

        {activeTab === "account" && (
          <div className="mt-5 space-y-5">
            <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
              <CardHeader title="계정" description="로그인 계정과 관련된 정보입니다." icon="▣" />

              <div className="p-5">
                <div className="overflow-hidden rounded-2xl border border-[#ddcdbd]">
                  <AccountRow label="이메일">
                    <span className="font-medium text-slate-700">{profile.email}</span>
                  </AccountRow>
                  <AccountRow label="역할">
                    <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600">
                      간병인
                    </span>
                  </AccountRow>
                  <AccountRow label="가입일">
                    <span className="text-slate-700">2026-04-29</span>
                  </AccountRow>
                  <AccountRow label="마지막 로그인" isLast>
                    <span className="text-slate-700">2026-07-03 13:27</span>
                  </AccountRow>
                </div>
              </div>
            </section>

            <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
              <CardHeader
                title="비밀번호 변경"
                description="본인 확인을 위해 현재 비밀번호를 확인한 뒤 변경할 수 있습니다."
                icon="⌕"
              />

              <div className="p-5">
                <div className="rounded-2xl bg-[#738178] px-5 py-4 text-white">
                  <p className="font-bold">● 보안을 위해 현재 비밀번호 확인이 필요합니다.</p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(true)}
                  className="mt-4 rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
                >
                  ▣ 비밀번호 변경 시작
                </button>
              </div>
            </section>
          </div>
        )}
      </main>

      {isPasswordModalOpen && (
        <PasswordChangeModal
          onClose={() => setIsPasswordModalOpen(false)}
          onComplete={() => {
            setIsPasswordModalOpen(false);
            setSaveMessage("비밀번호가 변경되었습니다. 현재는 프론트엔드 mock 동작입니다.");
          }}
        />
      )}
    </>
  );
}

function PasswordChangeModal({ onClose, onComplete }: { onClose: () => void; onComplete: () => void }) {
  const [step, setStep] = useState<PasswordStep>("verify");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [error, setError] = useState("");

  const handleVerifyPassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!currentPassword.trim()) {
      setError("현재 비밀번호를 입력해 주세요.");
      return;
    }

    setError("");
    setStep("change");
  };

  const handleChangePassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (newPassword.length < 8) {
      setError("새 비밀번호는 8자 이상이어야 합니다.");
      return;
    }

    if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setError("새 비밀번호에 영문과 숫자를 각각 포함해 주세요.");
      return;
    }

    if (newPassword === currentPassword) {
      setError("현재 비밀번호와 다른 비밀번호를 입력해 주세요.");
      return;
    }

    if (newPassword !== passwordConfirm) {
      setError("새 비밀번호 확인 값이 일치하지 않습니다.");
      return;
    }

    setError("");
    onComplete();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 px-4 py-6" role="dialog" aria-modal="true" aria-labelledby="password-modal-title">
      <button type="button" onClick={onClose} aria-label="비밀번호 변경 창 닫기" className="absolute inset-0 h-full w-full cursor-default" />

      <section className="relative z-10 w-full max-w-md rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="password-modal-title" className="text-xl font-bold text-slate-900">
              {step === "verify" ? "비밀번호 확인" : "새 비밀번호 설정"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {step === "verify" ? "현재 사용 중인 비밀번호를 입력하세요." : "사용할 새 비밀번호를 입력하세요."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-2xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="닫기"
          >
            ×
          </button>
        </div>

        {step === "verify" ? (
          <form onSubmit={handleVerifyPassword} className="mt-5">
            <PasswordInput
              label="현재 비밀번호"
              value={currentPassword}
              visible={showCurrentPassword}
              onChange={(value) => {
                setCurrentPassword(value);
                setError("");
              }}
              onToggleVisibility={() => setShowCurrentPassword((previous) => !previous)}
            />

            {error && <ModalError>{error}</ModalError>}

            <div className="mt-5 flex gap-2">
              <button type="submit" className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]">
                확인
              </button>
              <button type="button" onClick={onClose} className="rounded-xl border border-[#ddcdbd] bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]">
                취소
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
            <PasswordInput
              label="새 비밀번호"
              value={newPassword}
              visible={showNewPassword}
              onChange={(value) => {
                setNewPassword(value);
                setError("");
              }}
              onToggleVisibility={() => setShowNewPassword((previous) => !previous)}
            />
            <PasswordInput
              label="새 비밀번호 확인"
              value={passwordConfirm}
              visible={showNewPassword}
              onChange={(value) => {
                setPasswordConfirm(value);
                setError("");
              }}
              onToggleVisibility={() => setShowNewPassword((previous) => !previous)}
            />

            <div className="rounded-2xl bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-500">
              영문과 숫자를 포함해 8자 이상으로 입력해 주세요.
            </div>

            {error && <ModalError>{error}</ModalError>}

            <div className="flex flex-wrap gap-2">
              <button type="submit" className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]">
                비밀번호 변경
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("verify");
                  setNewPassword("");
                  setPasswordConfirm("");
                  setError("");
                }}
                className="rounded-xl border border-[#ddcdbd] bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
              >
                이전
              </button>
              <button type="button" onClick={onClose} className="rounded-xl border border-[#ddcdbd] bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]">
                취소
              </button>
            </div>
          </form>
        )}

        <p className="mt-5 text-xs leading-5 text-slate-400">
          실제 연동 시 현재 비밀번호는 서버에서 검증하고, 비밀번호 원문은 브라우저나 DB에 저장하지 않아야 합니다.
        </p>
      </section>
    </div>
  );
}

function PasswordInput({
  label,
  value,
  visible,
  onChange,
  onToggleVisibility,
}: {
  label: string;
  value: string;
  visible: boolean;
  onChange: (value: string) => void;
  onToggleVisibility: () => void;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">
        <span className="text-red-500">* </span>
        {label}
      </span>
      <div className="relative mt-2">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete="current-password"
          className={`${inputClassName} pr-12`}
        />
        <button
          type="button"
          onClick={onToggleVisibility}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-sm text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          aria-label={visible ? "비밀번호 숨기기" : "비밀번호 보기"}
        >
          {visible ? "숨김" : "보기"}
        </button>
      </div>
    </label>
  );
}

function ProfileAvatar({ name, imageUrl, size }: { name: string; imageUrl: string; size: "medium" | "large" }) {
  const sizeClassName = size === "large" ? "h-16 w-16 text-2xl" : "h-20 w-20 text-3xl";

  if (imageUrl) {
    return <img src={imageUrl} alt={`${name} 프로필`} className={`${sizeClassName} shrink-0 rounded-full object-cover ring-4 ring-blue-50`} />;
  }

  return (
    <div className={`flex ${sizeClassName} shrink-0 items-center justify-center rounded-full bg-[#a67c3d] font-bold text-white ring-4 ring-blue-50`}>
      {name.trim()[0] || "권"}
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold transition ${
        active ? "border-[#1f3b2d] text-[#1f3b2d]" : "border-transparent text-slate-600 hover:text-[#b85c3d]"
      }`}
    >
      {children}
    </button>
  );
}

function CardHeader({ icon, title, description }: { icon: string; title: string; description: string }) {
  return (
    <header className="border-b border-[#ead7c8] px-5 py-4">
      <div className="flex items-center gap-2">
        <span className="text-slate-700">{icon}</span>
        <h2 className="font-bold text-slate-800">{title}</h2>
      </div>
      <p className="mt-2 text-sm leading-6 text-slate-400">{description}</p>
    </header>
  );
}

function FormField({
  label,
  required = false,
  description,
  children,
}: {
  label: string;
  required?: boolean;
  description?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">
        {required && <span className="text-red-500">* </span>}
        {label}
      </span>
      <div className="mt-2">{children}</div>
      {description && <p className="mt-1 text-xs text-slate-400">{description}</p>}
    </label>
  );
}

function AccountRow({ label, children, isLast = false }: { label: string; children: ReactNode; isLast?: boolean }) {
  return (
    <div className={`grid min-h-12 grid-cols-[120px_1fr] sm:grid-cols-[180px_1fr] ${isLast ? "" : "border-b border-[#ddcdbd]"}`}>
      <div className="flex items-center border-r border-[#ddcdbd] bg-slate-50 px-4 text-sm text-slate-500">{label}</div>
      <div className="flex items-center px-4 py-3 text-sm">{children}</div>
    </div>
  );
}

function ModalError({ children }: { children: ReactNode }) {
  return <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{children}</div>;
}

const inputClassName =
  "w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-300 focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20";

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

function isValidBirthDate(value: string) {
  if (!/^(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])\/(19|20)\d{2}$/.test(value)) {
    return false;
  }

  const [month, day, year] = value.split("/").map(Number);
  const date = new Date(year, month - 1, day);

  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}
