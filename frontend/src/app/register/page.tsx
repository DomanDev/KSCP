"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

import {
  login,
  register,
  type PublicRegistrationRole,
} from "@/lib/auth";
import { ApiError } from "@/lib/apiClient";

const ROLE_OPTIONS: Array<{
  value: PublicRegistrationRole;
  label: string;
  description: string;
}> = [
  {
    value: "GUARDIAN",
    label: "보호자",
    description: "환자를 등록하고 케어 일정을 요청합니다.",
  },
  {
    value: "CAREGIVER",
    label: "간병인",
    description: "배정 요청과 돌봄 일정을 관리합니다.",
  },
];

export default function RegisterPage() {
  const router = useRouter();
  const [role, setRole] = useState<PublicRegistrationRole>("GUARDIAN");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] =
    useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [agreedToPrivacy, setAgreedToPrivacy] = useState(false);
  const [agreedToMarketing, setAgreedToMarketing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const passwordRules = {
    minimumLength: password.length >= 8,
    hasLetter: /[A-Za-z]/.test(password),
    hasNumber: /\d/.test(password),
  };
  const isPasswordValid = Object.values(passwordRules).every(Boolean);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!name.trim()) {
      setErrorMessage("이름을 입력해 주세요.");
      return;
    }

    if (!isPasswordValid) {
      setErrorMessage("비밀번호 조건을 모두 충족해 주세요.");
      return;
    }

    if (password !== passwordConfirmation) {
      setErrorMessage("비밀번호 확인이 일치하지 않습니다.");
      return;
    }

    if (!agreedToTerms || !agreedToPrivacy) {
      setErrorMessage("필수 약관에 동의해 주세요.");
      return;
    }

    setIsSubmitting(true);

    try {
      await register({
        email: email.trim(),
        name: name.trim(),
        password,
        role,
      });

      try {
        await login(email.trim(), password);
        router.push(
          role === "GUARDIAN"
            ? "/guardian/profile?onboarding=1"
            : "/caregiver/profile/edit?onboarding=1"
        );
      } catch {
        window.sessionStorage.setItem("registered_email", email.trim());
        router.push("/");
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setErrorMessage("이미 사용 중인 이메일입니다.");
      } else if (error instanceof ApiError && error.status === 429) {
        setErrorMessage("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
      } else {
        setErrorMessage("회원가입에 실패했습니다. 입력 내용을 확인해 주세요.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f2ec] px-5 py-10 text-slate-900">
      <div className="mx-auto w-full max-w-xl">
        <section className="rounded-lg border border-[#ded6ca] bg-white p-7 shadow-sm sm:p-9">
          <header className="mb-7">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[#a94f34]">
                CareAdvisor
              </p>
              <p className="text-sm text-slate-500">
                이미 계정이 있으신가요?{" "}
                <Link
                  href="/"
                  className="font-semibold text-[#a94f34] hover:text-[#923f29]"
                >
                  로그인
                </Link>
              </p>
            </div>
            <h1 className="text-2xl font-bold">회원가입</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              보호자 또는 간병인 역할을 선택해 계정을 만듭니다.
            </p>
          </header>

          <form className="space-y-6" onSubmit={handleSubmit}>
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-slate-700">
                역할
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {ROLE_OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className={`cursor-pointer rounded-md border p-4 transition ${
                      role === option.value
                        ? "border-[#a94f34] bg-[#fff7f2]"
                        : "border-[#d8cdbf] hover:border-[#bc8b78]"
                    }`}
                  >
                    <span className="flex items-center gap-2 font-semibold">
                      <input
                        type="radio"
                        name="role"
                        value={option.value}
                        checked={role === option.value}
                        onChange={() => setRole(option.value)}
                        className="accent-[#a94f34]"
                      />
                      {option.label}
                    </span>
                    <span className="mt-1 block pl-6 text-xs leading-5 text-slate-500">
                      {option.description}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">이름</span>
              <input
                type="text"
                autoComplete="name"
                required
                minLength={2}
                maxLength={50}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-2 w-full rounded-md border border-[#d8cdbf] px-4 py-3 outline-none transition focus:border-[#a94f34] focus:ring-2 focus:ring-[#a94f34]/15"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">이메일</span>
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="example@email.com"
                className="mt-2 w-full rounded-md border border-[#d8cdbf] px-4 py-3 outline-none transition focus:border-[#a94f34] focus:ring-2 focus:ring-[#a94f34]/15"
              />
            </label>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <span className="block text-sm font-medium text-slate-700">
                  비밀번호
                </span>
                <PasswordInput
                  value={password}
                  visible={showPassword}
                  onChange={setPassword}
                  onVisibilityChange={setShowPassword}
                  ariaLabel="비밀번호"
                />
                <ul className="mt-3 space-y-1.5 text-xs">
                  <PasswordRule
                    met={passwordRules.minimumLength}
                    label="8자 이상"
                  />
                  <PasswordRule
                    met={passwordRules.hasLetter}
                    label="영문 포함"
                  />
                  <PasswordRule
                    met={passwordRules.hasNumber}
                    label="숫자 포함"
                  />
                </ul>
              </div>

              <div>
                <span className="block text-sm font-medium text-slate-700">
                  비밀번호 확인
                </span>
                <PasswordInput
                  value={passwordConfirmation}
                  visible={showPasswordConfirmation}
                  onChange={setPasswordConfirmation}
                  onVisibilityChange={setShowPasswordConfirmation}
                  ariaLabel="비밀번호 확인"
                />
              </div>
            </div>

            <fieldset className="space-y-3 rounded-md border border-[#e2d8cc] bg-[#fcfaf7] p-4">
              <legend className="px-1 text-sm font-semibold text-slate-700">
                약관 동의
              </legend>
              <ConsentCheckbox
                checked={agreedToTerms}
                onChange={setAgreedToTerms}
                label="이용약관에 동의합니다."
                required
              />
              <ConsentCheckbox
                checked={agreedToPrivacy}
                onChange={setAgreedToPrivacy}
                label="개인정보 수집 및 이용에 동의합니다."
                required
              />
              <ConsentCheckbox
                checked={agreedToMarketing}
                onChange={setAgreedToMarketing}
                label="서비스 안내 및 마케팅 정보 수신에 동의합니다."
              />
            </fieldset>

            {errorMessage ? (
              <p
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {errorMessage}
              </p>
            ) : null}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-md bg-[#a94f34] px-6 py-3 font-semibold text-white transition hover:bg-[#923f29] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {isSubmitting ? "가입 중..." : "회원가입"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}

function PasswordRule({ met, label }: { met: boolean; label: string }) {
  return (
    <li
      className={`flex items-center gap-1.5 ${
        met ? "text-emerald-700" : "text-red-600"
      }`}
    >
      <span aria-hidden="true">{met ? "✓" : "✕"}</span>
      <span>{label}</span>
    </li>
  );
}

function PasswordInput({
  value,
  visible,
  onChange,
  onVisibilityChange,
  ariaLabel,
}: {
  value: string;
  visible: boolean;
  onChange: (value: string) => void;
  onVisibilityChange: (visible: boolean) => void;
  ariaLabel: string;
}) {
  return (
    <div className="relative mt-2">
      <input
        type={visible ? "text" : "password"}
        aria-label={ariaLabel}
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={128}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-md border border-[#d8cdbf] py-3 pl-4 pr-12 outline-none transition focus:border-[#a94f34] focus:ring-2 focus:ring-[#a94f34]/15"
      />
      <button
        type="button"
        aria-label={`${ariaLabel} 누르는 동안 보기`}
        onPointerDown={() => onVisibilityChange(true)}
        onPointerUp={() => onVisibilityChange(false)}
        onPointerCancel={() => onVisibilityChange(false)}
        onPointerLeave={() => onVisibilityChange(false)}
        onKeyDown={(event) => {
          if (event.key === " " || event.key === "Enter") {
            onVisibilityChange(true);
          }
        }}
        onKeyUp={() => onVisibilityChange(false)}
        onBlur={() => onVisibilityChange(false)}
        className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-[#a94f34]"
      >
        <EyeIcon />
      </button>
    </div>
  );
}

function EyeIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.75" />
    </svg>
  );
}

function ConsentCheckbox({
  checked,
  onChange,
  label,
  required = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  required?: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 accent-[#a94f34]"
      />
      <span>
        {label}{" "}
        <strong className={required ? "text-[#a94f34]" : "text-slate-400"}>
          ({required ? "필수" : "선택"})
        </strong>
      </span>
    </label>
  );
}
