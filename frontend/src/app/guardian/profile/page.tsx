"use client";

import { apiClient } from "@/lib/apiClient";
import {changeMyPassword,} from "@/lib/auth";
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

type ProfileTab = "profile" | "patients" | "account";
type Gender = "남자" | "여자" | "기타";
type PasswordStep = "verify" | "change";
type UserRole = "ADMIN" | "GUARDIAN" | "CAREGIVER";

type UserMeResponse = {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  birth_date: string | null;
  gender: string | null;
  address: string | null;
  role: UserRole;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
  last_login_at: string | null;
};

type ProfileForm = {
  name: string;
  email: string;
  phone: string;
  birthDate: string;
  gender: Gender;
  address: string;
};

type ManagedPatient = {
  id: string;
  name: string;
  age: string;
  gender: string;
  condition: string;
};

type PatientApiResponse = {
  id: string;
  guardian_id: string;
  name: string;
  birth_date: string | null;
  gender: string | null;
  relation: string | null;
  phone: string | null;
  diagnosis: string | null;
  address: string | null;
  memo: string | null;
  care_status: string;
  profile: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};

const initialProfile: ProfileForm = {
  name: "",
  email: "",
  phone: "",
  birthDate: "",
  gender: "기타",
  address: "",
};

function getAgeText(birthDate: string | null) {
  if (!birthDate) {
    return "나이 미입력";
  }

  const birth = new Date(birthDate);
  const today = new Date();

  if (Number.isNaN(birth.getTime())) {
    return "나이 미입력";
  }

  let age = today.getFullYear() - birth.getFullYear();
  const hasBirthdayPassed =
    today.getMonth() > birth.getMonth() ||
    (today.getMonth() === birth.getMonth() &&
      today.getDate() >= birth.getDate());

  if (!hasBirthdayPassed) {
    age -= 1;
  }

  return `만 ${age}세`;
}

function mapPatientToManagedPatient(patient: PatientApiResponse): ManagedPatient {
  return {
    id: patient.id,
    name: patient.name,
    age: getAgeText(patient.birth_date),
    gender: patient.gender ?? "성별 미입력",
    condition: patient.diagnosis ?? "진단 정보 없음",
  };
}

function toProfileGender(value: string | null): Gender {
  if (value === "남자" || value === "여자" || value === "기타") {
    return value;
  }

  return "기타";
}

function toRoleLabel(role: UserRole) {
  const labels: Record<UserRole, string> = {
    ADMIN: "관리자",
    GUARDIAN: "보호자",
    CAREGIVER: "간병인",
  };

  return labels[role];
}

function formatDateTime(
  value:
    | string
    | null
    | undefined
) {
  if (!value) {
    return "기록 없음";
  }

  const date = new Date(value);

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
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }
  ).format(date);
}

export default function GuardianProfilePage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ProfileTab>("profile");
  const [profile, setProfile] = useState<ProfileForm>(initialProfile);
  const [userRole, setUserRole] = useState<UserRole>("GUARDIAN");
  const [createdAt, setCreatedAt] = useState("");
  const [updatedAt, setUpdatedAt] = useState("");
  const [lastLoginAt,setLastLoginAt,] = useState<string | null>(null);
  const [profileImage, setProfileImage] = useState("");
  const [formError, setFormError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [imageError, setImageError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isOnboarding, setIsOnboarding] = useState(false);
  const [managedPatients, setManagedPatients] = useState<ManagedPatient[]>([]);
  const [isPatientsLoading, setIsPatientsLoading] = useState(false);

  useEffect(() => {
    setIsOnboarding(
      new URLSearchParams(window.location.search).get("onboarding") === "1"
    );
  }, []);
  const [patientsErrorMessage, setPatientsErrorMessage] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    async function fetchProfile() {
      try {
        setIsLoading(true);

        const me = await apiClient<UserMeResponse>("/api/auth/me");

        setProfile({
          name: me.name ?? "",
          email: me.email,
          phone: me.phone ?? "",
          birthDate: toBirthDateInput(me.birth_date),
          gender: toProfileGender(me.gender),
          address: me.address ?? "",
        });

        setUserRole(me.role);
        setCreatedAt(me.created_at);
        setUpdatedAt(me.updated_at);
        setLastLoginAt(me.last_login_at);
        setFormError("");
      } catch (error) {
        console.error(error);
        setFormError("프로필 정보를 불러오지 못했습니다. 로그인 상태를 확인해 주세요.");
      } finally {
        setIsLoading(false);
      }
    }

    void fetchProfile();
  }, []);

  useEffect(() => {
    if (activeTab !== "patients") {
      return;
    }

    async function fetchManagedPatients() {
      try {
        setIsPatientsLoading(true);
        setPatientsErrorMessage("");

        const patients = await apiClient<PatientApiResponse[]>("/api/patients/");

        setManagedPatients(patients.map(mapPatientToManagedPatient));
      } catch (error) {
        console.error(error);
        setPatientsErrorMessage(
          "관리 환자 목록을 불러오지 못했습니다. 로그인 상태를 확인해 주세요."
        );
      } finally {
        setIsPatientsLoading(false);
      }
    }

    void fetchManagedPatients();
  }, [activeTab]);

  const handleProfileChange = (
    key: keyof ProfileForm,
    value: string
  ) => {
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

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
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

    setIsSaving(true);
    setFormError("");
    setSaveMessage("");

    try {
      const updatedProfile = await apiClient<UserMeResponse>("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          name: profile.name.trim(),
          phone: profile.phone || null,
          birth_date: toApiBirthDate(profile.birthDate),
          gender: profile.gender || null,
          address: profile.address || null,
        }),
      });

      setProfile({
        name: updatedProfile.name ?? "",
        email: updatedProfile.email,
        phone: updatedProfile.phone ?? "",
        birthDate:toBirthDateInput(updatedProfile.birth_date),
        gender: toProfileGender(updatedProfile.gender),
        address: updatedProfile.address ?? "",
      });

      setUserRole(updatedProfile.role);
      setCreatedAt(updatedProfile.created_at);
      setUpdatedAt(updatedProfile.updated_at);
      setLastLoginAt(updatedProfile.last_login_at);
      setSaveMessage("프로필 정보가 저장되었습니다.");
      window.dispatchEvent(new Event("user-profile-updated"));

      if (isOnboarding) {
        router.push("/guardian");
      }
    } catch (error) {
      console.error(error);
      setFormError("프로필 정보 저장에 실패했습니다. 백엔드 서버와 로그인 상태를 확인해 주세요.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-4xl">
        <section className="rounded-3xl border border-[#ead7c8] bg-white p-10 text-center shadow-sm">
          <p className="font-bold text-slate-700">
            프로필 정보를 불러오는 중입니다.
          </p>
        </section>
      </main>
    );
  }

  return (
    <>
      <main className="mx-auto w-full max-w-4xl">
        {isOnboarding && (
          <section className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#dfbca9] bg-[#fff7f2] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-bold text-slate-800">보호자 프로필 설정</p>
              <p className="mt-1 text-sm text-slate-600">
                연락처와 기본 정보를 작성하면 서비스 이용이 더 편리해집니다.
              </p>
            </div>
            <Link
              href="/guardian"
              className="shrink-0 rounded-xl border border-[#d6b7a6] bg-white px-4 py-2 text-center text-sm font-semibold text-slate-700 hover:border-[#b85c3d] hover:text-[#b85c3d]"
            >
              나중에 작성
            </Link>
          </section>
        )}

        <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <ProfileAvatar
              name={profile.name}
              imageUrl={profileImage}
              size="large"
            />

            <div className="min-w-0 flex-1">
              <h1 className="truncate text-2xl font-bold text-slate-900">
                {profile.name}
              </h1>

              <p className="mt-1 text-sm text-slate-400">
                {toRoleLabel(userRole)} · {profile.email}
              </p>

              
            </div>
            <span className="w-fit rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-bold text-green-700">
                  프로필 수정
            </span>
          </div>

          <div className="mt-5 border-t border-[#ead7c8] pt-4">
            <p className="text-sm text-slate-400">
              계정 기본 정보와 보안 설정을 관리합니다.
            </p>
          </div>
        </section>

        <nav className="mt-5 flex overflow-x-auto border-b border-[#ddcdbd]">
          <TabButton
            active={activeTab === "profile"}
            onClick={() => setActiveTab("profile")}
          >
            ▣ 내 정보
          </TabButton>

          <TabButton
            active={activeTab === "patients"}
            onClick={() => setActiveTab("patients")}
          >
            ♙ 관리 환자
          </TabButton>

          <TabButton
            active={activeTab === "account"}
            onClick={() => setActiveTab("account")}
          >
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
            <CardHeader
              title="기본 정보"
              description="이름 · 전화번호 · 프로필 사진"
              icon="▣"
            />

            <form onSubmit={handleSaveProfile} className="p-5 sm:p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <ProfileAvatar
                  name={profile.name}
                  imageUrl={profileImage}
                  size="medium"
                />

                <div>
                  <p className="font-bold text-slate-800">프로필 사진</p>

                  <p className="mt-2 text-sm leading-6 text-slate-400">
                    현재 사진은 화면 미리보기만 지원합니다. 이미지 저장은 추후 파일 업로드 기능에서 연결합니다.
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

                  {imageError && (
                    <p className="mt-2 text-xs text-red-500">{imageError}</p>
                  )}
                </div>
              </div>

              <div className="mt-6 grid gap-5 md:grid-cols-2">
                <FormField label="이름" required>
                  <input
                    value={profile.name}
                    onChange={(event) =>
                      handleProfileChange("name", event.target.value)
                    }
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
                            className="w-full cursor-not-allowed rounded-xl border border-slate-300 bg-slate-200 px-4 py-3 pr-11 text-sm font-medium text-slate-500 opacity-100 outline-none"/>

                            <span
                                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                                aria-hidden="true">🔒 
                            </span>
                    </div>
                </FormField>

                <FormField label="전화번호">
                  <input
                    value={profile.phone}
                    onChange={(event) =>
                      handleProfileChange(
                        "phone",
                        formatPhoneNumber(event.target.value)
                      )
                    }
                    placeholder="010-0000-0000"
                    maxLength={13}
                    inputMode="numeric"
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="생년월일">
                  <input
                    value={profile.birthDate}
                    onChange={(event) =>
                      handleProfileChange(
                        "birthDate",
                        formatBirthDate(
                          event.target.value
                        )
                      )
                    }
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
                    onChange={(event) =>
                      handleProfileChange("address", event.target.value)
                    }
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

              <div className="mt-8 flex justify-center">
              <button
                type="submit"
                disabled={isSaving}
                className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSaving ? "저장 중..." : "▣ 저장"}
              </button>
            </div>
            </form>
          </section>
        )}

        {activeTab === "patients" && (
          <section className="mt-5 overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
            <CardHeader
              title="관리 중인 환자"
              description="내가 등록하고 관리하고 있는 환자 목록입니다. 카드를 누르면 상세 페이지로 이동합니다."
              icon="♙"
            />

            <div className="p-5">
              {isPatientsLoading && (
                <div className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-6 text-center text-sm font-semibold text-slate-500">
                  관리 환자 목록을 불러오는 중입니다.
                </div>
              )}

              {!isPatientsLoading && patientsErrorMessage && (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-6 text-center text-sm font-semibold text-red-600">
                  {patientsErrorMessage}
                </div>
              )}

              {!isPatientsLoading &&
                !patientsErrorMessage &&
                managedPatients.length === 0 && (
                  <div className="rounded-2xl border border-[#ead7c8] bg-[#fffaf6] px-4 py-8 text-center">
                    <p className="font-bold text-slate-700">등록된 환자가 없습니다.</p>
                    <p className="mt-2 text-sm text-slate-400">
                      환자 관리 메뉴에서 환자를 먼저 등록해 주세요.
                    </p>

                    <Link
                      href="/guardian/patients/new"
                      className="mt-4 inline-flex rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#a64f34]"
                    >
                      환자 등록하기
                    </Link>
                  </div>
                )}

              {!isPatientsLoading &&
                !patientsErrorMessage &&
                managedPatients.length > 0 && (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {managedPatients.map((patient) => (
                      <Link
                        key={patient.id}
                        href={`/guardian/patients/${patient.id}`}
                        className="group rounded-2xl border border-[#ead7c8] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#b85c3d] hover:shadow-md"
                      >
                        <div className="flex items-center gap-4">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-50 text-lg font-bold text-blue-500">
                            {patient.name[0]}
                          </div>

                          <div className="min-w-0">
                            <h3 className="truncate font-bold text-slate-800 transition group-hover:text-[#b85c3d]">
                              {patient.name}
                            </h3>

                            <p className="mt-1 text-sm text-slate-500">
                              {patient.age} · {patient.gender}
                            </p>

                            <p className="mt-1 truncate text-xs text-slate-400">
                              {patient.condition}
                            </p>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
            </div>
          </section>
        )}

        {activeTab === "account" && (
          <div className="mt-5 space-y-5">
            <section className="overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
              <CardHeader
                title="계정"
                description="로그인 계정과 관련된 정보입니다."
                icon="▣"
              />

              <div className="p-5">
                <div className="overflow-hidden rounded-2xl border border-[#ddcdbd]">
                  <AccountRow label="역할">
                    <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600">
                      {toRoleLabel(userRole)}
                    </span>
                  </AccountRow>
                  <AccountRow label="이메일">
                    <span className="font-medium text-slate-700">
                      {profile.email}
                    </span>
                  </AccountRow>

                  

                  <AccountRow label="가입일">
                    <span className="text-slate-700">{formatDateTime(createdAt)}</span>
                  </AccountRow>

                  <AccountRow label="최근 수정일">
                    <span className="text-slate-700">
                      {formatDateTime(
                        updatedAt
                      )}
                    </span>
                  </AccountRow>

                  <AccountRow
                    label="마지막 로그인"
                    isLast
                  >
                    <span className="text-slate-700">
                      {formatDateTime(
                        lastLoginAt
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
            setSaveMessage(
              "비밀번호가 변경되었습니다."
            );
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
  const [step, setStep] = useState<PasswordStep>("verify");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting,setIsSubmitting,] = useState(false);

  const handleVerifyPassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!currentPassword.trim()) {
      setError("현재 비밀번호를 입력해 주세요.");
      return;
    }

    setError("");
    setStep("change");
  };

  const handleChangePassword = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    if (
      newPassword.length < 8
    ) {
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
              {step === "verify" ? "비밀번호 확인" : "새 비밀번호 설정"}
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
          <form onSubmit={handleVerifyPassword} className="mt-5">
            <PasswordInput
              label="현재 비밀번호"
              value={currentPassword}
              visible={showCurrentPassword}
              onChange={(value) => {
                setCurrentPassword(value);
                setError("");
              }}
              onToggleVisibility={() =>
                setShowCurrentPassword((previous) => !previous)
              }
            />

            {error && <ModalError>{error}</ModalError>}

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
          <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
            <PasswordInput
              label="새 비밀번호"
              value={newPassword}
              visible={showNewPassword}
              onChange={(value) => {
                setNewPassword(value);
                setError("");
              }}
              onToggleVisibility={() =>
                setShowNewPassword((previous) => !previous)
              }
            />

            <PasswordInput
              label="새 비밀번호 확인"
              value={passwordConfirm}
              visible={showNewPassword}
              onChange={(value) => {
                setPasswordConfirm(value);
                setError("");
              }}
              onToggleVisibility={() =>
                setShowNewPassword((previous) => !previous)
              }
            />

            <div className="rounded-2xl bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-500">
              영문과 숫자를 포함해 8자 이상으로 입력해 주세요.
            </div>

            {error && <ModalError>{error}</ModalError>}

            <div className="flex flex-wrap gap-2 justify-center">
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting
                  ? "변경 중..."
                  : "비밀번호 변경"}
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="rounded-xl border border-[#ddcdbd] bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:text-[#b85c3d]"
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

function ProfileAvatar({
  name,
  imageUrl,
  size,
}: {
  name: string;
  imageUrl: string;
  size: "medium" | "large";
}) {
  const sizeClassName =
    size === "large"
      ? "h-16 w-16 text-2xl"
      : "h-20 w-20 text-3xl";

  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={`${name} 프로필`}
        className={`${sizeClassName} shrink-0 rounded-full object-cover ring-4 ring-blue-50`}
      />
    );
  }

  return (
    <div
      className={`flex ${sizeClassName} shrink-0 items-center justify-center rounded-full bg-blue-500 font-bold text-white ring-4 ring-blue-50`}
    >
      {name.trim()[0] || "홍"}
    </div>
  );
}

function TabButton({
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

function CardHeader({
  icon,
  title,
  description,
}: {
  icon: string;
  title: string;
  description: string;
}) {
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

      {description && (
        <p className="mt-1 text-xs text-slate-400">{description}</p>
      )}
    </label>
  );
}

function AccountRow({
  label,
  children,
  isLast = false,
}: {
  label: string;
  children: ReactNode;
  isLast?: boolean;
}) {
  return (
    <div
      className={`grid min-h-12 grid-cols-[120px_1fr] sm:grid-cols-[180px_1fr] ${
        isLast ? "" : "border-b border-[#ddcdbd]"
      }`}
    >
      <div className="flex items-center border-r border-[#ddcdbd] bg-slate-50 px-4 text-sm text-slate-500">
        {label}
      </div>

      <div className="flex items-center px-4 py-3 text-sm">{children}</div>
    </div>
  );
}

function ModalError({ children }: { children: ReactNode }) {
  return (
    <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
      {children}
    </div>
  );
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

function isValidBirthDate(value: string) {
  if (
    !/^(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])\/(19|20)\d{2}$/.test(
      value
    )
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
