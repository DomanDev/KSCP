"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { apiClient } from "@/lib/apiClient"; 

interface Patient { id: string; name: string; condition: string; }
interface Schedule { id: string; time: string; activity: string; ai_recommendation: string; }
interface ReportResponse { report_id: string; patient_name: string; condition: string; generated_at: string; status: string; summary: string; schedules: Schedule[]; }

export default function AiApprovalsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [pendingSchedules, setPendingSchedules] = useState<Schedule[]>([]);
  
  const [isLoadingPatients, setIsLoadingPatients] = useState<boolean>(false);
  const [isLoadingSchedules, setIsLoadingSchedules] = useState<boolean>(false);
  const [isApproving, setIsApproving] = useState<boolean>(false);
  
  const [generatedReport, setGeneratedReport] = useState<ReportResponse | null>(null);
  const [activeReportId, setActiveReportId] = useState<string>(""); 

  useEffect(() => {
    async function loadPatients() {
      setIsLoadingPatients(true);
      try {
        const data = await apiClient<Patient[]>("/api/patients");
        setPatients(data || []);
      } catch (err) {
        console.error("환자 데이터 로드 실패:", err);
      } finally {
        setIsLoadingPatients(false);
      }
    }
    loadPatients();
  }, []);

  useEffect(() => {
    if (!selectedPatientId) {
      setPendingSchedules([]);
      setActiveReportId("");
      return;
    }

    async function loadPendingSchedules() {
      setIsLoadingSchedules(true);
      setGeneratedReport(null); 
      try {
        const rawData = await apiClient<any>(`/api/admin/ai-reports/by-patient/${selectedPatientId}`);
        const data = Array.isArray(rawData) ? rawData[0] : rawData;
        
        if (data) {
          setActiveReportId(data.id);
          if (data.original_result) {
            const resultObj = typeof data.original_result === "string" ? JSON.parse(data.original_result) : data.original_result;
            setPendingSchedules(resultObj.schedules || []);
          } else if (data.generation_status === "PENDING") {
            setPendingSchedules([
              {
                id: data.id,
                time: "00:00",
                activity: "보호자 요청 스케줄 초안 대기 중",
                ai_recommendation: "하단의 승인 버튼을 클릭하시면 실시간으로 OpenAI 모델이 가동되며 스케줄 데이터를 바인딩합니다."
              }
            ]);
          } else {
            setPendingSchedules([]);
          }
        } else {
          setPendingSchedules([]);
          setActiveReportId("");
        }
      } catch (err) {
        console.error("AI 케어 리포트 초안 조회 실패:", err);
        setPendingSchedules([]);
      } finally {
        setIsLoadingSchedules(false);
      }
    }
    loadPendingSchedules();
  }, [selectedPatientId]);

  const handleApproveAndSavePostgres = async () => {
    if (!activeReportId) return;
    setIsApproving(true);
    try {
      const data = await apiClient<any>(`/api/admin/ai-reports/${activeReportId}/approve`, {
        method: "POST",
      });

      const resultObj = typeof data?.original_result === "string" ? JSON.parse(data.original_result) : data?.original_result;
      const finalSchedules = resultObj?.schedules || pendingSchedules;

      setGeneratedReport({
        report_id: data?.id || activeReportId,
        patient_name: data?.prompt_input_summary?.patient_name || "확정 대상자",
        condition: data?.prompt_input_summary?.diagnosis || "만성 질환 관리 대상",
        generated_at: new Date().toLocaleString(),
        status: "관리자 승인 완료 (GENERATED)",
        summary: "OpenAI  연동 및 데이터 적재가 완료되었습니다. 보호자 화면의 타임라인 잠금이 해제됩니다.",
        schedules: finalSchedules
      });
      setPendingSchedules([]); 
      alert("API key를 이용해 생성된 스케줄 승인 완료!");
    } catch (err: any) {
      console.error("승인 오류:", err);
      alert(`승인 실패: ${err?.message || "서버 통신 오류"}`);
    } finally {
      setIsApproving(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto bg-slate-50 min-h-screen">
      <header className="mb-6 rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI 케어 리포트 승인</h1>
          <p className="text-sm text-slate-500 mt-1">보호자가 요청한 AI 케어 리포트 승인</p>
        </div>
        <Link href="/dashboard" className="rounded-xl border border-[#ddcdbd] bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-[#b85c3d] hover:text-[#b85c3d]">대시보드</Link>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold mb-4">대상자 선택 및 대기</h2>
            <select
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              disabled={isLoadingPatients}
              className="w-full rounded-2xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-medium outline-none mb-6 focus:border-[#b85c3d]"
            >
              <option value="">{isLoadingPatients ? "조회 중..." : "-- 환자를 선택해 주세요 --"}</option>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.condition})</option>)}
            </select>

            {isLoadingSchedules ? (
              <div className="text-center py-10 text-slate-400">데이터 로드 중...</div>
            ) : (
              <div className="space-y-3">
                {pendingSchedules.map((s, idx) => (
                  <div key={s.id || idx} className="p-4 rounded-2xl bg-[#faf7f0] border border-[#ead7c8] text-xs">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="bg-[#b85c3d] text-white font-bold px-2 py-0.5 rounded text-[10px]">{s.time}</span>
                      <strong className="text-slate-900 text-sm">{s.activity}</strong>
                    </div>
                    <p className="text-slate-600 bg-white p-2 rounded-lg border">{s.ai_recommendation}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
          {selectedPatientId && !isLoadingSchedules && activeReportId && pendingSchedules.length > 0 && (
            <button onClick={handleApproveAndSavePostgres} disabled={isApproving} className="w-full mt-6 rounded-2xl bg-[#b85c3d] py-3.5 text-sm font-bold text-white hover:bg-[#a64f34] disabled:bg-slate-300">
              {isApproving ? "OpenAI 동적 컴플리션 결합 중..." : "최종 스케줄 승인 및 영속 리포트 생성"}
            </button>
          )}
        </div>

        <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold mb-4">승인 완료된 AI 케어 리포트</h2>
          {generatedReport ? (
            <div className="border-2 border-emerald-500 rounded-2xl p-4 bg-white space-y-3 text-sm">
              <div className="border-b pb-2 flex justify-between items-center">
                <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded font-bold">{generatedReport.status}</span>
                <span className="text-[10px] text-slate-400 font-mono">{generatedReport.generated_at}</span>
              </div>
              <p className="text-xs text-slate-500 font-mono">UUID: {generatedReport.report_id}</p>
              <div>
                <h4 className="font-bold text-slate-800">1. 환자 프로필</h4>
                <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border mt-1">• 성함: {generatedReport.patient_name} / • 병력: {generatedReport.condition}</p>
              </div>
              <div>
                <h4 className="font-bold text-slate-800">2. 종합 진단 및 타임라인 요약</h4>
                <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border mt-1 leading-relaxed">{generatedReport.summary}</p>
              </div>
              <div>
                <h4 className="font-bold text-slate-800">3. 확정 스케줄 목록</h4>
                <div className="space-y-1 mt-1">
                  {generatedReport.schedules.map((s, i) => (
                    <div key={i} className="text-xs flex gap-2 border-b py-1 text-slate-700">
                      <span className="bg-slate-800 text-white px-1.5 py-0.5 rounded font-bold font-mono">{s.time}</span>
                      <strong>{s.activity}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-dashed rounded-2xl py-32 text-center text-slate-400 text-sm">관리자 승인이 확인되어 AI 케어 리포트가 이곳에 출력됩니다.</div>
          )}
        </div>
      </div>
    </div>
  );
}
