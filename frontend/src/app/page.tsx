"use client";

import { useRouter } from "next/navigation";
import {
  devLogin,
  getRoleHome,
  login,
  type UserRole,
} from "@/lib/auth";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

// import {
//   getMyCaregiverProfile,
//   getReceivedAssignments,
//   getTodayScheduleTasks,
//   loadAssignedPatientsWithSchedules,
//   type AssignedPatientWithSchedule,
//   type CaregiverAssignment,
//   type CaregiverProfileResponse,
// } from "./caregiver/_lib/caregiverApi";

export default function Home() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // const [
  //   profile,
  //   setProfile,
  // ] = useState<
  //   CaregiverProfileResponse | null
  // >(null);

  // const [
  //   assignments,
  //   setAssignments,
  // ] = useState<
  //   CaregiverAssignment[]
  // >([]);

  // const [
  //   assignedPatients,
  //   setAssignedPatients,
  // ] = useState<
  //   AssignedPatientWithSchedule[]
  // >([]);

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState("");

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setLoginError("이메일과 비밀번호를 입력해 주세요.");
      return;
    }

    setIsLoggingIn(true);
    setLoginError(null);

    try {
      const user = await login(email.trim(), password);
      router.push(getRoleHome(user.role));
    } catch (error) {
      console.error(error);
      setLoginError("로그인에 실패했습니다. 이메일과 비밀번호를 확인해 주세요.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleTestLogin = async (
    role: Exclude<UserRole, "USER">,
    path: string
  ) => {
    try {
      await devLogin(role);
      router.push(path);
    } catch (error) {
      console.error(error);
      alert("테스트 로그인에 실패했습니다. 백엔드 서버를 확인해 주세요.");
    }
  };

  const handleSignUp = () => {
    alert("회원가입 페이지는 다음 단계에서 만들 예정입니다.");
  };

  useEffect(() => {
    let isMounted = true;

    // async function loadDashboard() {
    //   try {
    //     setIsLoading(true);
    //     setErrorMessage("");

    //     const [
    //       profileResult,
    //       assignmentResult,
    //       patientResult,
    //     ] = await Promise.all([
    //       getMyCaregiverProfile(),
    //       getReceivedAssignments(),
    //       loadAssignedPatientsWithSchedules(),
    //     ]);

    //     if (!isMounted) {
    //       return;
    //     }

    //     setProfile(profileResult);
    //     setAssignments(
    //       assignmentResult
    //     );
    //     setAssignedPatients(
    //       patientResult
    //     );
    //   } catch (error) {
    //     console.error(error);

    //     if (isMounted) {
    //       setErrorMessage(
    //         "간병인 대시보드 정보를 불러오지 못했습니다."
    //       );
    //     }
    //   } finally {
    //     if (isMounted) {
    //       setIsLoading(false);
    //     }
    //   }
    // }

    // void loadDashboard();

    return () => {
      isMounted = false;
    };
  }, []);

  // const pendingRequestCount =
  //   useMemo(
  //     () =>
  //       assignments.filter(
  //         (assignment) =>
  //           assignment.status ===
  //           "REQUESTED"
  //       ).length,
  //     [assignments]
  //   );

  // const activeAssignmentCount =
  //   useMemo(
  //     () =>
  //       assignments.filter(
  //         (assignment) =>
  //           assignment.status ===
  //           "ACTIVE"
  //       ).length,
  //     [assignments]
  //   );

  // const todayActivities =
  //   useMemo(
  //     () =>
  //       assignedPatients.flatMap(
  //         ({ patient, schedule }) =>
  //           getTodayScheduleTasks(
  //             schedule
  //           ).map(
  //             (task, index) => ({
  //               id:
  //                 `${patient.patient_id}-${index}`,
  //               patientId:
  //                 patient.patient_id,
  //               patientName:
  //                 patient.patient_name,
  //               time:
  //                 task.time ||
  //                 "시간 미정",
  //               title:
  //                 task.title ||
  //                 task.category ||
  //                 "돌봄 일정",
  //               detail:
  //                 task.detail || "",
  //             })
  //           )
  //       ),
  //     [assignedPatients]
  //   );

  return (
    <main className="min-h-screen bg-[#f7f3eb] text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-6xl items-center justify-center px-6">
        <section className="w-full max-w-md rounded-3xl border border-[#e5d8c8] bg-white p-8 shadow-xl">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#b85c3d] text-2xl text-white">
              🔒
            </div>

            <h1 className="text-2xl font-bold tracking-tight">
              CareAdvisor 로그인
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              관계자 계정으로 로그인하면 역할에 맞는 화면으로 이동합니다.
            </p>
          </div>

          <form
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              void handleLogin();
            }}
          >
            <label className="block">
              <span className="text-sm font-medium text-slate-700">이메일</span>
              <input
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setLoginError(null);
                }}
                placeholder="example@email.com"
                className="mt-2 w-full rounded-xl border border-[#ddcdbd] px-4 py-3 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">
                비밀번호
              </span>
              <input
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setLoginError(null);
                }}
                placeholder="비밀번호를 입력하세요"
                className="mt-2 w-full rounded-xl border border-[#ddcdbd] px-4 py-3 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/20"
              />
            </label>

            {loginError ? (
              <p role="alert" className="text-sm text-red-600">
                {loginError}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full rounded-xl bg-[#b85c3d] px-5 py-3 font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoggingIn ? "로그인 중..." : "로그인"}
            </button>

            <div className="space-y-3 rounded-2xl border border-[#ead7c8] bg-[#fffaf6] p-4">
              <p className="text-sm font-semibold text-[#b85c3d]">
                역할별 테스트 접속
              </p>

              <button
                type="button"
                onClick={() => handleTestLogin("ADMIN", "/dashboard")}
                className="w-full rounded-xl border border-[#b85c3d] bg-white px-5 py-3 font-semibold text-[#b85c3d] transition hover:bg-[#fff1e8]"
              >
                관리자로 테스트하기
              </button>

              <button
                type="button"
                onClick={() => handleTestLogin("GUARDIAN", "/guardian")}
                className="w-full rounded-xl border border-[#b85c3d] bg-white px-5 py-3 font-semibold text-[#b85c3d] transition hover:bg-[#fff1e8]"
              >
                보호자로 테스트하기
              </button>

              <button
                type="button"
                onClick={() => handleTestLogin("CAREGIVER", "/caregiver")}
                className="w-full rounded-xl border border-[#b85c3d] bg-white px-5 py-3 font-semibold text-[#b85c3d] transition hover:bg-[#fff1e8]"
              >
                간병인으로 테스트하기
              </button>
            </div>
          </form>

          <div className="mt-6 flex justify-center gap-2 text-sm text-slate-500">
            <Link href="/intro" className="hover:text-[#b85c3d]">
              서비스 소개로 돌아가기
            </Link>

            <span>·</span>

            <button
              type="button"
              onClick={handleSignUp}
              className="hover:text-[#b85c3d]"
            >
              회원가입
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
