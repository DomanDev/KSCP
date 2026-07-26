"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";

import {
  devLogin,
  getRoleHome,
  login,
  type UserRole,
} from "@/lib/auth";

const TEST_ROLES: Array<{
  role: UserRole;
  label: string;
}> = [
  { role: "ADMIN", label: "관리자" },
  { role: "GUARDIAN", label: "보호자" },
  { role: "CAREGIVER", label: "간병인" },
];

export default function Home() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [activeTestRole, setActiveTestRole] = useState<UserRole | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [registrationMessage, setRegistrationMessage] = useState<string | null>(
    null
  );

  useEffect(() => {
    const registeredEmail = window.sessionStorage.getItem("registered_email");

    if (!registeredEmail) {
      return;
    }

    window.sessionStorage.removeItem("registered_email");
    setEmail(registeredEmail);
    setRegistrationMessage("회원가입이 완료되었습니다. 로그인해 주세요.");
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!email.trim() || !password) {
      setLoginError("이메일과 비밀번호를 모두 입력해 주세요.");
      return;
    }

    setIsLoggingIn(true);
    setLoginError(null);

    try {
      const user = await login(email.trim(), password);
      router.push(getRoleHome(user.role));
    } catch {
      setLoginError("이메일 또는 비밀번호를 확인해 주세요.");
    } finally {
      setIsLoggingIn(false);
    }
  }

  async function handleTestLogin(role: UserRole) {
    setActiveTestRole(role);
    setLoginError(null);

    try {
      await devLogin(role);
      router.push(getRoleHome(role));
    } catch {
      setLoginError("테스트 로그인에 실패했습니다. 서버 상태를 확인해 주세요.");
    } finally {
      setActiveTestRole(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f2ec] px-5 py-10 text-slate-900">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-md items-center">
        <section className="w-full rounded-lg border border-[#ded6ca] bg-white p-7 shadow-sm sm:p-9">
          <header className="mb-7">
            <p className="mb-2 text-sm font-semibold text-[#a94f34]">
              CareAdvisor
            </p>
            <h1 className="text-2xl font-bold">로그인</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              가입한 계정으로 로그인하면 역할에 맞는 화면으로 이동합니다.
            </p>
          </header>

          <form className="space-y-5" onSubmit={handleLogin}>
            <label className="block">
              <span className="text-sm font-medium text-slate-700">이메일</span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setLoginError(null);
                }}
                placeholder="example@email.com"
                className="mt-2 w-full rounded-md border border-[#d8cdbf] px-4 py-3 outline-none transition focus:border-[#a94f34] focus:ring-2 focus:ring-[#a94f34]/15"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">
                비밀번호
              </span>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setLoginError(null);
                }}
                placeholder="비밀번호를 입력해 주세요"
                className="mt-2 w-full rounded-md border border-[#d8cdbf] px-4 py-3 outline-none transition focus:border-[#a94f34] focus:ring-2 focus:ring-[#a94f34]/15"
              />
            </label>

            {registrationMessage ? (
              <p
                role="status"
                className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
              >
                {registrationMessage}
              </p>
            ) : null}

            {loginError ? (
              <p
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {loginError}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={isLoggingIn || activeTestRole !== null}
              className="w-full rounded-md bg-[#a94f34] px-5 py-3 font-semibold text-white transition hover:bg-[#923f29] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoggingIn ? "로그인 중..." : "로그인"}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            개발용 테스트 로그인
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {TEST_ROLES.map(({ role, label }) => (
              <button
                key={role}
                type="button"
                disabled={isLoggingIn || activeTestRole !== null}
                onClick={() => void handleTestLogin(role)}
                className="min-h-11 rounded-md border border-[#d8cdbf] bg-white px-2 py-2 text-sm font-medium text-slate-700 transition hover:border-[#a94f34] hover:text-[#a94f34] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {activeTestRole === role ? "접속 중..." : label}
              </button>
            ))}
          </div>

          <footer className="mt-7 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm text-slate-500">
            <Link href="/intro" className="hover:text-[#a94f34]">
              서비스 소개
            </Link>
            <span aria-hidden="true">|</span>
            <Link
              href="/register"
              className="font-medium text-[#a94f34] hover:text-[#923f29]"
            >
              회원가입
            </Link>
          </footer>
        </section>
      </div>
    </main>
  );
}
