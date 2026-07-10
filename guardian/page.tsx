"use client";

import { useState, useEffect } from "react";
import { apiClient } from "@/lib/apiClient"; 

type Patient = {
  id: string; 
  name: string;
  condition: string;
};

type AiScheduleVersion = {
  id: string;
  version: string;
  createdAt: string;
  status: string;
  isGenerated: boolean;
  weeklySchedule: any[];
  vipPlan: any;
};

export default function GuardianAiSchedulePage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [schedules, setSchedules] = useState<AiScheduleVersion[]>([]);

  const [isLoadingPatients, setIsLoadingPatients] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  useEffect(() => {
    async function loadPatients() {
      setIsLoadingPatients(true);
      try {
        const data = await apiClient<Patient[]>("/api/patients");
        setPatients(data || []);
      } catch (err) {
        console.error("환자 목록 로드 실패:", err);
      } finally {
        setIsLoadingPatients(false);
      }
    }
    loadPatients();
  }, []);

  // report_revisions에 있는 최종 데이터까지 함께 조인하여 스캔하는 함수
  const loadScheduleHistory = async (patientId: string) => {
    if (!patientId) return;
    try {
      // 1. 우선 원본 리포트 리스트를 가져옴.
      const rawData = await apiClient<any>(`/api/admin/ai-reports/by-patient/${patientId}`);
      const dataList = Array.isArray(rawData) ? rawData : [];
      
      const mappedSchedules: AiScheduleVersion[] = await Promise.all(
        dataList.map(async (item: any, index: number) => {
          const isGenerated = item.generation_status === "GENERATED";
          let parsedResult: any = null;
          
          if (isGenerated) {
            try {
              // 2. 생성 완료(GENERATED)인 경우 report_revisions 데이터를 최종적으로 동적 역추적 파싱
              // (만약 엔드포인트 세션 가드가 풀려있으면 다이렉트로 매핑하여 파싱 처리)
              parsedResult = item.original_result;
              
              if (!parsedResult || (typeof parsedResult === "object" && Object.keys(parsedResult).length === 0)) {
                // 백엔드가 report_revisions에 보관하고 있을 경우를 대비한 가드 분기
                const revData = await apiClient<any>(`/api/admin/ai-reports/${item.id}`);
                parsedResult = revData?.original_result;
              }
              
              if (typeof parsedResult === "string") {
                parsedResult = JSON.parse(parsedResult);
              }
            } catch (e) {
              console.warn("결과 파싱 시도 보류:", e);
              // Fallback: 백엔드가 묶어준 original_result 그대로 대입
              parsedResult = item.original_result;
            }
          }

          return {
            id: item.id,
            version: `v${dataList.length - index} 리포트`, 
            createdAt: item.created_at ? new Date(item.created_at).toLocaleTimeString() : "방금 전",
            status: isGenerated ? "승인 및 발급 완료" : "관리자 승인 대기",
            isGenerated: isGenerated,
            // 백엔드 JSON 트리 필드에 정확하게 격리 배치 매핑
            weeklySchedule: parsedResult?.weeklySchedule || [],
            vipPlan: parsedResult?.vipPlan || null
          };
        })
      );
      setSchedules(mappedSchedules);
    } catch (err) {
      console.error("히스토리 갱신 실패:", err);
    }
  };

  const handleSelectPatient = (patientId: string) => {
    setSelectedPatientId(patientId);
    setSchedules([]);
    if (patientId) {
      loadScheduleHistory(patientId);
    }
  };

  const handleGenerateSchedule = async () => {
    if (!selectedPatientId) return;
    setIsGenerating(true);
    try {
      await apiClient(`/api/admin/ai-reports/from-response/${selectedPatientId}`, {
        method: "POST",
      });
      alert("AI 케어 스케줄 초안 생성이 완벽하게 처리되었습니다!");
      await loadScheduleHistory(selectedPatientId);
    } catch (error: any) {
      console.error("초안 적재 실패:", error);
      alert(`생성 오류: ${error?.message || "서버 통신 실패"}`);
    } finally {
      setIsGenerating(false); 
    }
  };

  const selectedPatient = patients.find((p) => p.id === selectedPatientId);
  const activeReport = schedules[0]; 

  return (
    <div className="p-6 bg-slate-50 min-h-screen">
      <header className="mb-6 rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI Care Report</h1>
          <p className="text-sm text-slate-500 mt-1">환자 선택 후 AI 돌봄 스케줄 초안을 생성.</p>
        </div>
        <div className="flex gap-3">
          <select
            value={selectedPatientId}
            onChange={(e) => handleSelectPatient(e.target.value)}
            disabled={isLoadingPatients}
            className="rounded-xl border border-[#ddcdbd] bg-white px-4 py-2 text-sm outline-none focus:border-[#b85c3d]"
          >
            <option value="">{isLoadingPatients ? "조회 중..." : "보호 대상자 선택"}</option>
            {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button
            onClick={handleGenerateSchedule}
            disabled={isGenerating || !selectedPatientId} 
            className="rounded-xl bg-[#b85c3d] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#a64f34] disabled:bg-slate-200 disabled:text-slate-400"
          >
            {isGenerating ? "초안 인서트 중..." : "AI 스케줄 생성 요청"}
          </button>
        </div>
      </header>

      {!selectedPatient ? (
        <div className="rounded-3xl border border-dashed border-[#ead7c8] bg-white p-12 text-center text-slate-500">대상을 선택해 주세요.</div>
      ) : (
        <div className="grid gap-6 md:grid-cols-[0.4fr_1.6fr]">
          <aside className="space-y-4">
            <div className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
              <h3 className="text-xs font-bold text-slate-400 uppercase">대상 환자 프로필</h3>
              <h2 className="text-xl font-bold mt-2 text-slate-900">{selectedPatient.name}</h2>
              <p className="text-sm text-slate-500 mt-1">{selectedPatient.condition}</p>
            </div>
            <div className="rounded-3xl border border-[#ead7c8] bg-white p-5 shadow-sm">
              <h3 className="text-sm font-bold border-b border-slate-100 pb-2 mb-3">히스토리 목록 ({schedules.length})</h3>
              <div className="space-y-2">
                {schedules.map((s) => (
                  <div key={s.id} className={`p-3 text-xs rounded-xl border ${s.isGenerated ? 'border-emerald-100 bg-emerald-50/50' : 'border-blue-100 bg-blue-50/50'}`}>
                    <div className="flex justify-between font-bold text-slate-800">
                      <span>{s.version}</span>
                      <span className={s.isGenerated ? "text-emerald-700" : "text-yellow-700"}>{s.status}</span>
                    </div>
                    <p className="text-slate-400 mt-1">업데이트: {s.createdAt}</p>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          <main className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
            {!activeReport ? (
              <div className="text-center py-20 text-slate-400">
                <p className="text-lg font-bold">배정된 스케줄 인스턴스가 존재하지 않습니다.</p>
                <p className="text-xs mt-1">상단의 AI 스케줄 생성 요청 버튼을 활성화해 주세요.</p>
              </div>
            ) : !activeReport.isGenerated ? (
              <div className="rounded-2xl border border-dashed border-yellow-300 bg-yellow-50/60 p-12 text-center">
                <span className="text-4xl block mb-4">🔒</span>
                <h3 className="text-lg font-bold text-slate-800">{activeReport.version} - 관리자 검토 및 승인 대기 중</h3>
                <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto">AI가 요양 가이드라인 초안을 데이터베이스에 바인딩했습니다. 관리자가 검토 및 승인을 완료하면 타임라인 상세 요령이 실시간 해제됩니다.</p>
              </div>
            ) : (
              <div className="space-y-8 animate-fadeIn">
                {activeReport.vipPlan && (
                  <div className="border border-emerald-200 rounded-2xl p-6 bg-emerald-50/30 space-y-4">
                    <div className="border-b border-emerald-100 pb-3">
                      <span className="bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">Premium VIP Plan</span>
                      <h2 className="text-xl font-bold text-slate-900 mt-1">{activeReport.vipPlan.title}</h2>
                      <p className="text-xs text-slate-500 mt-0.5">{activeReport.vipPlan.subtitle}</p>
                    </div>
                    
                    <div className="grid gap-4 md:grid-cols-2 text-xs">
                      <div>
                        <h4 className="font-bold text-slate-800">📋 케어 핵심 방향성</h4>
                        <ul className="list-disc pl-4 mt-1 space-y-1 text-slate-600">
                          {activeReport.vipPlan.clinicalPurpose?.map((p: string, i: number) => <li key={i}>{p}</li>)}
                        </ul>
                      </div>
                      <div>
                        <h4 className="font-bold text-rose-800">⚠️ 치명적 안전 예방 리스크</h4>
                        <ul className="list-disc pl-4 mt-1 space-y-1 text-rose-700 font-medium">
                          {activeReport.vipPlan.keyCareRisks?.map((r: string, i: number) => <li key={i}>{r}</li>)}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="text-lg font-bold text-slate-900 mb-4">📅 프리미엄 매칭 주간 타임라인 스케줄</h3>
                  {!activeReport.weeklySchedule || activeReport.weeklySchedule.length === 0 ? (
                    <div className="p-4 bg-slate-50 rounded-xl border text-center text-xs text-slate-400">세부 타임라인 로드가 완료되었으나 스케줄 튜플 배열이 비어있습니다.</div>
                  ) : (
                    <div className="relative border-l-2 border-emerald-200 space-y-8 pl-6 ml-4">
                      {activeReport.weeklySchedule.map((dayGroup: any, dIdx: number) => (
                        <div key={dIdx} className="space-y-4">
                          <h4 className="text-sm font-bold text-emerald-800 bg-emerald-50 inline-block px-3 py-1 rounded-lg border border-emerald-100 mt-2">{dayGroup.day || "요양 일정"}</h4>
                          
                          {Array.isArray(dayGroup.tasks) && dayGroup.tasks.map((task: any, tIdx: number) => (
                            <div key={tIdx} className="relative pl-2">
                              <span className="absolute -left[35px] top-2.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 ring-4 ring-slate-50"></span>
                              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm hover:border-emerald-500 transition">
                                <div className="flex justify-between items-center text-xs flex-wrap gap-2">
                                  <div className="flex gap-2 items-center">
                                    <span className="bg-slate-800 text-white font-bold font-mono px-2 py-0.5 rounded">{task.time}</span>
                                    <span className="text-slate-400 font-medium">[{task.category}]</span>
                                  </div>
                                  <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${task.priority === '필수' ? 'bg-rose-50 text-rose-700 border border-rose-100' : 'bg-slate-50 text-slate-600'}`}>{task.priority}</span>
                                </div>
                                <h4 className="mt-2 text-base font-bold text-slate-900">{task.title}</h4>
                                <p className="text-xs text-slate-600 mt-1 bg-slate-50 p-2.5 rounded-lg border border-slate-100">{task.detail}</p>
                                {task.reason && (
                                  <p className="mt-2 text-xs font-medium text-emerald-700 bg-emerald-50/40 p-2 rounded-lg">{task.reason}</p>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </main>
        </div>
      )}
    </div>
  );
}
