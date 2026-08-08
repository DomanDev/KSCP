"use client";

import Link from "next/link";
import {
  useParams,
} from "next/navigation";
import {
  useEffect,
  useState,
} from "react";

import CompletedCareHistoryView from "@/components/caregiver/CompletedCareHistoryView";

import {
  getCaregiverCompletedCareHistory,
  type CompletedCareHistory,
} from "@/lib/completedCareHistoryApi";

export default function CaregiverCompletedCareHistoryPage() {
  const params =
    useParams<{
      assignmentId: string;
    }>();

  const [
    history,
    setHistory,
  ] = useState<
    CompletedCareHistory | null
  >(null);

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState("");

  useEffect(() => {
    async function load() {
      try {
        setIsLoading(true);

        const result =
          await getCaregiverCompletedCareHistory(
            params.assignmentId
          );

        setHistory(result);
      } catch (error) {
        console.error(error);

        setErrorMessage(
          "완료된 돌봄 이력을 불러오지 못했습니다."
        );
      } finally {
        setIsLoading(false);
      }
    }

    void load();
  }, [params.assignmentId]);

  return (
    <>
      <Link
        href="/caregiver/patients"
        className="mb-5 inline-flex text-sm font-semibold text-slate-500"
      >
        ← 환자 관리로
      </Link>

      {isLoading ? (
        <p className="py-12 text-center text-slate-400">
          돌봄 이력을 불러오는 중입니다.
        </p>
      ) : history ? (
        <CompletedCareHistoryView
          history={history}
        />
      ) : (
        <p className="py-12 text-center text-red-500">
          {errorMessage}
        </p>
      )}
    </>
  );
}