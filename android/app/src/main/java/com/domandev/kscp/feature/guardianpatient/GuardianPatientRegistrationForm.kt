package com.domandev.kscp.feature.guardianpatient

import com.domandev.kscp.data.repository.GuardianPatientCreateInput
import com.domandev.kscp.data.repository.GuardianPatient
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.format.ResolverStyle
import java.util.Locale
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

enum class GuardianPatientRegistrationStep(
    val title:
        String,

    val subtitle:
        String,

    val shortLabel:
        String,
) {
    BASIC(
        title = "기본 정보",
        subtitle = "성함 · 생년월일 · 성별 · 혈액형 · 진단",
        shortLabel = "기본",
    ),

    CONTACT(
        title = "보호자 · 연락처",
        subtitle = "주보호자 · 부보호자 · 주치의 · 약국",
        shortLabel = "연락처",
    ),

    HOME(
        title = "주거 환경",
        subtitle = "주소 · 엘리베이터 · 안전장치 · 반려동물",
        shortLabel = "주거",
    ),

    HEALTH(
        title = "건강 상태 · ADL",
        subtitle = "인지 · 의식 · 이동 · 식이 · ADL/IADL",
        shortLabel = "건강",
    ),

    MEDICATION(
        title = "복약 · 의료 이력",
        subtitle = "복용 약물 · 특수 투약 · 최근 입원/수술",
        shortLabel = "복약",
    ),

    ROUTINE(
        title = "일상 생활 루틴",
        subtitle = "하루 일과 · 식사 · 배설 · 위생",
        shortLabel = "일상",
    ),

    COGNITIVE(
        title = "인지 · 정서 · 비상",
        subtitle = "문제 행동 · 돌발 상황 · 비상 연락",
        shortLabel = "인지",
    ),

    WORK(
        title = "근무 조건 · 요청사항",
        subtitle = "근무 시간 · 식사/숙소 · 업무 제외 · 요청사항",
        shortLabel = "근무",
    ),
}

val guardianPatientRegistrationSteps =
    listOf(
        GuardianPatientRegistrationStep.BASIC,
        GuardianPatientRegistrationStep.CONTACT,
        GuardianPatientRegistrationStep.HOME,
        GuardianPatientRegistrationStep.HEALTH,
        GuardianPatientRegistrationStep.MEDICATION,
        GuardianPatientRegistrationStep.ROUTINE,
        GuardianPatientRegistrationStep.COGNITIVE,
        GuardianPatientRegistrationStep.WORK,
    )

enum class GuardianPatientRegistrationField {
    NAME,
    BIRTH_DATE,
    GENDER,
    RELATION,
    DISEASE_PRECAUTION,

    PRIMARY_GUARDIAN_NAME,
    PRIMARY_GUARDIAN_PHONE,

    ADDRESS,
    SAFETY_DEVICES,

    COGNITIVE_STATUS,
    CONSCIOUSNESS,
    MOBILITY_TYPE,
    MEAL_TYPE,
    FOOD_PREFERENCE,

    UNEXPECTED_MANUAL,
    EMERGENCY_HOSPITAL,
    EMERGENCY_DECISION,

    WORK_TYPE,
}

data class GuardianPatientRegistrationValidationIssue(
    val field:
        GuardianPatientRegistrationField,

    val message:
        String,
)

val guardianRegistrationAdlItems =
    listOf(
        "식사",
        "목욕/세면",
        "착탈의",
        "화장실",
        "이동",
        "체위변경",
    )

val guardianRegistrationIadlItems =
    listOf(
        "전화 사용",
        "장보기",
        "식사 준비",
        "집안일",
        "세탁",
        "교통수단 이용",
        "약 관리",
        "재정 관리",
    )

val guardianRegistrationAssistanceOptions =
    listOf(
        "독립",
        "부분 보조",
        "완전 보조",
    )

private fun defaultAdl():
    Map<String, String> =
    guardianRegistrationAdlItems
        .associateWith {
            "독립"
        }

private fun defaultIadl():
    Map<String, String> =
    guardianRegistrationIadlItems
        .associateWith {
            "독립"
        }

data class GuardianPatientRegistrationFormState(
    // 1. 기본 정보
    val name:
        String = "",

    val birthDate:
        String = "",

    val gender:
        String = "남",

    val bloodType:
        String = "",

    val height:
        String = "",

    val weight:
        String = "",

    val relation:
        String = "",

    val diagnosis:
        String = "",

    val allergy:
        String = "",

    val insuranceType:
        String = "",

    val longTermCareGrade:
        String = "",

    val diseasePrecaution:
        String = "",

    // 2. 보호자 · 연락처
    val primaryGuardianName:
        String = "",

    val primaryGuardianPhone:
        String = "",

    val subGuardianName:
        String = "",

    val subGuardianPhone:
        String = "",

    val emergencyName:
        String = "",

    val emergencyPhone:
        String = "",

    val doctorName:
        String = "",

    val hospitalName:
        String = "",

    val hospitalPhone:
        String = "",

    val pharmacyName:
        String = "",

    // 3. 주거
    val address:
        String = "",

    val elevator:
        String = "",

    val floor:
        String = "",

    val stairs:
        String = "",

    val doorThreshold:
        String = "",

    val safetyDevices:
        List<String> =
        emptyList(),

    val bedType:
        String = "",

    val heatingCooling:
        List<String> =
        emptyList(),

    val pets:
        String = "",

    val nearbyFacilities:
        String = "",

    // 4. 건강
    val cognitiveStatus:
        String = "",

    val consciousness:
        String = "",

    val mobilityType:
        String = "",

    val mealType:
        String = "",

    val adl:
        Map<String, String> =
        defaultAdl(),

    val iadl:
        Map<String, String> =
        defaultIadl(),

    val foodPreference:
        String = "",

    // 5. 복약
    val medicationName:
        String = "",

    val medicationDose:
        String = "",

    val medicationTime:
        List<String> =
        emptyList(),

    val medicationAfterMeal:
        String = "",

    val medicationNote:
        String = "",

    val specialTreatments:
        List<String> =
        emptyList(),

    val insulinNote:
        String = "",

    val recentAdmission:
        String = "",

    val recentSurgery:
        String = "",

    val regularCareCycle:
        String = "",

    val nextAppointment:
        String = "",

    // 6. 일상
    val dailyRoutine:
        String = "",

    val mealPreparation:
        String = "",

    val bowelPattern:
        String = "",

    val diaperChange:
        String = "",

    val constipationHistory:
        String = "",

    val nightBathroomCount:
        String = "",

    val positionChangeCycle:
        String = "",

    val pressureSore:
        String = "",

    val fallHistory:
        String = "",

    val bathCycle:
        String = "",

    val sleepPatternDetail:
        String = "",

    // 7. 인지/비상
    val communication:
        String = "",

    val visionHearing:
        String = "",

    val memoryJudgement:
        String = "",

    val riskBehaviors:
        List<String> =
        emptyList(),

    val emergencyHospital:
        String = "",

    val emergencyDecision:
        String = "",

    val unexpectedManual:
        String = "",

    // 8. 근무
    val workType:
        String = "",

    val workDays:
        List<String> =
        emptyList(),

    val workTime:
        String = "",

    val breakTime:
        String = "",

    val mealSupport:
        List<String> =
        emptyList(),

    val residenceType:
        String = "",

    val desiredPay:
        String = "",

    val transportSupport:
        String = "",

    val excludedTasks:
        List<String> =
        emptyList(),

    val guardianRequest:
        String = "",

    val specialNote:
        String = "",
)

internal fun GuardianPatientRegistrationFormState
    .registrationValidationIssues(
        step:
            GuardianPatientRegistrationStep,
    ): List<GuardianPatientRegistrationValidationIssue> {

    return buildList {
        when (
            step
        ) {
            GuardianPatientRegistrationStep.BASIC -> {
                if (
                    name.trim()
                        .isBlank()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField.NAME,

                            message =
                                "성함을 입력해야 합니다.",
                        ),
                    )
                }

                if (
                    !birthDate
                        .isValidRegistrationBirthDate()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField.BIRTH_DATE,

                            message =
                                "생년월일은 MM/DD/YYYY 형식으로 입력해야 합니다.",
                        ),
                    )
                }

                if (
                    gender.isBlank()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField.GENDER,

                            message =
                                "성별을 선택해야 합니다.",
                        ),
                    )
                }

                if (
                    relation.isBlank()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField.RELATION,

                            message =
                                "환자와 보호자의 관계를 선택해야 합니다.",
                        ),
                    )
                }

                if (
                    diagnosis.trim()
                        .isNotBlank() &&
                    diseasePrecaution
                        .trim()
                        .isBlank()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField
                                    .DISEASE_PRECAUTION,

                            message =
                                "진단 및 병력을 입력한 경우 질환별 주의사항을 작성해야 합니다.",
                        ),
                    )
                }
            }

            GuardianPatientRegistrationStep.CONTACT -> {
                if (
                    primaryGuardianName
                        .trim()
                        .isBlank()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField
                                    .PRIMARY_GUARDIAN_NAME,

                            message =
                                "주 보호자 성함을 입력해야 합니다.",
                        ),
                    )
                }

                if (
                    !primaryGuardianPhone
                        .isValidRegistrationPhone()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField
                                    .PRIMARY_GUARDIAN_PHONE,

                            message =
                                "주 보호자 연락처는 010-0000-0000 형식이어야 합니다.",
                        ),
                    )
                }
            }

            GuardianPatientRegistrationStep.HOME -> {
                if (
                    address.trim()
                        .isBlank()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField.ADDRESS,

                            message =
                                "주소를 입력해야 합니다.",
                        ),
                    )
                }

                if (
                    safetyDevices
                        .isEmpty()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField
                                    .SAFETY_DEVICES,

                            message =
                                "안전장치가 없다면 '없음'을 선택해야 합니다.",
                        ),
                    )
                }
            }

            GuardianPatientRegistrationStep.HEALTH -> {
                if (
                    cognitiveStatus
                        .isBlank()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField
                                    .COGNITIVE_STATUS,

                            message =
                                "인지 상태를 선택해야 합니다.",
                        ),
                    )
                }

                if (
                    consciousness
                        .isBlank()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField
                                    .CONSCIOUSNESS,

                            message =
                                "의식 수준을 선택해야 합니다.",
                        ),
                    )
                }

                if (
                    mobilityType
                        .isBlank()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField
                                    .MOBILITY_TYPE,

                            message =
                                "이동 유형을 선택해야 합니다.",
                        ),
                    )
                }

                if (
                    mealType
                        .isBlank()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField.MEAL_TYPE,

                            message =
                                "식이 유형을 선택해야 합니다.",
                        ),
                    )
                }

                if (
                    foodPreference
                        .trim()
                        .isBlank()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField
                                    .FOOD_PREFERENCE,

                            message =
                                "선호·비선호 음식 및 식사 형태를 입력해야 합니다.",
                        ),
                    )
                }
            }

            GuardianPatientRegistrationStep.MEDICATION -> {
                // 필수 입력 없음
            }

            GuardianPatientRegistrationStep.ROUTINE -> {
                // 필수 입력 없음
            }

            GuardianPatientRegistrationStep.COGNITIVE -> {
                if (
                    unexpectedManual
                        .trim()
                        .isBlank()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField
                                    .UNEXPECTED_MANUAL,

                            message =
                                "돌발 상황 대응 매뉴얼을 입력해야 합니다.",
                        ),
                    )
                }

                if (
                    emergencyHospital
                        .trim()
                        .isBlank()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField
                                    .EMERGENCY_HOSPITAL,

                            message =
                                "응급 이송 병원을 입력해야 합니다.",
                        ),
                    )
                }

                if (
                    emergencyDecision
                        .isBlank()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField
                                    .EMERGENCY_DECISION,

                            message =
                                "119 호출 권한을 선택해야 합니다.",
                        ),
                    )
                }
            }

            GuardianPatientRegistrationStep.WORK -> {
                if (
                    workType.isBlank()
                ) {
                    add(
                        GuardianPatientRegistrationValidationIssue(
                            field =
                                GuardianPatientRegistrationField.WORK_TYPE,

                            message =
                                "근무 형태를 선택해야 합니다.",
                        ),
                    )
                }
            }
        }
    }
}

internal fun GuardianPatientRegistrationFormState
    .validateRegistrationStep(
        step:
            GuardianPatientRegistrationStep,
    ): List<String> {

    return registrationValidationIssues(
        step,
    )
        .map {
            it.message
        }
}

internal fun GuardianPatientRegistrationFormState
    .firstInvalidRegistrationField(
        step:
            GuardianPatientRegistrationStep,
    ): GuardianPatientRegistrationField? {

    return registrationValidationIssues(
        step,
    )
        .firstOrNull()
        ?.field
}

internal fun GuardianPatientRegistrationFormState
    .hasAnyRegistrationInput():
    Boolean {

    return (
        name.isNotBlank() ||
        birthDate.isNotBlank() ||
        relation.isNotBlank() ||
        diagnosis.isNotBlank() ||
        primaryGuardianName.isNotBlank() ||
        primaryGuardianPhone.isNotBlank() ||
        address.isNotBlank() ||
        cognitiveStatus.isNotBlank() ||
        medicationName.isNotBlank() ||
        dailyRoutine.isNotBlank() ||
        emergencyHospital.isNotBlank() ||
        workType.isNotBlank() ||
        guardianRequest.isNotBlank() ||
        specialNote.isNotBlank()
    )
}

internal fun GuardianPatientRegistrationFormState
    .toPatientCreateInput():
    GuardianPatientCreateInput {

    return GuardianPatientCreateInput(
        name =
            name.trim(),

        birthDate =
            birthDate
                .toIsoRegistrationBirthDate(),

        gender =
            gender
                .trim()
                .takeIf {
                    it.isNotBlank()
                },

        relation =
            relation
                .trim()
                .takeIf {
                    it.isNotBlank()
                },

        /*
         * 최신 Web 등록도 patient.phone은 null로 저장하고
         * 실제 보호자 연락처는 profile에 저장한다.
         */
        phone =
            null,

        diagnosis =
            diagnosis
                .trim()
                .takeIf {
                    it.isNotBlank()
                },

        cognitiveStatus =
            cognitiveStatus
                .toBackendCognitiveStatus(),

        mobilityStatus =
            mobilityType
                .toBackendMobilityStatus(),

        address =
            address
                .trim()
                .takeIf {
                    it.isNotBlank()
                },

        memo =
            specialNote
                .trim()
                .takeIf {
                    it.isNotBlank()
                }
                ?: guardianRequest
                    .trim()
                    .takeIf {
                        it.isNotBlank()
                    },

        profile =
            toRegistrationJson(),
    )
}

internal fun GuardianPatientRegistrationFormState
    .toSurveyAnswers():
    JsonObject {

    val adlJson =
        adl.toJsonObject()
            .toString()

    val iadlJson =
        iadl.toJsonObject()
            .toString()

    return buildJsonObject {
        put(
            "diagnosis",
            diagnosis,
        )

        put(
            "allergy",
            allergy,
        )

        put(
            "cognitiveStatus",
            cognitiveStatus,
        )

        put(
            "consciousness",
            consciousness,
        )

        put(
            "mobilityType",
            mobilityType,
        )

        put(
            "mealType",
            mealType,
        )

        put(
            "adl",
            adlJson,
        )

        put(
            "iadl",
            iadlJson,
        )

        put(
            "medicationName",
            medicationName,
        )

        put(
            "medicationDose",
            medicationDose,
        )

        put(
            "medicationTime",
            medicationTime.joinToString(
                separator =
                    ", ",
            ),
        )

        put(
            "medicationNote",
            medicationNote,
        )

        put(
            "dailyRoutine",
            dailyRoutine,
        )

        put(
            "riskBehaviors",
            riskBehaviors.joinToString(
                separator =
                    ", ",
            ),
        )

        put(
            "emergencyHospital",
            emergencyHospital,
        )

        put(
            "workType",
            workType,
        )

        put(
            "workDays",
            workDays.joinToString(
                separator =
                    ", ",
            ),
        )

        put(
            "workTime",
            workTime,
        )

        put(
            "breakTime",
            breakTime,
        )

        put(
            "diseasePrecaution",
            diseasePrecaution,
        )

        put(
            "unexpectedManual",
            unexpectedManual,
        )

        put(
            "foodPreference",
            foodPreference,
        )

        put(
            "sleepPatternDetail",
            sleepPatternDetail,
        )

        put(
            "guardianRequest",
            guardianRequest,
        )

        put(
            "specialNote",
            specialNote,
        )
    }
}

internal fun GuardianPatientRegistrationFormState
    .toRegistrationJson():
    JsonObject {

    return buildJsonObject {
        put("name", name)
        put("birthDate", birthDate)
        put("gender", gender)
        put("bloodType", bloodType)
        put("height", height)
        put("weight", weight)
        put("relation", relation)
        put("diagnosis", diagnosis)
        put("allergy", allergy)
        put("insuranceType", insuranceType)
        put(
            "longTermCareGrade",
            longTermCareGrade,
        )
        put(
            "diseasePrecaution",
            diseasePrecaution,
        )

        put(
            "primaryGuardianName",
            primaryGuardianName,
        )
        put(
            "primaryGuardianPhone",
            primaryGuardianPhone,
        )
        put(
            "subGuardianName",
            subGuardianName,
        )
        put(
            "subGuardianPhone",
            subGuardianPhone,
        )
        put(
            "emergencyName",
            emergencyName,
        )
        put(
            "emergencyPhone",
            emergencyPhone,
        )
        put(
            "doctorName",
            doctorName,
        )
        put(
            "hospitalName",
            hospitalName,
        )
        put(
            "hospitalPhone",
            hospitalPhone,
        )
        put(
            "pharmacyName",
            pharmacyName,
        )

        put("address", address)
        put("elevator", elevator)
        put("floor", floor)
        put("stairs", stairs)
        put(
            "doorThreshold",
            doorThreshold,
        )
        put(
            "safetyDevices",
            safetyDevices.toJsonArray(),
        )
        put("bedType", bedType)
        put(
            "heatingCooling",
            heatingCooling.toJsonArray(),
        )
        put("pets", pets)
        put(
            "nearbyFacilities",
            nearbyFacilities,
        )

        put(
            "cognitiveStatus",
            cognitiveStatus,
        )
        put(
            "consciousness",
            consciousness,
        )
        put(
            "mobilityType",
            mobilityType,
        )
        put("mealType", mealType)
        put("adl", adl.toJsonObject())
        put("iadl", iadl.toJsonObject())
        put(
            "foodPreference",
            foodPreference,
        )

        put(
            "medicationName",
            medicationName,
        )
        put(
            "medicationDose",
            medicationDose,
        )
        put(
            "medicationTime",
            medicationTime.toJsonArray(),
        )
        put(
            "medicationAfterMeal",
            medicationAfterMeal,
        )
        put(
            "medicationNote",
            medicationNote,
        )
        put(
            "specialTreatments",
            specialTreatments.toJsonArray(),
        )
        put(
            "insulinNote",
            insulinNote,
        )
        put(
            "recentAdmission",
            recentAdmission,
        )
        put(
            "recentSurgery",
            recentSurgery,
        )
        put(
            "regularCareCycle",
            regularCareCycle,
        )
        put(
            "nextAppointment",
            nextAppointment,
        )

        put(
            "dailyRoutine",
            dailyRoutine,
        )
        put(
            "mealPreparation",
            mealPreparation,
        )
        put(
            "bowelPattern",
            bowelPattern,
        )
        put(
            "diaperChange",
            diaperChange,
        )
        put(
            "constipationHistory",
            constipationHistory,
        )
        put(
            "nightBathroomCount",
            nightBathroomCount,
        )
        put(
            "positionChangeCycle",
            positionChangeCycle,
        )
        put(
            "pressureSore",
            pressureSore,
        )
        put(
            "fallHistory",
            fallHistory,
        )
        put(
            "bathCycle",
            bathCycle,
        )
        put(
            "sleepPatternDetail",
            sleepPatternDetail,
        )

        put(
            "communication",
            communication,
        )
        put(
            "visionHearing",
            visionHearing,
        )
        put(
            "memoryJudgement",
            memoryJudgement,
        )
        put(
            "riskBehaviors",
            riskBehaviors.toJsonArray(),
        )
        put(
            "emergencyHospital",
            emergencyHospital,
        )
        put(
            "emergencyDecision",
            emergencyDecision,
        )
        put(
            "unexpectedManual",
            unexpectedManual,
        )

        put("workType", workType)
        put(
            "workDays",
            workDays.toJsonArray(),
        )
        put("workTime", workTime)
        put("breakTime", breakTime)
        put(
            "mealSupport",
            mealSupport.toJsonArray(),
        )
        put(
            "residenceType",
            residenceType,
        )
        put(
            "desiredPay",
            desiredPay,
        )
        put(
            "transportSupport",
            transportSupport,
        )
        put(
            "excludedTasks",
            excludedTasks.toJsonArray(),
        )
        put(
            "guardianRequest",
            guardianRequest,
        )
        put(
            "specialNote",
            specialNote,
        )
    }
}

internal fun JsonObject
    .toRegistrationFormState():
    GuardianPatientRegistrationFormState {

    return GuardianPatientRegistrationFormState(
        name =
            stringValue(
                "name",
            ),

        birthDate =
            stringValue(
                "birthDate",
            )
                .ifBlank {
                    stringValue(
                        "birth_date",
                    )
                }
                .toRegistrationDisplayDate(),

        gender =
            stringValue(
                "gender",
            )
                .toRegistrationGender(),

        bloodType =
            stringValue(
                "bloodType",
            ),

        height =
            stringValue(
                "height",
            ),

        weight =
            stringValue(
                "weight",
            ),

        relation =
            stringValue(
                "relation",
            ),

        diagnosis =
            stringValue(
                "diagnosis",
            ),

        allergy =
            stringValue(
                "allergy",
            ),

        insuranceType =
            stringValue(
                "insuranceType",
            ),

        longTermCareGrade =
            stringValue(
                "longTermCareGrade",
            ),

        diseasePrecaution =
            stringValue(
                "diseasePrecaution",
            ),

        primaryGuardianName =
            stringValue(
                "primaryGuardianName",
            ),

        primaryGuardianPhone =
            stringValue(
                "primaryGuardianPhone",
            ),

        subGuardianName =
            stringValue(
                "subGuardianName",
            ),

        subGuardianPhone =
            stringValue(
                "subGuardianPhone",
            ),

        emergencyName =
            stringValue(
                "emergencyName",
            ),

        emergencyPhone =
            stringValue(
                "emergencyPhone",
            ),

        doctorName =
            stringValue(
                "doctorName",
            ),

        hospitalName =
            stringValue(
                "hospitalName",
            ),

        hospitalPhone =
            stringValue(
                "hospitalPhone",
            ),

        pharmacyName =
            stringValue(
                "pharmacyName",
            ),

        address =
            stringValue(
                "address",
            ),

        elevator =
            stringValue(
                "elevator",
            ),

        floor =
            stringValue(
                "floor",
            ),

        stairs =
            stringValue(
                "stairs",
            ),

        doorThreshold =
            stringValue(
                "doorThreshold",
            ),

        safetyDevices =
            stringList(
                "safetyDevices",
            ),

        bedType =
            stringValue(
                "bedType",
            ),

        heatingCooling =
            stringList(
                "heatingCooling",
            ),

        pets =
            stringValue(
                "pets",
            ),

        nearbyFacilities =
            stringValue(
                "nearbyFacilities",
            ),

        cognitiveStatus =
            stringValue(
                "cognitiveStatus",
            )
                .ifBlank {
                    stringValue(
                        "cognitive_status",
                    )
                }
                .toRegistrationCognitiveLabel(),

        consciousness =
            stringValue(
                "consciousness",
            ),

        mobilityType =
            stringValue(
                "mobilityType",
            )
                .ifBlank {
                    stringValue(
                        "mobility_status",
                    )
                }
                .toRegistrationMobilityLabel(),

        mealType =
            stringValue(
                "mealType",
            ),

        adl =
            stringMap(
                key =
                    "adl",

                defaults =
                    defaultAdl(),
            ),

        iadl =
            stringMap(
                key =
                    "iadl",

                defaults =
                    defaultIadl(),
            ),

        foodPreference =
            stringValue(
                "foodPreference",
            ),

        medicationName =
            stringValue(
                "medicationName",
            ),

        medicationDose =
            stringValue(
                "medicationDose",
            ),

        medicationTime =
            stringList(
                "medicationTime",
            ),

        medicationAfterMeal =
            stringValue(
                "medicationAfterMeal",
            ),

        medicationNote =
            stringValue(
                "medicationNote",
            ),

        specialTreatments =
            stringList(
                "specialTreatments",
            ),

        insulinNote =
            stringValue(
                "insulinNote",
            ),

        recentAdmission =
            stringValue(
                "recentAdmission",
            ),

        recentSurgery =
            stringValue(
                "recentSurgery",
            ),

        regularCareCycle =
            stringValue(
                "regularCareCycle",
            ),

        nextAppointment =
            stringValue(
                "nextAppointment",
            ),

        dailyRoutine =
            stringValue(
                "dailyRoutine",
            ),

        mealPreparation =
            stringValue(
                "mealPreparation",
            ),

        bowelPattern =
            stringValue(
                "bowelPattern",
            ),

        diaperChange =
            stringValue(
                "diaperChange",
            ),

        constipationHistory =
            stringValue(
                "constipationHistory",
            ),

        nightBathroomCount =
            stringValue(
                "nightBathroomCount",
            ),

        positionChangeCycle =
            stringValue(
                "positionChangeCycle",
            ),

        pressureSore =
            stringValue(
                "pressureSore",
            ),

        fallHistory =
            stringValue(
                "fallHistory",
            ),

        bathCycle =
            stringValue(
                "bathCycle",
            ),

        sleepPatternDetail =
            stringValue(
                "sleepPatternDetail",
            ),

        communication =
            stringValue(
                "communication",
            ),

        visionHearing =
            stringValue(
                "visionHearing",
            ),

        memoryJudgement =
            stringValue(
                "memoryJudgement",
            ),

        riskBehaviors =
            stringList(
                "riskBehaviors",
            ),

        emergencyHospital =
            stringValue(
                "emergencyHospital",
            ),

        emergencyDecision =
            stringValue(
                "emergencyDecision",
            ),

        unexpectedManual =
            stringValue(
                "unexpectedManual",
            ),

        workType =
            stringValue(
                "workType",
            ),

        workDays =
            stringList(
                "workDays",
            ),

        workTime =
            stringValue(
                "workTime",
            ),

        breakTime =
            stringValue(
                "breakTime",
            ),

        mealSupport =
            stringList(
                "mealSupport",
            ),

        residenceType =
            stringValue(
                "residenceType",
            ),

        desiredPay =
            stringValue(
                "desiredPay",
            ),

        transportSupport =
            stringValue(
                "transportSupport",
            ),

        excludedTasks =
            stringList(
                "excludedTasks",
            ),

        guardianRequest =
            stringValue(
                "guardianRequest",
            ),

        specialNote =
            stringValue(
                "specialNote",
            )
                .ifBlank {
                    stringValue(
                        "memo",
                    )
                },
    )
}

internal fun GuardianPatient
    .toRegistrationFormState():
    GuardianPatientRegistrationFormState {

    val profileForm =
        profile
            .toRegistrationFormState()

    val currentGender =
        gender
            ?.trim()
            .orEmpty()

    val currentCognitiveStatus =
        cognitiveStatus
            ?.trim()
            .orEmpty()

    val currentMobilityStatus =
        mobilityStatus
            ?.trim()
            .orEmpty()

    return profileForm.copy(
        name =
            name
                .trim()
                .ifBlank {
                    profileForm.name
                },

        birthDate =
            birthDate
                ?.trim()
                .orEmpty()
                .toRegistrationDisplayDate()
                .ifBlank {
                    profileForm.birthDate
                },

        gender =
            if (
                currentGender
                    .isBlank()
            ) {
                profileForm.gender
            } else {
                currentGender
                    .toRegistrationGender()
            },

        relation =
            relation
                ?.trim()
                .orEmpty()
                .ifBlank {
                    profileForm.relation
                },

        diagnosis =
            diagnosis
                ?.trim()
                .orEmpty()
                .ifBlank {
                    profileForm.diagnosis
                },

        address =
            address
                ?.trim()
                .orEmpty()
                .ifBlank {
                    profileForm.address
                },

        cognitiveStatus =
            if (
                currentCognitiveStatus
                    .isBlank()
            ) {
                profileForm
                    .cognitiveStatus
            } else {
                currentCognitiveStatus
                    .toRegistrationCognitiveLabel()
            },

        mobilityType =
            if (
                currentMobilityStatus
                    .isBlank()
            ) {
                profileForm
                    .mobilityType
            } else {
                currentMobilityStatus
                    .toRegistrationMobilityLabel()
            },

        specialNote =
            memo
                ?.trim()
                .orEmpty()
                .ifBlank {
                    profileForm
                        .specialNote
                },
    )
}

internal fun formatRegistrationBirthDate(
    value:
        String,
): String {

    val numbers =
        value
            .filter {
                it.isDigit()
            }
            .take(
                8,
            )

    return when {
        numbers.length <=
            2 ->
            numbers

        numbers.length <=
            4 ->
            "${numbers.take(2)}/${numbers.drop(2)}"

        else ->
            "${numbers.take(2)}/${numbers.substring(2, 4)}/${numbers.drop(4)}"
    }
}

internal fun formatRegistrationPhone(
    value:
        String,
): String {

    val numbers =
        value
            .filter {
                it.isDigit()
            }
            .take(
                11,
            )

    return when {
        numbers.length <=
            3 ->
            numbers

        numbers.length <=
            7 ->
            "${numbers.take(3)}-${numbers.drop(3)}"

        else ->
            "${numbers.take(3)}-${numbers.substring(3, 7)}-${numbers.drop(7)}"
    }
}

internal fun List<String>
    .toggleRegistrationValue(
        value:
            String,
    ): List<String> {

    return if (
        contains(
            value,
        )
    ) {
        filterNot {
            it ==
                value
        }
    } else {
        this +
            value
    }
}

internal fun List<String>
    .toggleSafetyDevice(
        value:
            String,
    ): List<String> {

    if (
        value ==
        "없음"
    ) {
        return if (
            contains(
                "없음",
            )
        ) {
            emptyList()
        } else {
            listOf(
                "없음",
            )
        }
    }

    if (
        contains(
            "없음",
        )
    ) {
        return this
    }

    return toggleRegistrationValue(
        value,
    )
}

private fun String
    .isValidRegistrationBirthDate():
    Boolean {

    return runCatching {
        LocalDate.parse(
            this,

            DateTimeFormatter
                .ofPattern(
                    "MM/dd/uuuu",
                    Locale.US,
                )
                .withResolverStyle(
                    ResolverStyle.STRICT,
                ),
        )
    }
        .isSuccess
}

private fun String
    .isValidRegistrationPhone():
    Boolean {

    return Regex(
        """^010-\d{4}-\d{4}$""",
    )
        .matches(
            trim(),
        )
}

private fun String
    .toIsoRegistrationBirthDate():
    String? {

    return runCatching {
        LocalDate
            .parse(
                this,

                DateTimeFormatter
                    .ofPattern(
                        "MM/dd/uuuu",
                        Locale.US,
                    )
                    .withResolverStyle(
                        ResolverStyle.STRICT,
                    ),
            )
            .format(
                DateTimeFormatter.ISO_LOCAL_DATE,
            )
    }
        .getOrNull()
}

private fun String
    .toBackendCognitiveStatus():
    String? {

    return when (
        trim()
    ) {
        "정상" ->
            "NORMAL"

        "경도 치매" ->
            "MILD_DEMENTIA"

        "중증 치매" ->
            "SEVERE_DEMENTIA"

        "기타" ->
            "OTHER"

        else ->
            null
    }
}

private fun String
    .toBackendMobilityStatus():
    String? {

    return when (
        trim()
    ) {
        "독립 보행" ->
            "INDEPENDENT"

        "보행 보조" ->
            "WALKER"

        "휠체어" ->
            "WHEELCHAIR"

        "침상 생활" ->
            "BEDRIDDEN"

        else ->
            null
    }
}

private fun String
    .toRegistrationCognitiveLabel():
    String {

    return when (
        trim()
            .uppercase()
    ) {
        "NORMAL" ->
            "정상"

        "MILD_DEMENTIA" ->
            "경도 치매"

        "SEVERE_DEMENTIA" ->
            "중증 치매"

        "OTHER" ->
            "기타"

        else ->
            this
    }
}

private fun String
    .toRegistrationMobilityLabel():
    String {

    return when (
        trim()
            .uppercase()
    ) {
        "INDEPENDENT" ->
            "독립 보행"

        "WALKER" ->
            "보행 보조"

        "WHEELCHAIR" ->
            "휠체어"

        "BEDRIDDEN" ->
            "침상 생활"

        else ->
            this
    }
}

private fun String
    .toRegistrationGender():
    String {

    return when (
        trim()
            .uppercase()
    ) {
        "MALE",
        "M" ->
            "남"

        "FEMALE",
        "F" ->
            "여"

        else ->
            ifBlank {
                "남"
            }
    }
}

private fun String
    .toRegistrationDisplayDate():
    String {

    if (
        Regex(
            """^\d{4}-\d{2}-\d{2}$""",
        )
            .matches(
                this,
            )
    ) {
        return runCatching {
            LocalDate
                .parse(
                    this,
                )
                .format(
                    DateTimeFormatter
                        .ofPattern(
                            "MM/dd/uuuu",
                            Locale.US,
                        ),
                )
        }
            .getOrDefault(
                this,
            )
    }

    return this
}

private fun List<String>
    .toJsonArray():
    JsonArray {

    return buildJsonArray {
        forEach {
            value ->

            add(
                JsonPrimitive(
                    value,
                ),
            )
        }
    }
}

private fun Map<String, String>
    .toJsonObject():
    JsonObject {

    return buildJsonObject {
        forEach {
            (
                key,
                value,
            ) ->

            put(
                key,
                value,
            )
        }
    }
}

private fun JsonObject.stringValue(
    key:
        String,
): String {

    return (
        this[
            key
        ] as? JsonPrimitive
    )
        ?.content
        .orEmpty()
}

private fun JsonObject.stringList(
    key:
        String,
): List<String> {

    return (
        this[
            key
        ] as? JsonArray
    )
        ?.mapNotNull {
            element ->

            (
                element as?
                    JsonPrimitive
            )
                ?.content
        }
        .orEmpty()
}

private fun JsonObject.stringMap(
    key:
        String,

    defaults:
        Map<String, String>,
): Map<String, String> {

    val value =
        this[
            key
        ] as?
            JsonObject
            ?: return defaults

    return defaults.mapValues {
        (
            item,
            defaultValue,
        ) ->

        (
            value[
                item
            ] as?
                JsonPrimitive
        )
            ?.content
            ?: defaultValue
    }
}