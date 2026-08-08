"use client";

import {
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AppIcon,
  type AppIconName,
} from "@/components/icons/AppIcon";
import {
  getScheduleChecklistProgress,
} from "../_lib/checklist";
import {
  getAgeText,
  getCaregiverApiErrorMessage,
  getCareRecordsForDate,
  getGenderText,
  getKoreaDateKey,
  getProfileText,
  getTodayScheduleTasks,
  isKoreaTodayWithinPeriod,
  loadAssignedPatientsWithSchedules,
  getReceivedAssignments,
  startAcceptedAssignment,
  canRequestCareCompletion,
  requestAssignmentCompletion,
  type CaregiverAssignment,
  type AssignedPatientWithSchedule,
  type CareRecordResponse,
} from "../_lib/caregiverApi";

const statusLabel: Record<string, string> = {
  ACCEPTED: "수락됨",
  ACTIVE: "진행중",
};

const statusClassName: Record<string, string> = {
  수락됨: "border-green-200 bg-green-50 text-green-700",
  진행중: "border-blue-200 bg-blue-50 text-blue-700",
  "완료 확인 대기": "border-amber-200 bg-amber-50 text-amber-700",
  대기: "border-amber-200 bg-amber-50 text-amber-700",
};

export default function CaregiverPatientsPage() {
  const router = useRouter();
  const [
    rows,
    setRows,
  ] = useState<
    AssignedPatientWithSchedule[]
  >([]);

  const [
    completedAssignments,
    setCompletedAssignments,
  ] = useState<
    CaregiverAssignment[]
  >([]);

  const [
    todayRecordsByAssignmentId,
    setTodayRecordsByAssignmentId,
  ] = useState<
    Record<string, CareRecordResponse>
  >({});

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState("");

  const [
    successMessage,
    setSuccessMessage,
  ] = useState("");

  const [
    workingAssignmentId,
    setWorkingAssignmentId,
  ] = useState<string | null>(
    null
  );

  useEffect(() => {
    let isMounted = true;

    async function loadPatients() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const [
          result,
          assignmentRows,
        ] = await Promise.all([
          loadAssignedPatientsWithSchedules(),
          getReceivedAssignments(),
        ]);

        const completedRows =
          assignmentRows
            .filter(
              (assignment) =>
                assignment.status ===
                "COMPLETED"
            )
            .sort((first, second) => {
              const firstTime =
                new Date(
                  first.completed_at ??
                    first.updated_at
                ).getTime();

              const secondTime =
                new Date(
                  second.completed_at ??
                    second.updated_at
                ).getTime();

              return secondTime - firstTime;
            });

        let nextRecordsByAssignmentId:
          Record<string, CareRecordResponse> =
            {};

        try {
          const records =
            await getCareRecordsForDate(
              getKoreaDateKey()
            );

          nextRecordsByAssignmentId =
            records.reduce<
              Record<
                string,
                CareRecordResponse
              >
            >(
              (
                recordMap,
                record
              ) => {
                recordMap[
                  record.assignment_id
                ] = record;

                return recordMap;
              },
              {}
            );
        } catch (recordError) {
          console.error(
            "[CAREGIVER_PATIENT_PROGRESS_LOAD_FAILED]",
            recordError
          );
        }

        if (isMounted) {
          setRows(result);
          
          setCompletedAssignments(
            completedRows
          );

          setTodayRecordsByAssignmentId(
            nextRecordsByAssignmentId
          );
        }
      } catch (error) {
        console.error(error);

        if (isMounted) {
          setRows([]);

          setCompletedAssignments([]);

          setTodayRecordsByAssignmentId(
            {}
          );

          setErrorMessage(
            "담당 환자를 불러오지 못했습니다."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadPatients();

    

    return () => {
      isMounted = false;
    };
  }, []);

  async function handleStartCare(
      row: AssignedPatientWithSchedule
    ) {
      const patient =
        row.patient;

      if (
        patient.assignment_status !==
        "ACCEPTED"
      ) {
        return;
      }

      const canStartToday =
        isKoreaTodayWithinPeriod(
          patient.assignment_start_date,
          patient.assignment_end_date
        );

      if (!canStartToday) {
        setSuccessMessage("");
        setErrorMessage(
          "배정 시작일부터 종료일 사이에만 돌봄을 시작할 수 있습니다."
        );
        return;
      }

      const confirmed =
        window.confirm(
          `${patient.patient_name} 환자의 ` +
          "돌봄을 시작하시겠습니까?\n\n" +
          "돌봄을 시작하면 상태가 " +
          "'돌봄 진행 중'으로 변경되고 " +
          "돌봄 기록을 작성할 수 있습니다."
        );

      if (!confirmed) {
        return;
      }

      try {
        setWorkingAssignmentId(
          patient.assignment_id
        );

        setSuccessMessage("");
        setErrorMessage("");

        const updatedAssignment =
          await startAcceptedAssignment(
            patient.assignment_id
          );

        setRows(
          (current) =>
            current.map(
              (currentRow) => {
                if (
                  currentRow.patient
                    .assignment_id !==
                  updatedAssignment.id
                ) {
                  return currentRow;
                }

                return {
                  ...currentRow,
                  patient: {
                    ...currentRow.patient,
                    assignment_status:
                      "ACTIVE",
                    care_status:
                      "ACTIVE",
                  },
                  schedule:
                    currentRow.schedule
                      ? {
                          ...currentRow.schedule,
                          assignment_status:
                            "ACTIVE",
                        }
                      : null,
                };
              }
            )
        );

        setSuccessMessage(
          `${patient.patient_name} 환자의 돌봄을 시작했습니다.`
        );
      } catch (error) {
        console.error(error);

        setSuccessMessage("");

        setErrorMessage(
          getCaregiverApiErrorMessage(
            error,
            "돌봄을 시작하지 못했습니다. 배정 기간과 현재 상태를 확인해 주세요."
          )
        );
      } finally {
        setWorkingAssignmentId(
          null
        );
      }
    }

  async function handleRequestCompletion(
    row: AssignedPatientWithSchedule
  ) {
    const patient = row.patient;

    if (
      !canRequestCareCompletion(
        patient.assignment_status,
        patient.assignment_end_date,
        patient
          .caregiver_completion_requested_at
      )
    ) {
      return;
    }

    const confirmed =
      window.confirm(
        `${patient.patient_name} 환자의 돌봄 완료를 요청하시겠습니까?\n\n` +
          "완료 요청 후에는 돌봄 기록을 수정할 수 없으며, " +
          "보호자가 확인하면 최종 완료됩니다."
      );

    if (!confirmed) {
      return;
    }

    try {
      setWorkingAssignmentId(
        patient.assignment_id
      );
      setSuccessMessage("");
      setErrorMessage("");

      const updatedAssignment =
        await requestAssignmentCompletion(
          patient.assignment_id
        );

      setRows((current) =>
        current.map((currentRow) => {
          if (
            currentRow.patient
              .assignment_id !==
            updatedAssignment.id
          ) {
            return currentRow;
          }

          return {
            ...currentRow,
            patient: {
              ...currentRow.patient,
              caregiver_completion_requested_at:
                updatedAssignment
                  .caregiver_completion_requested_at,
            },
          };
        })
      );

      setSuccessMessage(
        `${patient.patient_name} 환자의 돌봄 완료 확인을 보호자에게 요청했습니다.`
      );
    } catch (error) {
      console.error(error);

      setSuccessMessage("");

      setErrorMessage(
        getCaregiverApiErrorMessage(
          error,
          "돌봄 완료 요청을 처리하지 못했습니다."
        )
      );
    } finally {
      setWorkingAssignmentId(null);
    }
  }

  return (
    <>
      <header className="mb-5 rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-500">
                <AppIcon
                  name="patients"
                  size={19}
                  strokeWidth={2}
                />
              </span>
              <h1 className="text-2xl font-bold text-slate-900">환자 관리</h1>
            </div>
            <p className="mt-2 text-sm text-slate-500">
              현재 담당 중인 환자 {rows.length}명 · 간병인은 등록/수정 권한 없이 조회와 공유 메모 작성만 가능합니다.
            </p>
          </div>
        </div>
      </header>

      {successMessage && (
        <section className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-semibold text-emerald-700">
          {successMessage}
        </section>
      )}

      {errorMessage && (
        <section className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
          {errorMessage}
        </section>
      )}

      {isLoading ? (
        <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white px-5 py-16 text-center text-sm text-slate-400 shadow-sm">
          담당 환자 정보를 불러오는 중입니다.
        </section>
      ) : rows.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-[#ead7c8] bg-white px-5 py-16 text-center text-sm text-slate-400 shadow-sm">
          현재 배정된 환자가 없습니다.
        </section>
      ) : (
        <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {rows.map((row) => (
            <PatientCard
              key={
                row.patient
                  .patient_id
              }
              row={row}
              record={
                todayRecordsByAssignmentId[
                  row.patient.assignment_id
                ] ?? null
              }
              isWorking={
                workingAssignmentId ===
                row.patient
                  .assignment_id
              }
              onOpen={() =>
                router.push(
                  `/caregiver/patients/${row.patient.patient_id}`
                )
              }
              onStartCare={() =>
                void handleStartCare(
                  row
                )
              }
              onRequestCompletion={() =>
                void handleRequestCompletion(row)
              }
              onWriteRecord={() =>
                router.push(
                  (
                    "/caregiver/" +
                    "care-records" +
                    `?assignmentId=${encodeURIComponent(
                      row.patient
                        .assignment_id
                    )}` +
                    `&patientId=${encodeURIComponent(
                      row.patient
                        .patient_id
                    )}` +
                    `&careDate=${encodeURIComponent(
                      getKoreaDateKey()
                    )}`
                  )
                )
              }
            />
          ))}
        </section>
      )}

      {completedAssignments.length > 0 && (
        <section className="mt-8 rounded-3xl border border-[#ead7c8] bg-white shadow-sm">
          <div className="flex flex-col gap-2 border-b border-[#ead7c8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                완료된 돌봄
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                종료된 돌봄의 배정 기간과 완료
                이력을 확인할 수 있습니다.
              </p>
            </div>

            <span className="text-sm font-semibold text-slate-400">
              총 {completedAssignments.length}건
            </span>
          </div>

          <div className="divide-y divide-[#f0e2d6]">
            {completedAssignments.map(
              (assignment) => (
                <CompletedCareRow
                  key={assignment.id}
                  assignment={assignment}
                />
              )
            )}
          </div>
        </section>
      )}

    </>
  );
}

function PatientCard({
  row,
  record,
  isWorking,
  onOpen,
  onStartCare,
  onWriteRecord,
  onRequestCompletion,
}: {
  row: AssignedPatientWithSchedule;
  record: CareRecordResponse | null;
  isWorking: boolean;
  onOpen: () => void;
  onStartCare: () => void;
  onWriteRecord: () => void;
  onRequestCompletion: () => void;
}) {
  const patient = row.patient;
  const canCompleteCare =
    canRequestCareCompletion(
      patient.assignment_status,
      patient.assignment_end_date,
      patient
        .caregiver_completion_requested_at
    );

  const isCompletionPending =
    patient.assignment_status ===
      "ACTIVE" &&
    patient
      .caregiver_completion_requested_at !==
      null;
  const canStartCare =
    isKoreaTodayWithinPeriod(
      patient.assignment_start_date,
      patient.assignment_end_date
    );
  const todayTasks =
    getTodayScheduleTasks(
      row.schedule
    );

  const checklistProgress =
    getScheduleChecklistProgress(
      row,
      record
    );

  const totalScheduleCount =
    checklistProgress.total;

  const completedScheduleCount =
    checklistProgress.completed;

  const progress =
    checklistProgress.rate;
  const statusText =
    isCompletionPending
      ? "완료 확인 대기"
      : statusLabel[
          patient.assignment_status
        ] ??
        patient.assignment_status;
  const borderTone = patient.assignment_status === "ACCEPTED" ? "border-t-green-400" : "border-t-blue-500";
  const buildingInfo = getProfileText(
    patient.profile,
    "buildingInfo",
    getProfileText(patient.profile, "building_info", "-")
  );
  const diagnosisText = patient.diagnosis?.trim() || "진단 정보 없음";
  const cognitiveText = patient.cognitive_status?.trim() || null;
  const mobilityText = patient.mobility_status?.trim() || null;
  const tagItems = [diagnosisText, cognitiveText, mobilityText].filter(Boolean) as string[];
  const nextVisitText = row.schedule
    ? todayTasks.length > 0
      ? `${todayTasks[0].time ?? "시간 미정"} · ${todayTasks[0].title ?? "오늘 케어"}`
      : "오늘 예정된 케어 항목 없음"
    : "승인된 AI 스케줄 없음";

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      className={`cursor-pointer rounded-3xl border border-[#ead7c8] ${borderTone} border-t-4 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md`}
    >
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xl font-bold text-blue-500">
          {patient.patient_name[0]}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-bold text-slate-900">{patient.patient_name}</h2>
            <span
              className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
                statusClassName[statusText] ?? "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              {statusText}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {getAgeText(patient.birth_date)} · {getGenderText(patient.gender)} · {diagnosisText}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {tagItems.map((tag) => (
          <span
            key={tag}
            className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600"
          >
            {tag}
          </span>
        ))}
      </div>

      <div className="mt-5 space-y-3 text-sm text-slate-600">
        <InfoLine icon="home" label="거주" value={buildingInfo} />
        <InfoLine icon="home" label="주소" value={patient.address?.trim() || "주소 정보 없음"} />
        <InfoLine icon="users" label="보호자" value={`${patient.guardian_name ?? "-"} ${patient.guardian_phone ?? ""}`.trim()} strong />
      </div>

      <div className="mt-5 border-t border-[#f0e2d6] pt-4">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="text-slate-500">오늘 돌봄 스케줄</span>
          <span className="font-bold text-blue-500">
            {completedScheduleCount}/{totalScheduleCount} 항목
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-100">
          <div className="h-2 rounded-full bg-blue-500" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-3 text-xs text-slate-400">{nextVisitText}</p>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <span className="flex items-center gap-1 text-sm font-semibold text-slate-500 transition group-hover:text-[#b85c3d]">
          상세보기
          <AppIcon
            name="chevronRight"
            size={15}
            strokeWidth={2}
          />
        </span>
        {patient.assignment_status ===
          "ACCEPTED" ? (
          <button
            type="button"
            disabled={
              isWorking ||
              !canStartCare
            }
            title={
              canStartCare
                ? "돌봄을 시작합니다."
                : "배정 시작일부터 종료일 사이에만 돌봄을 시작할 수 있습니다."
            }
            onClick={(event) => {
              event.stopPropagation();
              onStartCare();
            }}
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 transition hover:border-emerald-300 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
          >
            {isWorking
              ? "처리 중..."
              : "돌봄 시작"}
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onWriteRecord();
              }}
              disabled={isCompletionPending}
              className="rounded-xl bg-[#b85c3d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              기록 작성
            </button>

            {canCompleteCare && (
              <button
                type="button"
                disabled={isWorking}
                onClick={(event) => {
                  event.stopPropagation();
                  onRequestCompletion();
                }}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {isWorking
                  ? "처리 중..."
                  : "돌봄 완료"}
              </button>
            )}

            {isCompletionPending && (
              <button
                type="button"
                disabled
                className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700"
              >
                보호자 확인 대기
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function CompletedCareRow({
  assignment,
}: {
  assignment: CaregiverAssignment;
}) {
  return (
    <article className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-slate-900">
            {assignment.patient_name ??
              "환자 이름 없음"}
          </h3>

          <span className="rounded-md border border-green-200 bg-green-50 px-2 py-1 text-xs font-semibold text-green-700">
            돌봄 완료
          </span>
        </div>

        <div className="mt-3 space-y-1 text-sm text-slate-500">
          <p>
            배정 기간 ·{" "}
            {formatCompletedCarePeriod(
              assignment.start_date,
              assignment.end_date
            )}
          </p>

          <p>
            완료 일시 ·{" "}
            {assignment.completed_at
              ? formatCompletedCareDateTime(
                  assignment.completed_at
                )
              : "-"}
          </p>

          <p>
            보호자 ·{" "}
            {assignment.guardian_name ??
              "-"}
          </p>
        </div>
      </div>

      <Link
        href={
          `/caregiver/care-history/${assignment.id}`
        }
        className="rounded-xl border border-[#ddcdbd] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-[#b85c3d] hover:text-[#b85c3d]"
      >
        상세보기
      </Link>
    </article>
  );
}

function InfoLine({
  icon,
  label,
  value,
  strong = false,
}: {
  icon: AppIconName;
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-start gap-2">
      <span className="flex w-4 shrink-0 justify-center text-[#8b5cf6]">
        <AppIcon
          name={icon}
          size={15}
          strokeWidth={2}
        />
      </span>
      <span className="shrink-0 text-slate-400">{label}:</span>
      <span className={`min-w-0 truncate ${strong ? "font-bold text-slate-800" : "text-slate-600"}`}>{value}</span>
    </div>
  );
}

function formatCompletedCarePeriod(
  startDate: string,
  endDate: string
) {
  return `${startDate} ~ ${endDate}`;
}

function formatCompletedCareDateTime(
  value: string
) {
  const date = new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "-";
  }

  return date.toLocaleString(
    "ko-KR",
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }
  );
}