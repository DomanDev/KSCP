package com.domandev.kscp.data.repository

data class GuardianApprovedAiSchedule(
    val id: String,
    val versionLabel: String,
    val patientId: String,
    val patientName: String?,
    val surveyResponseId: String,
    val aiReportId: String,
    val approvedAt: String?,
    val createdAt: String,
    val updatedAt: String,
    val vipPlan:
        GuardianVipPlan,
    val weeklySchedule:
        List<GuardianDaySchedule>,
)

data class GuardianVipPlan(
    val title: String,
    val subtitle: String,
    val clinicalPurpose:
        List<String>,
    val detailedCareRisks:
        List<GuardianCareRisk>,
    val behavioralInterventions:
        List<String>,
    val environmentalSafetyGuides:
        List<String>,
    val emergencyProtocol:
        GuardianEmergencyProtocol,
)

data class GuardianCareRisk(
    val riskFactor: String,
    val triggerCondition: String,
    val preventionGuide: String,
)

data class GuardianEmergencyProtocol(
    val designatedHospital: String,
    val firstAction: String,
    val crucialInfo: String,
)

data class GuardianDaySchedule(
    val day: String,
    val tasks:
        List<GuardianScheduleTask>,
)

data class GuardianScheduleTask(
    val time: String,
    val category: String,
    val title: String,
    val detail: String,
    val reason: String,
    val priority: String,
)