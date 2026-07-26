"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

import {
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!name.trim()) {
      setErrorMessage("이름을 입력해 주세요.");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("비밀번호는 8자 이상이어야 합니다.");
      return;
    }

    if (password !== passwordConfirmation) {
      setErrorMessage("비밀번호 확인이 일치하지 않습니다.");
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
      window.sessionStorage.setItem("registered_email", email.trim());
      router.push("/");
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
            <p className="mb-2 text-sm font-semibold text-[#a94f34]">
              CareAdvisor
            </p>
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

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  비밀번호
                </span>
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="8자 이상"
                  className="mt-2 w-full rounded-md border border-[#d8cdbf] px-4 py-3 outline-none transition focus:border-[#a94f34] focus:ring-2 focus:ring-[#a94f34]/15"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  비밀번호 확인
                </span>
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={passwordConfirmation}
                  onChange={(event) =>
                    setPasswordConfirmation(event.target.value)
                  }
                  className="mt-2 w-full rounded-md border border-[#d8cdbf] px-4 py-3 outline-none transition focus:border-[#a94f34] focus:ring-2 focus:ring-[#a94f34]/15"
                />
              </label>
            </div>

            {errorMessage ? (
              <p
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {errorMessage}
              </p>
            ) : null}

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Link
                href="/"
                className="rounded-md border border-[#d8cdbf] px-5 py-3 text-center font-medium text-slate-700 hover:bg-slate-50"
              >
                취소
              </Link>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-md bg-[#a94f34] px-6 py-3 font-semibold text-white transition hover:bg-[#923f29] disabled:cursor-not-allowed disabled:opacity-60"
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
