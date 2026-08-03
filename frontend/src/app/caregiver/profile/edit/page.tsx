"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";

import {
  changeMyPassword,
  getMe,
  updateMe,
  type MeResponse,
} from "@/lib/auth";

import {
  CAREGIVER_PROFILE_UPDATED_EVENT,
  getMyCaregiverProfile,
  type CaregiverProfileResponse,
} from "../../_lib/caregiverApi";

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

const emptyProfile: ProfileForm = {
  name: "",
  email: "",
  phone: "",
  birthDate: "",
  gender: "기타",
  address: "",
};

const weekDays = [
  "월",
  "화",
  "수",
  "목",
  "금",
  "토",
  "일",
] as const;

type WeekDay = (typeof weekDays)[number];

export default function CaregiverProfileEditPage() {
  const router = useRouter();
  const [
    activeTab,
    setActiveTab,
  ] = useState<ProfileTab>("profile");

  const [
    profile,
    setProfile,
  ] = useState<ProfileForm>(emptyProfile);

  const [
    accountInfo,
    setAccountInfo,
  ] = useState<MeResponse | null>(null);

  const [
    caregiverInfo,
    setCaregiverInfo,
  ] = useState<CaregiverProfileResponse | null>(
    null
  );

  const [
    profileImage,
    setProfileImage,
  ] = useState("");

  const [
    formError,
    setFormError,
  ] = useState("");

  const [
    imageError,
    setImageError,
  ] = useState("");

  const [
    saveMessage,
    setSaveMessage,
  ] = useState("");

  const [
    loadError,
    setLoadError,
  ] = useState("");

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
    isPasswordModalOpen,
    setIsPasswordModalOpen,
  ] = useState(false);

  const [
    isOnboarding,
    setIsOnboarding,
  ] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    setIsOnboarding(
      new URLSearchParams(
        window.location.search
      ).get("onboarding") === "1"
    );
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      try {
        setIsLoading(true);
        setIsProfileLoaded(false);
        setLoadError("");
        setFormError("");
        setSaveMessage("");

        const [
          account,
          caregiver,
        ] = await Promise.all([
          getMe(),
          getMyCaregiverProfile(),
        ]);

        if (!isMounted) {
          return;
        }

        setAccountInfo(account);
        setCaregiverInfo(caregiver);

        setProfile({
          name:
            account.name?.trim() ||
            caregiver.name?.trim() ||
            "",
          email: account.email,
          phone:
            account.phone ??
            caregiver.phone ??
            "",
          birthDate:
            toBirthDateInput(
              account.birth_date ??
                caregiver.birth_date
            ),
          gender:
            toGenderInput(
              account.gender ??
                caregiver.gender
            ),
          address:
            account.address ?? "",
        });

        setIsProfileLoaded(true);
      } catch (error) {
        console.error(error);

        if (!isMounted) {
          return;
        }

        setLoadError(
          getErrorMessage(
            error,
            "프로필 정보를 불러오지 못했습니다."
          )
        );

        setIsProfileLoaded(false);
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

  const handleSaveProfile = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (
      isSaving ||
      !isProfileLoaded
    ) {
      return;
    }

    const normalizedName =
      profile.name.trim();

    const normalizedPhone =
      profile.phone.trim();

    const normalizedAddress =
      profile.address.trim();

    if (!normalizedName) {
      setFormError(
        "이름을 입력해 주세요."
      );

      return;
    }

    if (
      normalizedPhone &&
      !/^010-\d{4}-\d{4}$/.test(
        normalizedPhone
      )
    ) {
      setFormError(
        "전화번호를 010-0000-0000 형식으로 입력해 주세요."
      );

      return;
    }

    if (
      profile.birthDate &&
      !isValidBirthDate(
        profile.birthDate
      )
    ) {
      setFormError(
        "생년월일을 MM/DD/YYYY 형식으로 입력해 주세요."
      );

      return;
    }

    try {
      setIsSaving(true);
      setFormError("");
      setSaveMessage("");

      const updatedAccount =
        await updateMe({
          name: normalizedName,
          phone:
            normalizedPhone || null,
          birth_date:
            toApiBirthDate(
              profile.birthDate
            ),
          gender:
            toApiGender(
              profile.gender
            ),
          address:
            normalizedAddress || null,
        });

      setAccountInfo(updatedAccount);

      setProfile({
        name:
          updatedAccount.name?.trim() ||
          normalizedName,
        email:
          updatedAccount.email,
        phone:
          updatedAccount.phone ?? "",
        birthDate:
          toBirthDateInput(
            updatedAccount.birth_date
          ),
        gender:
          toGenderInput(
            updatedAccount.gender
          ),
        address:
          updatedAccount.address ?? "",
      });

      setSaveMessage(
        "프로필 정보가 저장되었습니다."
      );

      window.dispatchEvent(
        new Event(
          CAREGIVER_PROFILE_UPDATED_EVENT
        )
      );

      if (isOnboarding) {
        router.push("/caregiver");
      }
    } catch (error) {
      console.error(error);

      setFormError(
        getErrorMessage(
          error,
          "프로필 정보를 저장하지 못했습니다."
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <section className="mx-auto w-full max-w-4xl rounded-3xl border border-[#ead7c8] bg-white p-10 text-center shadow-sm">
        <p className="font-semibold text-slate-600">
          프로필 정보를 불러오는 중입니다.
        </p>
      </section>
    );
  }

  return (
    <>
      <main className="mx-auto w-full max-w-4xl">
        {isOnboarding && (
          <section className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#dfbca9] bg-[#fff7f2] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-bold text-slate-800">
                간병인 프로필 설정
              </p>
              <p className="mt-1 text-sm text-slate-600">
                연락처와 기본 정보를 작성하면 배정과 프로필 관리가 더 편리해집니다.
              </p>
            </div>
            <Link
              href="/caregiver"
              className="shrink-0 rounded-xl border border-[#d6b7a6] bg-white px-4 py-2 text-center text-sm font-semibold text-slate-700 hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              나중에 작성
            </Link>
          </section>
        )}

        <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <ProfileAvatar name={profile.name} imageUrl={profileImage} size="large" />

            <div className="min-w-0 flex-1">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h1 className="truncate text-2xl font-bold text-slate-900">{profile.name}</h1>
                  <p className="mt-1 text-sm text-slate-400">
                    {getRoleLabel(accountInfo?.role)}{" "}· {profile.email || "-"}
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
              계정 기본 정보와 보안 설정을 관리합니다.
            </p>
          </div>
        </section>

        <nav className="mt-5 flex overflow-x-auto border-b border-[#ddcdbd]">
          <TabButton active={activeTab === "profile"} onClick={() => setActiveTab("profile")}>
            ▣ 내 정보
          </TabButton>
          <TabButton active={activeTab === "caregiver"} onClick={() => setActiveTab("caregiver")}>
            ♙ 간병인 정보
          </TabButton>
          <TabButton active={activeTab === "account"} onClick={() => setActiveTab("account")}>
            ▣ 계정
          </TabButton>
        </nav>

        {loadError && (
          <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
            {loadError}
          </div>
        )}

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

              <div className="mt-6 flex justify-center">
                <button
                  type="submit"
                  disabled={isSaving || !isProfileLoaded}
                  className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSaving ? "저장 중..." : "▣ 저장"}
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === "caregiver" && (
          <section className="mt-5 overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
            <CardHeader
              title="간병인 정보"
              description="배정과 매칭에 사용되는 간병인 전문 프로필을 요약해서 보여줍니다."
              icon="♙"
            />

            <div className="space-y-5 p-5 sm:p-6">
              <ProfileSummarySection
                title="자기소개"
              >
                <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">
                  {caregiverInfo
                    ?.introduction
                    ?.trim() ||
                    "입력되지 않음"}
                </p>
              </ProfileSummarySection>

              <ProfileSummarySection
                title="제공 서비스"
              >
                <SummaryTags
                  values={toStringArray(
                    caregiverInfo?.services
                  )}
                />
              </ProfileSummarySection>

              <ProfileSummarySection
                title="가능 요일 및 시간대"
              >
                <AvailabilitySummary
                  availability={
                    caregiverInfo
                      ?.availability ?? {}
                  }
                />
              </ProfileSummarySection>

              <ProfileSummarySection
                title="서비스 가능 지역"
              >
                <SummaryTags
                  values={toStringArray(
                    caregiverInfo
                      ?.service_regions
                  )}
                />
              </ProfileSummarySection>

              <ProfileSummarySection
                title="기본 시급"
              >
                <p className="text-sm font-semibold text-slate-700">
                  {formatHourlyRate(
                    caregiverInfo
                      ?.base_hourly_rate
                  )}
                </p>
              </ProfileSummarySection>

              <ProfileSummarySection
                title="자격증"
              >
                <SummaryTags
                  values={toStringArray(
                    caregiverInfo
                      ?.certifications
                  )}
                />
              </ProfileSummarySection>

              <div className="flex justify-center border-t border-[#ead7c8] pt-5">
                <Link
                  href="/caregiver/profile"
                  className="inline-flex rounded-xl border border-[#ddcdbd] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
                >
                  간병인 프로필 수정
                </Link>
              </div>
            </div>
          </section>
        )}

        {activeTab === "account" && (
          <div className="mt-5 space-y-5">
            <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
              <CardHeader title="계정" description="로그인 계정과 관련된 정보입니다." icon="▣" />

              <div className="p-5">
                <div className="overflow-hidden rounded-2xl border border-[#ddcdbd]">
                  <AccountRow label="역할">
                    <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600">
                      {getRoleLabel(
                        accountInfo?.role
                      )}
                    </span>
                  </AccountRow>
                  
                  <AccountRow label="이메일">
                    <span className="break-all font-medium text-slate-700">
                      {accountInfo?.email || "-"}
                    </span>
                  </AccountRow>

                  

                  <AccountRow label="가입일">
                    <span className="text-slate-700">
                      {formatAccountDate(
                        accountInfo?.created_at
                      )}
                    </span>
                  </AccountRow>

                  <AccountRow label="최근 수정일">
                    <span className="text-slate-700">
                      {formatAccountDate(
                        accountInfo?.updated_at
                      )}
                    </span>
                  </AccountRow>

                  <AccountRow
                    label="마지막 로그인"
                    isLast
                  >
                    <span className="text-slate-700">
                      {formatAccountDate(
                        accountInfo?.last_login_at
                      )}
                    </span>
                  </AccountRow>
                </div>
              </div>
            </section>

            <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
              <div className="flex flex-col gap-4 border-b border-[#ead7c8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-700" aria-hidden="true">
                      ⌕
                    </span>

                    <h2 className="font-bold text-slate-800">
                      비밀번호 변경
                    </h2>
                  </div>

                  <p className="mt-2 text-sm leading-6 text-slate-400">
                    본인 확인을 위해 현재 비밀번호를 확인한 뒤 변경할 수 있습니다.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setIsPasswordModalOpen(true)
                  }
                  className="shrink-0 self-start rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] sm:self-center"
                >
                  ▣ 비밀번호 변경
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
            setSaveMessage("비밀번호가 변경되었습니다.");
          }}
        />
      )}
    </>
  );
}

function PasswordChangeModal({
  onClose,
  onComplete,
}: {
  onClose: () => void;
  onComplete: () => void;
}) {
  const [
    step,
    setStep,
  ] = useState<PasswordStep>(
    "verify"
  );

  const [
    currentPassword,
    setCurrentPassword,
  ] = useState("");

  const [
    newPassword,
    setNewPassword,
  ] = useState("");

  const [
    passwordConfirm,
    setPasswordConfirm,
  ] = useState("");

  const [
    showCurrentPassword,
    setShowCurrentPassword,
  ] = useState(false);

  const [
    showNewPassword,
    setShowNewPassword,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState("");

  const [
    isSubmitting,
    setIsSubmitting,
  ] = useState(false);

  const handleVerifyPassword = (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!currentPassword.trim()) {
      setError(
        "현재 비밀번호를 입력해 주세요."
      );

      return;
    }

    setError("");
    setStep("change");
  };

  const handleChangePassword = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (
      isSubmitting
    ) {
      return;
    }

    if (newPassword.length < 8) {
      setError(
        "새 비밀번호는 8자 이상이어야 합니다."
      );

      return;
    }

    if (
      !/[A-Za-z]/.test(
        newPassword
      ) ||
      !/\d/.test(
        newPassword
      )
    ) {
      setError(
        "새 비밀번호에 영문과 숫자를 각각 포함해 주세요."
      );

      return;
    }

    if (
      newPassword ===
      currentPassword
    ) {
      setError(
        "현재 비밀번호와 다른 비밀번호를 입력해 주세요."
      );

      return;
    }

    if (
      newPassword !==
      passwordConfirm
    ) {
      setError(
        "새 비밀번호 확인 값이 일치하지 않습니다."
      );

      return;
    }

    try {
      setIsSubmitting(true);
      setError("");

      await changeMyPassword({
        current_password:
          currentPassword,
        new_password:
          newPassword,
      });

      onComplete();
    } catch (requestError) {
      console.error(
        requestError
      );

      setError(
        getErrorMessage(
          requestError,
          "비밀번호를 변경하지 못했습니다."
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="password-modal-title"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="비밀번호 변경 창 닫기"
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <section className="relative z-10 w-full max-w-md rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="password-modal-title"
              className="text-xl font-bold text-slate-900"
            >
              {step === "verify"
                ? "현재 비밀번호 입력"
                : "새 비밀번호 설정"}
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-400">
              {step === "verify"
                ? "현재 사용 중인 비밀번호를 입력하세요."
                : "사용할 새 비밀번호를 입력하세요."}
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
          <form
            onSubmit={
              handleVerifyPassword
            }
            className="mt-5"
          >
            <PasswordInput
              label="현재 비밀번호"
              value={currentPassword}
              visible={
                showCurrentPassword
              }
              onChange={(value) => {
                setCurrentPassword(
                  value
                );

                setError("");
              }}
              onToggleVisibility={() =>
                setShowCurrentPassword(
                  (previous) =>
                    !previous
                )
              }
            />

            {error && (
              <ModalError>
                {error}
              </ModalError>
            )}

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                type="submit"
                className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
              >
                확인
              </button>

              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#ddcdbd] bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
              >
                취소
              </button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={
              handleChangePassword
            }
            className="mt-5 space-y-4"
          >
            <PasswordInput
              label="새 비밀번호"
              value={newPassword}
              visible={
                showNewPassword
              }
              onChange={(value) => {
                setNewPassword(value);
                setError("");
              }}
              onToggleVisibility={() =>
                setShowNewPassword(
                  (previous) =>
                    !previous
                )
              }
            />

            <PasswordInput
              label="새 비밀번호 확인"
              value={
                passwordConfirm
              }
              visible={
                showNewPassword
              }
              onChange={(value) => {
                setPasswordConfirm(
                  value
                );

                setError("");
              }}
              onToggleVisibility={() =>
                setShowNewPassword(
                  (previous) =>
                    !previous
                )
              }
            />

            <div className="rounded-2xl bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-500">
              영문과 숫자를 포함해
              8자 이상으로 입력해
              주세요.
            </div>

            {error && (
              <ModalError>
                {error}
              </ModalError>
            )}

            <div className="flex flex-wrap gap-2 justify-center">
              <button
                type="submit"
                disabled={
                  isSubmitting
                }
                className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting
                  ? "변경 중..."
                  : "비밀번호 변경"}
              </button>

              <button
                type="button"
                disabled={
                  isSubmitting
                }
                onClick={onClose}
                className="rounded-xl border border-[#ddcdbd] bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d] disabled:cursor-not-allowed disabled:opacity-60"
              >
                취소
              </button>
            </div>
          </form>
        )}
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

  function ProfileSummarySection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
      <h3 className="text-sm font-bold text-slate-800">
        {title}
      </h3>

      <div className="mt-3">
        {children}
      </div>
    </section>
  );
}

function SummaryTags({
  values,
}: {
  values: string[];
}) {
  if (values.length === 0) {
    return (
      <p className="text-sm text-slate-400">
        입력되지 않음
      </p>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {values.map((value) => (
        <span
          key={value}
          className="rounded-lg border border-[#ddcdbd] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
        >
          {value}
        </span>
      ))}
    </div>
  );
}

function AvailabilitySummary({
  availability,
}: {
  availability: Record<
    string,
    unknown
  >;
}) {
  const rows =
    getAvailabilityRows(
      availability
    );

  if (rows.length === 0) {
    return (
      <p className="text-sm text-slate-400">
        입력되지 않음
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {rows.map((row) => (
        <div
          key={row}
          className="rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm text-slate-700"
        >
          {row}
        </div>
      ))}
    </div>
  );
}

function getAvailabilityRows(
  availability: Record<
    string,
    unknown
  >
) {
  const aliases: Record<
    WeekDay,
    string[]
  > = {
    월: [
      "월",
      "월요일",
      "mon",
      "monday",
    ],
    화: [
      "화",
      "화요일",
      "tue",
      "tuesday",
    ],
    수: [
      "수",
      "수요일",
      "wed",
      "wednesday",
    ],
    목: [
      "목",
      "목요일",
      "thu",
      "thursday",
    ],
    금: [
      "금",
      "금요일",
      "fri",
      "friday",
    ],
    토: [
      "토",
      "토요일",
      "sat",
      "saturday",
    ],
    일: [
      "일",
      "일요일",
      "sun",
      "sunday",
    ],
  };

  const normalizedEntries =
    Object.entries(
      availability
    ).reduce<
      Record<string, unknown>
    >(
      (
        result,
        [key, value]
      ) => {
        result[
          key.trim().toLowerCase()
        ] = value;

        return result;
      },
      {}
    );

  return weekDays.flatMap(
    (day) => {
      const rawHours =
        aliases[day]
          .map(
            (alias) =>
              normalizedEntries[
                alias.toLowerCase()
              ]
          )
          .find(Array.isArray);

      const hours =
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
                      hour >= 0 &&
                      hour <= 23
                  )
              )
            ).sort(
              (
                first,
                second
              ) =>
                first - second
            )
          : [];

      if (
        hours.length === 0
      ) {
        return [];
      }

      return [
        `${day}요일 ${formatHourRanges(
          hours
        )}`,
      ];
    }
  );
}

function formatHourRanges(
  hours: number[]
) {
  const ranges: string[] = [];

  let rangeStart =
    hours[0];

  let previousHour =
    hours[0];

  for (
    let index = 1;
    index < hours.length;
    index += 1
  ) {
    const currentHour =
      hours[index];

    if (
      currentHour ===
      previousHour + 1
    ) {
      previousHour =
        currentHour;

      continue;
    }

    ranges.push(
      `${formatHour(
        rangeStart
      )}~${formatHour(
        previousHour + 1
      )}`
    );

    rangeStart =
      currentHour;

    previousHour =
      currentHour;
  }

  ranges.push(
    `${formatHour(
      rangeStart
    )}~${formatHour(
      previousHour + 1
    )}`
  );

  return ranges.join(", ");
}

function formatHour(
  hour: number
) {
  const normalizedHour =
    hour === 24
      ? 24
      : Math.max(
          0,
          Math.min(
            hour,
            23
          )
        );

  return `${String(
    normalizedHour
  ).padStart(
    2,
    "0"
  )}:00`;
}

function toStringArray(
  value: unknown
) {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(
    new Set(
      value
        .filter(
          (
            item
          ): item is string =>
            typeof item ===
              "string" &&
            item.trim().length >
              0
        )
        .map((item) =>
          item.trim()
        )
    )
  );
}

function formatHourlyRate(
  value:
    | string
    | number
    | null
    | undefined
) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "입력되지 않음";
  }

  const numberValue =
    Number(value);

  if (
    !Number.isFinite(
      numberValue
    )
  ) {
    return "입력되지 않음";
  }

  return `${Math.trunc(
    numberValue
  ).toLocaleString(
    "ko-KR"
  )}원`;
}

function toBirthDateInput(
  value:
    | string
    | null
    | undefined
) {
  if (!value) {
    return "";
  }

  const match =
    /^(\d{4})-(\d{2})-(\d{2})$/.exec(
      value
    );

  if (!match) {
    return "";
  }

  const [
    ,
    year,
    month,
    day,
  ] = match;

  return `${month}/${day}/${year}`;
}

function toApiBirthDate(
  value: string
): string | null {
  if (!value) {
    return null;
  }

  const [
    month,
    day,
    year,
  ] = value.split("/");

  return `${year}-${month}-${day}`;
}

function toGenderInput(
  value:
    | string
    | null
    | undefined
): Gender {
  const normalized =
    value
      ?.trim()
      .toUpperCase() ?? "";

  if (
    normalized === "MALE" ||
    normalized === "M" ||
    value === "남자" ||
    value === "남"
  ) {
    return "남자";
  }

  if (
    normalized === "FEMALE" ||
    normalized === "F" ||
    value === "여자" ||
    value === "여"
  ) {
    return "여자";
  }

  return "기타";
}

function toApiGender(
  value: Gender
) {
  if (value === "남자") {
    return "MALE";
  }

  if (value === "여자") {
    return "FEMALE";
  }

  return "OTHER";
}

function getRoleLabel(
  role:
    | MeResponse["role"]
    | undefined
) {
  if (role === "CAREGIVER") {
    return "간병인";
  }

  if (role === "GUARDIAN") {
    return "보호자";
  }

  if (role === "ADMIN") {
    return "관리자";
  }

  return "사용자";
}

function formatAccountDate(
  value:
    | string
    | null
    | undefined
) {
  if (!value) {
    return "기록 없음";
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "기록 없음";
  }

  return new Intl.DateTimeFormat(
    "ko-KR",
    {
      timeZone:
        "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }
  ).format(date);
}

function getErrorMessage(
  error: unknown,
  fallbackMessage: string
) {
  if (
    error instanceof Error &&
    error.message.trim()
  ) {
    return error.message;
  }

  return fallbackMessage;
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
