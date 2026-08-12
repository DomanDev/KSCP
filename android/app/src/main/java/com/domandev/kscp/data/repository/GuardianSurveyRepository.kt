package com.domandev.kscp.data.repository

import com.domandev.kscp.data.remote.api.GuardianApi
import com.domandev.kscp.data.remote.dto.GuardianPatientSurveyDetailDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyQuestionDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyResponseCreateRequestDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyResponseDto
import com.domandev.kscp.data.remote.dto.GuardianPatientDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyPatientUpdateRequestDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyUpdateRequestDto
import com.domandev.kscp.data.remote.dto.GuardianAiRequestDto
import com.domandev.kscp.data.remote.dto.GuardianAiRequestCreateDto
import com.domandev.kscp.data.remote.dto.GuardianAiResultDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyResponseSummaryDto

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.contentOrNull
import retrofit2.HttpException


enum class GuardianSurveyQuestionType {
    TEXT,
    TEXTAREA,
    NUMBER,
    SINGLE_CHOICE,
    MULTIPLE_CHOICE,
    BOOLEAN,
    DATE,
    UNSUPPORTED,
}

data class GuardianSurveyQuestion(
    val id: String,
    val key: String,
    val text: String,
    val type:
        GuardianSurveyQuestionType,
    val choices: List<String>,
    val isRequired: Boolean,
    val displayOrder: Int,
)

data class GuardianSurvey(
    val id: String,
    val title: String,
    val description: String?,
    val version: Int,
    val questions:
        List<GuardianSurveyQuestion>,
)

data class GuardianSurveyResponse(
    val id: String,
    val surveyId: String,
    val patientId: String,
    val status: String,
    val submittedAt: String?,
    val answers: JsonObject,
)

data class GuardianPatientSurveyDetail(
    val patient: GuardianPatient,
    val response:
        GuardianSurveyResponse,
    val canEdit: Boolean,
    val editBlockReason: String?,
)

data class GuardianSurveyResponseSummary(
    val id: String,
    val surveyId: String,
    val patientId: String,
    val status: String,
    val submittedAt: String?,
    val createdAt: String,
    val updatedAt: String,
)

data class GuardianAiRequest(
    val id: String,

    val surveyResponseId:
        String,

    val aiReportId:
        String,

    val status:
        String,

    val scheduleTypeIds:
        List<String> =
        emptyList(),

    val approvedBy:
        String?,

    val approvedAt:
        String?,

    val createdAt:
        String,
)

data class GuardianSurveyUpdateInput(
    val responseId: String,

    val name: String,

    val birthDate: String,

    val gender: String,

    val relation: String,

    val diagnosis: String?,

    val cognitiveStatus: String,

    val mobilityStatus: String,

    val address: String,

    val memo: String?,

    val profile: JsonObject,

    val answers: JsonObject,
)

class GuardianSurveyRepository(
    private val guardianApi:
        GuardianApi,
) {
        suspend fun getPatient(
            patientId: String,
        ): GuardianPatient {
            return guardianApi
                .getMyPatient(
                    patientId = patientId,
                )
                .toGuardianPatient()
        }

        suspend fun updatePatientSurveyProfile(
            patientId: String,
            cognitiveStatus: String,
            mobilityStatus: String,
            profile: JsonObject,
        ): GuardianPatient {
            val request =
                buildJsonObject {
                    put(
                        "cognitive_status",
                        cognitiveStatus,
                    )

                    put(
                        "mobility_status",
                        mobilityStatus,
                    )

                    put(
                        "profile",
                        profile,
                    )
                }

            return guardianApi
                .updatePatient(
                    patientId = patientId,
                    request = request,
                )
                .toGuardianPatient()
        }

    suspend fun getActiveSurvey():
        GuardianSurvey {
        return guardianApi
            .getActiveSurvey()
            .toDomain()
    }

    suspend fun getSurveyOrNull(
        surveyId: String,
    ): GuardianSurvey? {
        return try {
            guardianApi
                .getSurvey(
                    surveyId = surveyId,
                )
                .toDomain()
        } catch (
            exception: HttpException
        ) {
            if (exception.code() == 404) {
                null
            } else {
                throw exception
            }
        }
    }

    suspend fun getPatientSurveyOrNull(
        patientId: String,
    ): GuardianPatientSurveyDetail? {
        return try {
            guardianApi
                .getPatientSurvey(
                    patientId = patientId,
                )
                .toDomain()
        } catch (
            exception: HttpException
        ) {
            if (exception.code() == 404) {
                null
            } else {
                throw exception
            }
        }
    }

    suspend fun submitSurvey(
        surveyId: String,
        patientId: String,
        answers: JsonObject,
    ): GuardianSurveyResponse {
        return guardianApi
            .submitSurveyResponse(
                GuardianSurveyResponseCreateRequestDto(
                    surveyId = surveyId,
                    patientId = patientId,
                    answers = answers,
                ),
            )
            .toDomain()
    }

    suspend fun updateSurvey(
        input:
            GuardianSurveyUpdateInput,
    ): GuardianPatientSurveyDetail {
        return guardianApi
            .updatePatientSurvey(
                responseId =
                    input.responseId,

                request =
                    GuardianSurveyUpdateRequestDto(
                        patient =
                            GuardianSurveyPatientUpdateRequestDto(
                                name =
                                    input.name.trim(),

                                birthDate =
                                    input.birthDate,

                                gender =
                                    input.gender,

                                relation =
                                    input.relation,

                                diagnosis =
                                    input.diagnosis
                                        ?.trim()
                                        ?.takeIf {
                                            it.isNotBlank()
                                        },

                                cognitiveStatus =
                                    input.cognitiveStatus,

                                mobilityStatus =
                                    input.mobilityStatus,

                                address =
                                    input.address.trim(),

                                memo =
                                    input.memo
                                        ?.trim()
                                        ?.takeIf {
                                            it.isNotBlank()
                                        },

                                profile =
                                    input.profile,
                            ),

                        answers =
                            input.answers,
                    ),
            )
            .toDomain()
    }

    suspend fun getMySurveyResponseSummaries():
        List<GuardianSurveyResponseSummary> {
        return guardianApi
            .getMySurveyResponseSummaries()
            .map {
                it.toDomain()
            }
    }

    suspend fun getMyAiRequests():
        List<GuardianAiRequest> {
        return guardianApi
            .getMyAiRequests()
            .map {
                it.toDomain()
            }
    }

    suspend fun requestAiSchedule(
        responseId:
            String,

        scheduleTypeIds:
            List<String>,
    ): GuardianAiRequest {

        return guardianApi
            .requestAiSchedule(
                responseId =
                    responseId,

                request =
                    GuardianAiRequestCreateDto(
                        scheduleTypeIds =
                            scheduleTypeIds
                                .distinct(),
                    ),
            )
            .toDomain()
    }

    suspend fun getMyApprovedAiSchedules():
        List<GuardianApprovedAiSchedule> {
        return guardianApi
            .getMyApprovedAiResults()
            .toApprovedAiSchedules()
    }

}

private fun GuardianSurveyDto.toDomain():
    GuardianSurvey {
    return GuardianSurvey(
        id = id,
        title = title,
        description = description,
        version = version,
        questions =
            questions
                .sortedBy {
                    it.displayOrder
                }
                .map {
                    it.toDomain()
                },
    )
}

private fun GuardianSurveyQuestionDto.toDomain():
    GuardianSurveyQuestion {
    return GuardianSurveyQuestion(
        id = id,
        key = questionKey,
        text = questionText,
        type =
            questionType
                .toQuestionType(),
        choices =
            options.toChoices(),
        isRequired =
            isRequired,
        displayOrder =
            displayOrder,
    )
}

private fun GuardianSurveyResponseDto.toDomain():
    GuardianSurveyResponse {
    return GuardianSurveyResponse(
        id = id,
        surveyId = surveyId,
        patientId = patientId,
        status = status,
        submittedAt = submittedAt,
        answers = answers,
    )
}

private fun GuardianPatientSurveyDetailDto.toDomain():
    GuardianPatientSurveyDetail {
    return GuardianPatientSurveyDetail(
        patient =
            patient.toGuardianPatient(),
        response =
            surveyResponse.toDomain(),
        canEdit =
            canEdit,
        editBlockReason =
            editBlockReason,
    )
}

private fun GuardianPatientDto.toGuardianPatient():
    GuardianPatient {
    return GuardianPatient(
        id = id,
        guardianId = guardianId,
        name = name,
        birthDate = birthDate,
        gender = gender,
        relation = relation,
        phone = phone,
        diagnosis = diagnosis,
        cognitiveStatus =
            cognitiveStatus,
        mobilityStatus =
            mobilityStatus,
        address = address,
        memo = memo,
        careStatus = careStatus,
        profile = profile,
        createdAt = createdAt,
        updatedAt = updatedAt,
    )
}

private fun String.toQuestionType():
    GuardianSurveyQuestionType {
    return when (this) {
        "TEXT" ->
            GuardianSurveyQuestionType.TEXT

        "TEXTAREA" ->
            GuardianSurveyQuestionType.TEXTAREA

        "NUMBER" ->
            GuardianSurveyQuestionType.NUMBER

        "SINGLE_CHOICE" ->
            GuardianSurveyQuestionType
                .SINGLE_CHOICE

        "MULTIPLE_CHOICE" ->
            GuardianSurveyQuestionType
                .MULTIPLE_CHOICE

        "BOOLEAN" ->
            GuardianSurveyQuestionType.BOOLEAN

        "DATE" ->
            GuardianSurveyQuestionType.DATE

        else ->
            GuardianSurveyQuestionType
                .UNSUPPORTED
    }
}

private fun JsonElement?.toChoices():
    List<String> {
    return when (this) {
        is JsonObject ->
            (
                this["choices"]
                    as? JsonArray
            )
                ?.mapNotNull {
                    element ->
                    (
                        element
                            as? JsonPrimitive
                    )
                        ?.content
                }
                .orEmpty()

        is JsonArray ->
            mapNotNull {
                element ->
                (
                    element
                        as? JsonPrimitive
                )
                    ?.content
            }

        else ->
            emptyList()
    }
}

private fun GuardianSurveyResponseSummaryDto
    .toDomain():
    GuardianSurveyResponseSummary {
    return GuardianSurveyResponseSummary(
        id = id,
        surveyId = surveyId,
        patientId = patientId,
        status = status,
        submittedAt = submittedAt,
        createdAt = createdAt,
        updatedAt = updatedAt,
    )
}

private fun GuardianAiRequestDto
    .toDomain():
    GuardianAiRequest {
    return GuardianAiRequest(
        id = id,
        surveyResponseId =
            surveyResponseId,
        aiReportId =
            aiReportId,
        status =
            status,

        scheduleTypeIds =
            scheduleTypeIds,

        approvedBy =
            approvedBy,
        approvedAt =
            approvedAt,
        createdAt =
            createdAt,
    )
}

private fun List<GuardianAiResultDto>
    .toApprovedAiSchedules():
    List<GuardianApprovedAiSchedule> {

    val validRows =
        filter {
            !it.patientId
                .isNullOrBlank()
        }

    val versionByResultId =
        mutableMapOf<String, Int>()

    validRows
        .groupBy {
            it.patientId
        }
        .values
        .forEach {
            patientRows ->

            /*
             * /api/results/me 는
             * 최신 승인 결과부터 반환한다.
             *
             * 버전 번호는 오래된 결과부터
             * v1, v2 ... 로 부여한다.
             */
            patientRows
                .asReversed()
                .forEachIndexed {
                    index,
                    row ->

                    versionByResultId[
                        row.id
                    ] =
                        index + 1
                }
        }

    return validRows
        .mapNotNull {
            row ->

            val patientId =
                row.patientId
                    ?: return@mapNotNull null

            val normalized =
                row.result
                    .toNormalizedAiResult()

            GuardianApprovedAiSchedule(
                id =
                    row.id,

                versionLabel =
                    "v${
                        versionByResultId[
                            row.id
                        ] ?: 1
                    }",

                patientId =
                    patientId,

                patientName =
                    row.patientName,

                surveyResponseId =
                    row.surveyResponseId,

                aiReportId =
                    row.aiReportId,

                approvedAt =
                    row.approvedAt,

                createdAt =
                    row.createdAt,

                updatedAt =
                    row.updatedAt,

                vipPlan =
                    normalized.first,

                weeklySchedule =
                    normalized.second,
            )
        }
}

private fun JsonObject.toNormalizedAiResult():
    Pair<
        GuardianVipPlan,
        List<GuardianDaySchedule>
    > {

    val vipObject =
        this[
            "vipPlan"
        ] as? JsonObject

    val weeklyArray =
        this[
            "weeklySchedule"
        ] as? JsonArray

    val vipPlan =
        vipObject
            .toGuardianVipPlan()

    val weeklySchedule =
        weeklyArray
            ?.mapNotNull {
                element ->

                (
                    element
                        as? JsonObject
                )
                    ?.toGuardianDaySchedule()
            }
            .orEmpty()

    return vipPlan to
        weeklySchedule
}

private fun JsonObject?.toGuardianVipPlan():
    GuardianVipPlan {

    val value =
        this

    if (value == null) {
        return defaultGuardianVipPlan()
    }

    val risks =
        (
            value[
                "detailedCareRisks"
            ] as? JsonArray
        )
            ?.mapNotNull {
                element ->

                (
                    element
                        as? JsonObject
                )
                    ?.toGuardianCareRisk()
            }
            .orEmpty()

    val emergency =
        (
            value[
                "emergencyProtocol"
            ] as? JsonObject
        )
            .toGuardianEmergencyProtocol()

    return GuardianVipPlan(
        title =
            value.stringOrDefault(
                key = "title",
                defaultValue =
                    "AI 케어 스케줄",
            ),

        subtitle =
            value.stringOrDefault(
                key = "subtitle",
                defaultValue =
                    "최종 승인된 돌봄 계획",
            ),

        clinicalPurpose =
            value.stringArray(
                "clinicalPurpose",
            ),

        detailedCareRisks =
            risks,

        behavioralInterventions =
            value.stringArray(
                "behavioralInterventions",
            ),

        environmentalSafetyGuides =
            value.stringArray(
                "environmentalSafetyGuides",
            ),

        emergencyProtocol =
            emergency,
    )
}

private fun JsonObject.toGuardianCareRisk():
    GuardianCareRisk {

    return GuardianCareRisk(
        riskFactor =
            stringOrDefault(
                key =
                    "risk_factor",
                defaultValue =
                    "위험 요소",
            ),

        triggerCondition =
            stringOrDefault(
                key =
                    "trigger_condition",
                defaultValue =
                    "등록된 발생 조건이 없습니다.",
            ),

        preventionGuide =
            stringOrDefault(
                key =
                    "prevention_guide",
                defaultValue =
                    "등록된 예방 방법이 없습니다.",
            ),
    )
}

private fun JsonObject?
    .toGuardianEmergencyProtocol():
    GuardianEmergencyProtocol {

    if (this == null) {
        return defaultEmergencyProtocol()
    }

    return GuardianEmergencyProtocol(
        designatedHospital =
            stringOrDefault(
                key =
                    "designated_hospital",
                defaultValue =
                    "등록된 정보가 없습니다.",
            ),

        firstAction =
            stringOrDefault(
                key =
                    "first_action",
                defaultValue =
                    "등록된 정보가 없습니다.",
            ),

        crucialInfo =
            stringOrDefault(
                key =
                    "crucial_info",
                defaultValue =
                    "등록된 정보가 없습니다.",
            ),
    )
}

private fun JsonObject
    .toGuardianDaySchedule():
    GuardianDaySchedule {

    val tasks =
        (
            this[
                "tasks"
            ] as? JsonArray
        )
            ?.mapNotNull {
                element ->

                (
                    element
                        as? JsonObject
                )
                    ?.toGuardianScheduleTask()
            }
            .orEmpty()

    return GuardianDaySchedule(
        day =
            stringOrDefault(
                key = "day",
                defaultValue =
                    "요일 미지정",
            ),

        tasks =
            tasks,
    )
}

private fun JsonObject
    .toGuardianScheduleTask():
    GuardianScheduleTask {

    return GuardianScheduleTask(
        time =
            stringOrDefault(
                key = "time",
                defaultValue =
                    "시간 미지정",
            ),

        category =
            stringOrDefault(
                key = "category",
                defaultValue =
                    "일반",
            ),

        title =
            stringOrDefault(
                key = "title",
                defaultValue =
                    "돌봄 일정",
            ),

        detail =
            stringOrDefault(
                key = "detail",
                defaultValue =
                    "상세 내용이 없습니다.",
            ),

        reason =
            stringOrDefault(
                key = "reason",
                defaultValue =
                    "선정 이유가 없습니다.",
            ),

        priority =
            stringOrDefault(
                key = "priority",
                defaultValue =
                    "선택",
            ),
    )
}

private fun JsonObject.stringOrDefault(
    key: String,
    defaultValue: String,
): String {

    val value =
        (
            this[
                key
            ] as? JsonPrimitive
        )
            ?.contentOrNull
            ?.trim()
            .orEmpty()

    return value
        .ifBlank {
            defaultValue
        }
}

private fun JsonObject.stringArray(
    key: String,
): List<String> {

    return (
        this[
            key
        ] as? JsonArray
    )
        ?.mapNotNull {
            element ->

            (
                element
                    as? JsonPrimitive
            )
                ?.contentOrNull
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                }
        }
        .orEmpty()
}

private fun defaultGuardianVipPlan():
    GuardianVipPlan {

    return GuardianVipPlan(
        title =
            "AI 케어 스케줄",

        subtitle =
            "최종 승인된 돌봄 계획",

        clinicalPurpose =
            emptyList(),

        detailedCareRisks =
            emptyList(),

        behavioralInterventions =
            emptyList(),

        environmentalSafetyGuides =
            emptyList(),

        emergencyProtocol =
            defaultEmergencyProtocol(),
    )
}

private fun defaultEmergencyProtocol():
    GuardianEmergencyProtocol {

    return GuardianEmergencyProtocol(
        designatedHospital =
            "등록된 정보가 없습니다.",

        firstAction =
            "등록된 정보가 없습니다.",

        crucialInfo =
            "등록된 정보가 없습니다.",
    )
}