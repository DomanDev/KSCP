package com.domandev.kscp.feature.guardianaiplan

import com.domandev.kscp.data.repository.GuardianAiRequest
import com.domandev.kscp.data.repository.GuardianApprovedAiSchedule
import com.domandev.kscp.data.repository.GuardianPatient
import com.domandev.kscp.data.repository.GuardianSurveyResponseSummary

data class GuardianAiScheduleTypeOption(
    val id:
        String,

    val title:
        String,

    val subtitle:
        String,

    val description:
        String,

    val emphasis:
        List<String>,

    val promptGuide:
        String,
)

internal const val GUARDIAN_AI_BASE_SCHEDULE_TYPE_ID =
    "comprehensive"

val guardianAiScheduleTypeOptions =
    listOf(
        GuardianAiScheduleTypeOption(
            id =
                "comprehensive",

            title =
                "기본 돌봄형",

            subtitle =
                "기본 돌봄 전체 반영",

            description =
                "식사, 위생, 수면, 이동, 복약 알림 등 기본 돌봄 요소와 환자별 주의사항을 전체적으로 반영합니다.",

            emphasis =
                listOf(
                    "식사",
                    "위생",
                    "수면",
                    "이동",
                    "복약 알림",
                    "주의사항",
                ),

            promptGuide =
                "기본 돌봄 요소와 환자별 주의사항을 균형 있게 반영한 케어 스케줄을 생성합니다.",
        ),

        GuardianAiScheduleTypeOption(
            id =
                "cognitive",

            title =
                "인지·정서 안정형",

            subtitle =
                "대화와 정서 안정 중심",

            description =
                "대화, 회상 활동, 음악 감상, TV·드라마·영화 시청 등 정서 안정과 인지 자극 활동을 강화합니다.",

            emphasis =
                listOf(
                    "대화",
                    "회상 활동",
                    "음악 감상",
                    "정서 안정",
                    "인지 활동",
                ),

            promptGuide =
                "인지 상태와 정서 안정을 고려해 대화, 회상, 음악·영상 감상 등 정서·인지 활동을 포함합니다.",
        ),

        GuardianAiScheduleTypeOption(
            id =
                "functional",

            title =
                "기능 회복·활동 유지형",

            subtitle =
                "신체 기능 유지 중심",

            description =
                "보행, 관절 움직임, 근력 유지, 스트레칭, 실내 활동 등 신체 기능 유지와 회복을 돕는 활동을 포함합니다.",

            emphasis =
                listOf(
                    "보행",
                    "관절 움직임",
                    "근력 유지",
                    "스트레칭",
                    "실내 활동",
                ),

            promptGuide =
                "환자의 보행, 관절 움직임, 근력 유지, 스트레칭 등 기능 유지 활동을 포함합니다.",
        ),
    )

internal fun normalizeGuardianAiScheduleTypeIds(
    selectedTypeIds: List<String>,
): List<String> {
    val allowedAdditionalTypeIds =
        guardianAiScheduleTypeOptions
            .map {
                it.id
            }
            .filter {
                it !=
                    GUARDIAN_AI_BASE_SCHEDULE_TYPE_ID
            }
            .toSet()

    val additionalTypeIds =
        selectedTypeIds
            .filter {
                it in
                    allowedAdditionalTypeIds
            }
            .distinct()

    return listOf(
        GUARDIAN_AI_BASE_SCHEDULE_TYPE_ID,
    ) + additionalTypeIds
}

enum class GuardianAiPlanView {
    VIP,
    WEEKLY,
}

data class GuardianAiScheduleUiState(
    val patients:
        List<GuardianPatient> =
        emptyList(),

    val surveyResponses:
        List<GuardianSurveyResponseSummary> =
        emptyList(),

    val aiRequests:
        List<GuardianAiRequest> =
        emptyList(),

    val approvedSchedules:
        List<GuardianApprovedAiSchedule> =
        emptyList(),

    val selectedPatientId:
        String? = null,

    val selectedScheduleId:
        String? = null,

    val selectedView:
        GuardianAiPlanView =
        GuardianAiPlanView.VIP,

    val isLoading:
        Boolean = true,

    val isRequesting:
        Boolean = false,

    val isRefreshing:
        Boolean = false,

    val isSurveyStateAvailable:
        Boolean = false,

    val isAiRequestStateAvailable:
        Boolean = false,

    val errorMessage:
        String? = null,

    val warningMessage:
        String? = null,

    val feedbackMessage:
        String? = null,
) {
    val selectedPatient:
        GuardianPatient?
        get() =
            patients.firstOrNull {
                it.id ==
                    selectedPatientId
            }

    val selectedSurveyResponse:
        GuardianSurveyResponseSummary?
        get() {
            val patientId =
                selectedPatientId
                    ?: return null

            return surveyResponses
                .filter {
                    it.patientId ==
                        patientId
                }
                .maxByOrNull {
                    it.updatedAt
                }
        }

    val selectedAiRequest:
        GuardianAiRequest?
        get() {
            val responseId =
                selectedSurveyResponse
                    ?.id
                    ?: return null

            return aiRequests
                .filter {
                    it.surveyResponseId ==
                        responseId
                }
                .maxByOrNull {
                    it.createdAt
                }
        }

    val selectedPatientSchedules:
        List<GuardianApprovedAiSchedule>
        get() {
            val patientId =
                selectedPatientId
                    ?: return emptyList()

            return approvedSchedules
                .filter {
                    it.patientId ==
                        patientId
                }
        }

    val selectedSchedule:
        GuardianApprovedAiSchedule?
        get() {
            val schedules =
                selectedPatientSchedules

            return schedules
                .firstOrNull {
                    it.id ==
                        selectedScheduleId
                }
                ?: schedules
                    .firstOrNull()
        }

    val canRequestSchedule:
        Boolean
        get() {
            if (
                !isSurveyStateAvailable ||
                !isAiRequestStateAvailable ||
                selectedSurveyResponse ==
                null ||
                isRequesting
            ) {
                return false
            }

            val request =
                selectedAiRequest

            return (
                request == null ||
                    request.status
                        .uppercase() in
                    setOf(
                        "REJECTED",
                        "COMPLETED",
                    )
            )
        }
}