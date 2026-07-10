"use client";

import { apiClient } from "@/lib/apiClient";
import {
  useEffect,
  useState,
  type FormEvent,
} from "react";

type Gender = "남자" | "여자" | "기타";
type UserRole = "USER" | "ADMIN" | "GUARDIAN" | "CAREGIVER";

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
};

type ProfileForm = {
  name: string;
  email: string;
  phone: string;
  birthDate: string;
  gender: Gender;
  address: string;
};

const initialProfile: ProfileForm = {
  name: "",
  email: "",
  phone: "",
  birthDate: "",
  gender: "기타",
  address: "",
};

const inputClassName =
  "w-full rounded-xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-300 focus:border-[#b85c3d] focus:ring-2 focus:ring-[#f3ded3]";

function toProfileGender(value: string | null): Gender {
  if (value === "남자" || value === "여자" || value === "기타") {
    return value;
  }

  return "기타";
}

function toRoleLabel(role: UserRole) {
  const roleLabelMap: Record<UserRole, string> = {
    USER: "일반",
    ADMIN: "관리자",
    GUARDIAN: "보호자",
    CAREGIVER: "간병인",
  };

  return roleLabelMap[role];
}

function formatDateTime(value: string) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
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

function getFallbackNameFromEmail(email: string) {
  return email.split("@")[0] || "간병인";
}

export default function CoordinatorProfilePage() {
  const [profile, setProfile] = useState<ProfileForm>(initialProfile);
  const [userRole, setUserRole] = useState<UserRole>("CAREGIVER");
  const [createdAt, setCreatedAt] = useState("");
  const [updatedAt, setUpdatedAt] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    async function fetchProfile() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const me = await apiClient<UserMeResponse>("/api/auth/me");

        setProfile({
          name: me.name ?? "",
          email: me.email,
          phone: me.phone ?? "",
          birthDate: me.birth_date ?? "",
          gender: toProfileGender(me.gender),
          address: me.address ?? "",
        });

        setUserRole(me.role);
        setCreatedAt(me.created_at);
        setUpdatedAt(me.updated_at);
      } catch (error) {
        console.error(error);

        setErrorMessage(
          "프로필 정보를 불러오지 못했습니다. 로그인 상태와 백엔드 서버를 확인해 주세요."
        );
      } finally {
        setIsLoading(false);
      }
    }

    void fetchProfile();
  }, []);

  function handleProfileChange<K extends keyof ProfileForm>(
    key: K,
    value: ProfileForm[K]
  ) {
    setProfile((previous) => ({
      ...previous,
      [key]: value,
    }));

    setErrorMessage("");
    setSaveMessage("");
  }

  async function handleSaveProfile(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!profile.name.trim()) {
      setErrorMessage("이름을 입력해 주세요.");
      return;
    }

    if (
      profile.phone &&
      !/^010-\d{4}-\d{4}$/.test(profile.phone)
    ) {
      setErrorMessage(
        "전화번호를 010-0000-0000 형식으로 입력해 주세요."
      );
      return;
    }

    try {
      setIsSaving(true);
      setErrorMessage("");
      setSaveMessage("");

      const updatedProfile =
        await apiClient<UserMeResponse>("/api/auth/me", {
          method: "PATCH",
          body: JSON.stringify({
            name: profile.name.trim(),
            phone: profile.phone || null,
            birth_date: profile.birthDate || null,
            gender: profile.gender || null,
            address: profile.address.trim() || null,
          }),
        });

      setProfile({
        name: updatedProfile.name ?? "",
        email: updatedProfile.email,
        phone: updatedProfile.phone ?? "",
        birthDate: updatedProfile.birth_date ?? "",
        gender: toProfileGender(updatedProfile.gender),
        address: updatedProfile.address ?? "",
      });

      setUserRole(updatedProfile.role);
      setCreatedAt(updatedProfile.created_at);
      setUpdatedAt(updatedProfile.updated_at);

      setSaveMessage("프로필 정보가 저장되었습니다.");

      window.dispatchEvent(
        new Event("user-profile-updated")
      );
    } catch (error) {
      console.error(error);

      setErrorMessage(
        "프로필 정보를 저장하지 못했습니다. 백엔드 서버와 로그인 상태를 확인해 주세요."
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return (
      <section className="mx-auto max-w-4xl rounded-3xl border border-[#ead7c8] bg-white p-10 text-center shadow-sm">
        <p className="font-semibold text-slate-600">
          프로필 정보를 불러오는 중입니다.
        </p>
      </section>
    );
  }

  const displayName =
    profile.name.trim() ||
    getFallbackNameFromEmail(profile.email);

  const profileInitial =
    displayName.trim()[0] ?? "간";

  return (
    <main className="mx-auto w-full max-w-4xl">
      <section className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#f3ded3] text-2xl font-bold text-[#b85c3d]">
            {profileInitial}
          </div>

          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#b85c3d]">
              CareAdvisor 간병인
            </p>

            <h1 className="mt-1 truncate text-2xl font-bold text-slate-900">
              {displayName} 간병인님
            </h1>

            <p className="mt-1 truncate text-sm text-slate-400">
              {profile.email}
            </p>
          </div>
        </div>

        <p className="mt-5 border-t border-[#ead7c8] pt-4 text-sm text-slate-500">
          간병인 계정의 기본 정보와 계정 정보를 관리합니다.
        </p>
      </section>

      {saveMessage && (
        <div className="mt-5 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-700">
          {saveMessage}
        </div>
      )}

      {errorMessage && (
        <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
          {errorMessage}
        </div>
      )}

      <section className="mt-5 overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] bg-[#fffaf6] px-6 py-5">
          <h2 className="text-xl font-bold text-slate-900">
            기본 정보
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            이름, 연락처, 생년월일, 성별 및 주소를 수정할 수 있습니다.
          </p>
        </div>

        <form
          onSubmit={handleSaveProfile}
          className="p-5 sm:p-6"
        >
          <div className="grid gap-5 md:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                이름 <span className="text-red-500">*</span>
              </span>

              <input
                value={profile.name}
                onChange={(event) =>
                  handleProfileChange(
                    "name",
                    event.target.value
                  )
                }
                placeholder="이름 입력"
                className={inputClassName}
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                이메일
              </span>

              <div className="relative">
                <input
                  value={profile.email}
                  disabled
                  aria-disabled="true"
                  className="w-full cursor-not-allowed rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 pr-11 text-sm font-medium text-slate-500 outline-none"
                />

                <span
                  className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                >
                  🔒
                </span>
              </div>

              <p className="mt-2 text-xs text-slate-400">
                이메일은 계정 식별 정보이므로 변경할 수 없습니다.
              </p>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                전화번호
              </span>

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
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                생년월일
              </span>

              <input
                type="date"
                value={profile.birthDate}
                onChange={(event) =>
                  handleProfileChange(
                    "birthDate",
                    event.target.value
                  )
                }
                className={inputClassName}
              />
            </label>

            <div>
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                성별
              </span>

              <div className="inline-flex overflow-hidden rounded-xl border border-[#ddcdbd]">
                {(
                  ["남자", "여자", "기타"] as Gender[]
                ).map((gender) => (
                  <button
                    key={gender}
                    type="button"
                    onClick={() =>
                      handleProfileChange("gender", gender)
                    }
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
            </div>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                주소
              </span>

              <input
                value={profile.address}
                onChange={(event) =>
                  handleProfileChange(
                    "address",
                    event.target.value
                  )
                }
                placeholder="시/도 · 구 · 동 또는 상세 주소"
                className={inputClassName}
              />
            </label>
          </div>

          <div className="mt-8 flex justify-center">
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-[#b85c3d] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? "저장 중..." : "프로필 저장"}
            </button>
          </div>
        </form>
      </section>

      <section className="mt-5 overflow-hidden rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
        <div className="border-b border-[#ead7c8] bg-[#fffaf6] px-6 py-5">
          <h2 className="text-xl font-bold text-slate-900">
            계정 정보
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            로그인 계정의 상태와 생성 정보를 확인합니다.
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <dl className="overflow-hidden rounded-2xl border border-[#ddcdbd]">
            <div className="flex flex-col gap-1 border-b border-[#ddcdbd] px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-sm font-semibold text-slate-500">
                이메일
              </dt>

              <dd className="break-all text-sm font-medium text-slate-700">
                {profile.email}
              </dd>
            </div>

            <div className="flex flex-col gap-1 border-b border-[#ddcdbd] px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-sm font-semibold text-slate-500">
                역할
              </dt>

              <dd>
                <span className="inline-flex rounded-lg border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-600">
                  {toRoleLabel(userRole)}
                </span>
              </dd>
            </div>

            <div className="flex flex-col gap-1 border-b border-[#ddcdbd] px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-sm font-semibold text-slate-500">
                가입일
              </dt>

              <dd className="text-sm text-slate-700">
                {formatDateTime(createdAt)}
              </dd>
            </div>

            <div className="flex flex-col gap-1 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-sm font-semibold text-slate-500">
                최근 수정일
              </dt>

              <dd className="text-sm text-slate-700">
                {formatDateTime(updatedAt)}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </main>
  );
}