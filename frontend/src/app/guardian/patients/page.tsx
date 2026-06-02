"use client";

import { useMemo, useState } from "react";

type PatientStatus = "안정" | "주의" | "위험";

type Patient = {
  id: number;
  name: string;
  age: number;
  gender: "남성" | "여성";
  disease: string;
  room: string;
  caregiverId: number;
  status: PatientStatus;
  lastCheck: string;
  memo: string;
};

type Caregiver = {
  id: number;
  name: string;
  phone: string;
  workTime: string;
  specialty: string;
};

const initialCaregivers: Caregiver[] = [
  {
    id: 1,
    name: "김민수",
    phone: "010-1234-5678",
    workTime: "09:00 - 18:00",
    specialty: "기본 생활 보조",
  },
  {
    id: 2,
    name: "이서연",
    phone: "010-2222-3333",
    workTime: "18:00 - 24:00",
    specialty: "야간 돌봄",
  },
  {
    id: 3,
    name: "박지훈",
    phone: "010-4444-5555",
    workTime: "08:00 - 17:00",
    specialty: "재활 보조",
  },
];

const initialPatients: Patient[] = [
  {
    id: 1,
    name: "홍길동",
    age: 78,
    gender: "남성",
    disease: "고혈압",
    room: "301호",
    caregiverId: 1,
    status: "안정",
    lastCheck: "2026-06-02 09:30",
    memo: "아침 혈압 정상. 식사 완료.",
  },
  {
    id: 2,
    name: "김영희",
    age: 82,
    gender: "여성",
    disease: "당뇨",
    room: "302호",
    caregiverId: 2,
    status: "주의",
    lastCheck: "2026-06-02 10:10",
    memo: "혈당 수치 확인 필요.",
  },
  {
    id: 3,
    name: "박철수",
    age: 75,
    gender: "남성",
    disease: "관절염",
    room: "305호",
    caregiverId: 3,
    status: "안정",
    lastCheck: "2026-06-02 08:50",
    memo: "보행 보조 필요.",
  },
];

export default function GuardianPatientsPage() {
  const [patients, setPatients] = useState<Patient[]>(initialPatients);
  const [caregivers] = useState<Caregiver[]>(initialCaregivers);

  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState<"전체" | PatientStatus>("전체");

  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [caregiverModalPatient, setCaregiverModalPatient] = useState<Patient | null>(null);
  const [editPatient, setEditPatient] = useState<Patient | null>(null);
  const [deletePatient, setDeletePatient] = useState<Patient | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);

  const [newPatient, setNewPatient] = useState<Omit<Patient, "id" | "lastCheck">>({
    name: "",
    age: 0,
    gender: "남성",
    disease: "",
    room: "",
    caregiverId: 1,
    status: "안정",
    memo: "",
  });

  const filteredPatients = useMemo(() => {
    return patients.filter((patient) => {
      const matchesSearch =
        patient.name.includes(searchText) ||
        patient.room.includes(searchText) ||
        patient.disease.includes(searchText);

      const matchesStatus = statusFilter === "전체" || patient.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [patients, searchText, statusFilter]);

  const getCaregiver = (caregiverId: number) => {
    return caregivers.find((caregiver) => caregiver.id === caregiverId);
  };

  const getStatusStyle = (status: PatientStatus) => {
    if (status === "안정") {
      return "bg-green-100 text-green-700";
    }

    if (status === "주의") {
      return "bg-yellow-100 text-yellow-700";
    }

    return "bg-red-100 text-red-700";
  };

  const handleChangeCaregiver = (patientId: number, caregiverId: number) => {
    setPatients((prev) =>
      prev.map((patient) =>
        patient.id === patientId ? { ...patient, caregiverId } : patient
      )
    );

    setCaregiverModalPatient(null);
  };

  const handleUpdatePatient = () => {
    if (!editPatient) return;

    setPatients((prev) =>
      prev.map((patient) => (patient.id === editPatient.id ? editPatient : patient))
    );

    setEditPatient(null);
  };

  const handleDeletePatient = () => {
    if (!deletePatient) return;

    setPatients((prev) => prev.filter((patient) => patient.id !== deletePatient.id));
    setDeletePatient(null);
  };

  const handleAddPatient = () => {
    if (!newPatient.name.trim()) {
      alert("환자 이름을 입력해주세요.");
      return;
    }

    if (!newPatient.room.trim()) {
      alert("병실을 입력해주세요.");
      return;
    }

    const nextPatient: Patient = {
      ...newPatient,
      id: Date.now(),
      lastCheck: "미확인",
    };

    setPatients((prev) => [nextPatient, ...prev]);
    setIsAddOpen(false);

    setNewPatient({
      name: "",
      age: 0,
      gender: "남성",
      disease: "",
      room: "",
      caregiverId: 1,
      status: "안정",
      memo: "",
    });
  };

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-8">
      <section className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-medium text-blue-600">Guardian Management</p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900">보호자 환자관리</h1>
            <p className="mt-2 text-sm text-slate-500">
              보호자가 담당 환자의 상태, 병실, 케어기버 배정 정보를 확인하는 화면입니다.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            환자 추가
          </button>
        </div>

        <div className="mb-5 grid gap-3 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-[1fr_180px]">
          <input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="환자명, 병실, 질환으로 검색"
            className="rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
          />

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as "전체" | PatientStatus)
            }
            className="rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
          >
            <option value="전체">전체 상태</option>
            <option value="안정">안정</option>
            <option value="주의">주의</option>
            <option value="위험">위험</option>
          </select>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <SummaryCard title="전체 환자" value={`${patients.length}명`} />
          <SummaryCard
            title="주의 필요"
            value={`${patients.filter((patient) => patient.status !== "안정").length}명`}
          />
          <SummaryCard title="등록 케어기버" value={`${caregivers.length}명`} />
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-lg font-bold text-slate-900">환자 목록</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  <th className="px-5 py-3">환자명</th>
                  <th className="px-5 py-3">나이/성별</th>
                  <th className="px-5 py-3">질환</th>
                  <th className="px-5 py-3">병실</th>
                  <th className="px-5 py-3">담당 케어기버</th>
                  <th className="px-5 py-3">상태</th>
                  <th className="px-5 py-3">최근 확인</th>
                  <th className="px-5 py-3">관리</th>
                </tr>
              </thead>

              <tbody>
                {filteredPatients.map((patient) => {
                  const caregiver = getCaregiver(patient.caregiverId);

                  return (
                    <tr key={patient.id} className="border-b border-slate-100">
                      <td className="px-5 py-4 font-semibold text-slate-900">
                        {patient.name}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {patient.age}세 / {patient.gender}
                      </td>
                      <td className="px-5 py-4 text-slate-600">{patient.disease}</td>
                      <td className="px-5 py-4 text-slate-600">{patient.room}</td>
                      <td className="px-5 py-4 text-slate-600">
                        {caregiver?.name ?? "미배정"}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${getStatusStyle(
                            patient.status
                          )}`}
                        >
                          {patient.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-600">{patient.lastCheck}</td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedPatient(patient)}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            상세
                          </button>

                          <button
                            type="button"
                            onClick={() => setCaregiverModalPatient(patient)}
                            className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                          >
                            다른 케어기버
                          </button>

                          <button
                            type="button"
                            onClick={() => setEditPatient(patient)}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            수정
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletePatient(patient)}
                            className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                          >
                            삭제
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {filteredPatients.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-5 py-10 text-center text-slate-500">
                      검색 결과가 없습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {selectedPatient && (
        <Modal title="환자 상세 정보" onClose={() => setSelectedPatient(null)}>
          <PatientDetail
            patient={selectedPatient}
            caregiver={getCaregiver(selectedPatient.caregiverId)}
          />

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={() => setSelectedPatient(null)}
              className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
            >
              닫기
            </button>
          </div>
        </Modal>
      )}

      {caregiverModalPatient && (
        <Modal title="다른 케어기버 선택" onClose={() => setCaregiverModalPatient(null)}>
          <div className="space-y-3">
            {caregivers.map((caregiver) => {
              const isCurrent = caregiver.id === caregiverModalPatient.caregiverId;

              return (
                <button
                  key={caregiver.id}
                  type="button"
                  onClick={() =>
                    handleChangeCaregiver(caregiverModalPatient.id, caregiver.id)
                  }
                  className={`w-full rounded-xl border p-4 text-left transition hover:bg-blue-50 ${
                    isCurrent ? "border-blue-500 bg-blue-50" : "border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-slate-900">{caregiver.name}</p>
                    {isCurrent && (
                      <span className="rounded-full bg-blue-600 px-3 py-1 text-xs font-bold text-white">
                        현재 담당
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-500">{caregiver.phone}</p>
                  <p className="mt-1 text-sm text-slate-500">{caregiver.workTime}</p>
                  <p className="mt-1 text-sm text-slate-500">{caregiver.specialty}</p>
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={() => setCaregiverModalPatient(null)}
              className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              취소
            </button>
          </div>
        </Modal>
      )}

      {editPatient && (
        <Modal title="환자 정보 수정" onClose={() => setEditPatient(null)}>
          <PatientForm
            patient={editPatient}
            caregivers={caregivers}
            onChange={setEditPatient}
          />

          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditPatient(null)}
              className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleUpdatePatient}
              className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              저장
            </button>
          </div>
        </Modal>
      )}

      {deletePatient && (
        <Modal title="환자 삭제 확인" onClose={() => setDeletePatient(null)}>
          <p className="text-sm text-slate-600">
            <strong>{deletePatient.name}</strong> 환자 정보를 삭제하시겠습니까?
          </p>
          <p className="mt-2 text-sm text-red-500">
            현재는 프론트엔드 임시 데이터에서만 삭제됩니다.
          </p>

          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeletePatient(null)}
              className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleDeletePatient}
              className="rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700"
            >
              삭제
            </button>
          </div>
        </Modal>
      )}

      {isAddOpen && (
        <Modal title="환자 추가" onClose={() => setIsAddOpen(false)}>
          <PatientForm
            patient={newPatient}
            caregivers={caregivers}
            onChange={setNewPatient}
          />

          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleAddPatient}
              className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              추가
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}

function SummaryCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{title}</p>
      <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100"
          >
            닫기
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

function PatientDetail({
  patient,
  caregiver,
}: {
  patient: Patient;
  caregiver?: Caregiver;
}) {
  return (
    <div className="grid gap-3 text-sm">
      <InfoRow label="환자명" value={patient.name} />
      <InfoRow label="나이/성별" value={`${patient.age}세 / ${patient.gender}`} />
      <InfoRow label="질환" value={patient.disease} />
      <InfoRow label="병실" value={patient.room} />
      <InfoRow label="상태" value={patient.status} />
      <InfoRow label="최근 확인" value={patient.lastCheck} />
      <InfoRow label="담당 케어기버" value={caregiver?.name ?? "미배정"} />
      <InfoRow label="케어기버 연락처" value={caregiver?.phone ?? "-"} />
      <InfoRow label="메모" value={patient.memo || "-"} />
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[120px_1fr] rounded-xl bg-slate-50 px-4 py-3">
      <p className="font-semibold text-slate-500">{label}</p>
      <p className="text-slate-900">{value}</p>
    </div>
  );
}

function PatientForm<T extends Omit<Patient, "id" | "lastCheck"> | Patient>({
  patient,
  caregivers,
  onChange,
}: {
  patient: T;
  caregivers: Caregiver[];
  onChange: (patient: T) => void;
}) {
  return (
    <div className="grid gap-4">
      <label className="grid gap-2 text-sm font-semibold text-slate-700">
        환자명
        <input
          value={patient.name}
          onChange={(event) => onChange({ ...patient, name: event.target.value })}
          className="rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue-500"
        />
      </label>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          나이
          <input
            type="number"
            value={patient.age}
            onChange={(event) =>
              onChange({ ...patient, age: Number(event.target.value) })
            }
            className="rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue-500"
          />
        </label>

        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          성별
          <select
            value={patient.gender}
            onChange={(event) =>
              onChange({
                ...patient,
                gender: event.target.value as "남성" | "여성",
              })
            }
            className="rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue-500"
          >
            <option value="남성">남성</option>
            <option value="여성">여성</option>
          </select>
        </label>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          질환
          <input
            value={patient.disease}
            onChange={(event) => onChange({ ...patient, disease: event.target.value })}
            className="rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue-500"
          />
        </label>

        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          병실
          <input
            value={patient.room}
            onChange={(event) => onChange({ ...patient, room: event.target.value })}
            className="rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue-500"
          />
        </label>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          상태
          <select
            value={patient.status}
            onChange={(event) =>
              onChange({
                ...patient,
                status: event.target.value as PatientStatus,
              })
            }
            className="rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue-500"
          >
            <option value="안정">안정</option>
            <option value="주의">주의</option>
            <option value="위험">위험</option>
          </select>
        </label>

        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          담당 케어기버
          <select
            value={patient.caregiverId}
            onChange={(event) =>
              onChange({
                ...patient,
                caregiverId: Number(event.target.value),
              })
            }
            className="rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue-500"
          >
            {caregivers.map((caregiver) => (
              <option key={caregiver.id} value={caregiver.id}>
                {caregiver.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="grid gap-2 text-sm font-semibold text-slate-700">
        메모
        <textarea
          value={patient.memo}
          onChange={(event) => onChange({ ...patient, memo: event.target.value })}
          rows={4}
          className="resize-none rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-blue-500"
        />
      </label>
    </div>
  );
}