"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { apiClient } from "@/lib/apiClient";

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

type EditFormState = {
  name: string;
  birthDate: string;
  gender: string;
  relation: string;
  phone: string;
  diagnosis: string;
  address: string;
  memo: string;
  profile: Record<string, unknown>;
};

const initialForm: EditFormState = {
  name: "",
  birthDate: "",
  gender: "",
  relation: "",
  phone: "",
  diagnosis: "",
  address: "",
  memo: "",
  profile: {},
};

export default function GuardianPatientEditPage() {
  const router = useRouter();
  const params = useParams<{ patientId: string }>();
  const patientId = params.patientId;

  const [form, setForm] = useState<EditFormState>(initialForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    async function fetchPatient() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const patient = await apiClient<PatientApiResponse>(
          `/api/patients/${patientId}`
        );

        setForm({
          name: patient.name,
          birthDate: patient.birth_date ?? "",
          gender: patient.gender ?? "",
          relation: patient.relation ?? "",
          phone: patient.phone ?? "",
          diagnosis: patient.diagnosis ?? "",
          address: patient.address ?? "",
          memo: patient.memo ?? "",
          profile: patient.profile ?? {},
        });
      } catch (error) {
        console.error(error);
        setErrorMessage(
          "환자 정보를 불러오지 못했습니다. 로그인 상태와 환자 정보를 확인해 주세요."
        );
      } finally {
        setIsLoading(false);
      }
    }

    void fetchPatient();
  }, [patientId]);

  const handleChange = (key: keyof EditFormState, value: string) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) {
      alert("환자 이름을 입력해 주세요.");
      return;
    }

    setIsSubmitting(true);

    try {
      await apiClient<PatientApiResponse>(`/api/patients/${patientId}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: form.name.trim(),
          birth_date: form.birthDate || null,
          gender: form.gender || null,
          relation: form.relation || null,
          phone: form.phone || null,
          diagnosis: form.diagnosis || null,
          address: form.address || null,
          memo: form.memo || null,
          profile: {
            ...form.profile,
            name: form.name.trim(),
            birthDate: form.birthDate,
            gender: form.gender,
            relation: form.relation,
            phone: form.phone,
            diagnosis: form.diagnosis,
            address: form.address,
            specialNote: form.memo,
          },
        }),
      });

      alert("환자 정보가 수정되었습니다.");
      router.push(`/guardian/patients/${patientId}`);
    } catch (error) {
      console.error(error);
      alert("환자 정보 수정에 실패했습니다. 백엔드 서버와 로그인 상태를 확인해 주세요.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <main className="min-h-screen bg-[#f8f3ee] px-4 py-8">
        <section className="mx-auto max-w-3xl rounded-3xl border border-[#ead7c8] bg-white p-10 text-center shadow-sm">
          <p className="font-bold text-slate-700">환자 정보를 불러오는 중입니다.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f8f3ee] px-4 py-8">
      <section className="mx-auto max-w-4xl overflow-hidden rounded-[32px] bg-white shadow-xl ring-1 ring-black/10">
        <header className="flex items-center justify-between border-b border-[#ead7c8] px-6 py-4">
          <div>
            <p className="text-sm font-semibold text-[#b85c3d]">
              CareAdvisor 보호자
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              환자 정보 수정
            </h1>
          </div>

          <Link
            href={`/guardian/patients/${patientId}`}
            className="rounded-xl border border-[#ead7c8] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
          >
            상세로 돌아가기
          </Link>
        </header>

        <div className="p-6">
          {errorMessage && (
            <section className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-600">
              {errorMessage}
            </section>
          )}

          <section className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
            <div className="mb-6">
              <h2 className="text-lg font-bold text-slate-900">
                기본 정보
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                환자 상세 페이지에 표시될 기본 정보를 수정합니다.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <TextInput
                required
                label="성함"
                value={form.name}
                onChange={(value) => handleChange("name", value)}
                placeholder="예: 홍길동"
              />

              <TextInput
                label="생년월일"
                type="date"
                value={form.birthDate}
                onChange={(value) => handleChange("birthDate", value)}
              />

              <SelectInput
                label="성별"
                value={form.gender}
                onChange={(value) => handleChange("gender", value)}
                options={["남", "여", "기타"]}
              />

              <TextInput
                label="보호자 관계"
                value={form.relation}
                onChange={(value) => handleChange("relation", value)}
                placeholder="예: 자녀, 배우자"
              />

              <TextInput
                label="연락처"
                value={form.phone}
                onChange={(value) => handleChange("phone", value)}
                placeholder="예: 010-1234-5678"
              />

              <TextInput
                label="진단명"
                value={form.diagnosis}
                onChange={(value) => handleChange("diagnosis", value)}
                placeholder="예: 경도 치매"
              />

              <div className="md:col-span-2">
                <TextInput
                  label="주소"
                  value={form.address}
                  onChange={(value) => handleChange("address", value)}
                  placeholder="예: 서울특별시 ..."
                />
              </div>

              <div className="md:col-span-2">
                <TextArea
                  label="메모"
                  value={form.memo}
                  onChange={(value) => handleChange("memo", value)}
                  placeholder="간병인이 참고해야 할 요청사항이나 특이사항을 입력해 주세요."
                />
              </div>
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-[#ead7c8] pt-5">
              <Link
                href={`/guardian/patients/${patientId}`}
                className="rounded-xl border border-[#ead7c8] bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:text-[#b85c3d]"
              >
                취소
              </Link>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="rounded-xl bg-[#b85c3d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "수정 중..." : "수정 완료"}
              </button>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}

function TextInput({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-slate-700">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </span>

      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="mt-2 w-full rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/10"
      />
    </label>
  );
}

function SelectInput({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-slate-700">
        {label}
      </span>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/10"
      >
        <option value="">선택 안 함</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function TextArea({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-slate-700">
        {label}
      </span>

      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={5}
        className="mt-2 w-full resize-none rounded-xl border border-[#ead7c8] bg-white px-4 py-3 text-sm leading-6 text-slate-700 outline-none transition focus:border-[#b85c3d] focus:ring-2 focus:ring-[#b85c3d]/10"
      />
    </label>
  );
}