"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { apiClient } from "@/lib/apiClient"; 

interface Patient { id: string; name: string; condition: string; }
interface Schedule { id: string; time: string; activity: string; ai_recommendation: string; }

export default function AiSchedulePage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [schedules, setSchedules] = useState<Schedule[]>([]);

  const [isLoadingPatients, setIsLoadingPatients] = useState<boolean>(false);
  const [isLoadingSchedules, setIsLoadingSchedules] = useState<boolean>(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  useEffect(() => {
    async function fetchPatients() {
      setIsLoadingPatients(true);
      try {
        const data = await apiClient<Patient[]>("/api/patients");
        setPatients(data || []);
      } catch (err) {
        console.error("환자 데이터 바인딩 실패:", err);
      } finally {
        setIsLoadingPatients(false);
      }
    }
    fetchPatients();
  }, []);

  useEffect(() => {
    if (!selectedPatientId) {
      setSchedules([]);
      setSelectedPatient(null);
      return;
    }

    async function fetchSchedules() {
      setIsLoadingSchedules(true);
      try {
        const rawData = await apiClient<any>(`/api/admin/ai-reports/by-patient/${selectedPatientId}`);
        const dataList = Array.isArray(rawData) ? rawData : [];
        
        const approvedReport = dataList.find((r: any) => r.generation_status === "GENERATED");

        if (approvedReport && approvedReport.original_result) {
          const resultObj = typeof approvedReport.original_result === "string" 
            ? JSON.parse(approvedReport.original_result) 
            : approvedReport.original_result;
          setSchedules(resultObj.schedules || []);
        } else {
          setSchedules([]);
        }
      } catch (err) {
        console.error("스케줄 데이터 동기화 실패:", err);
        setSchedules([]);
      } finally {
        setIsLoadingSchedules(false);
      }
    }
    fetchSchedules();
    setSelectedPatient(patients.find((p) => p.id === selectedPatientId) || null);
  }, [selectedPatientId, patients]);

  return (
    <div className="p-6 max-w-5xl mx-auto bg-slate-50 min-h-screen">
      <header className="mb-6 rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI 케어 리포트 확정 타임라인</h1>
          <p className="text-sm text-slate-500 mt-1">데이터 레이어에 최종 승인 및 영속화 커밋이 끝난 당일 요양 타임라인입니다.</p>
        </div>
        <Link href="/dashboard" className="rounded-xl border border-[#ddcdbd] bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-[#b85c3d] hover:text-[#b85c3d]">대시보드</Link>
      </header>

      <div className="rounded-3xl border border-[#ead7c8] bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 border-b border-[#f7f3eb] pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-950">대상자 실시간 조회</h2>
            <p className="text-xs text-slate-400 mt-0.5">데이터 동기화 완료 상태</p>
          </div>
          <div className="w-full sm:w-72">
            <select
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              disabled={isLoadingPatients}
              className="w-full rounded-2xl border border-[#ddcdbd] bg-white px-4 py-3 text-sm font-medium outline-none transition focus:border-[#b85c3d]"
            >
              <option value="">{isLoadingPatients ? "조회 중..." : "-- 환자를 선택하세요 --"}</option>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        </div>

        <div className="mt-8">
          {isLoadingSchedules ? (
            <div className="text-center py-20 text-slate-400">데이터 스캔 중...</div>
          ) : !selectedPatientId ? (
            <div className="text-center py-20 text-slate-400 border border-dashed rounded-2xl">조회할 대상을 상단 콤보박스에서 지정해 주세요.</div>
          ) : (
            <div>
              <div className="mb-6 rounded-2xl bg-[#faf7f0] border border-[#ead7c8] p-4 text-sm font-bold text-slate-900">
                👤 {selectedPatient?.name} (진단 레코드: {selectedPatient?.condition})
              </div>

              {schedules.length === 0 ? (
                <div className="text-center py-20 text-slate-400 border border-dashed rounded-2xl">📅 해당 환자에게 최종 확정 및 커밋된 AI 케어 리포트가 존재하지 않습니다.</div>
              ) : (
                <div className="relative ml-4 border-l-2 border-[#ead7c8] space-y-6 pl-6">
                  {schedules.map((s) => (
                    <div key={s.id} className="relative">
                      <span className="absolute -left[31px] top-2 h-3 w-3 rounded-full border-2 border-white bg-[#b85c3d] ring-4 ring-[#faf7f0]"></span>
                      <div className="rounded-2xl border border-[#f0e4dc] bg-white p-5 shadow-sm hover:border-[#b85c3d] transition">
                        <div className="flex justify-between items-center text-xs">
                          <span className="bg-[#b85c3d] text-white font-bold px-3 py-1 rounded-lg">{s.time}</span>
                          <span className="text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md border font-bold">영속화 승인 완료 레코드</span>
                        </div>
                        <h4 className="mt-3 text-lg font-bold text-slate-900">{s.activity}</h4>
                        <p className="mt-3 text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border leading-relaxed">💡 <b>AI 행동 요령 가이드:</b> {s.ai_recommendation}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
