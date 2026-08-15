package com.domandev.kscp.feature.guardiansurvey

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.GuardianPatient
import com.domandev.kscp.data.repository.GuardianPatientSurveyDetail
import com.domandev.kscp.data.repository.GuardianSurvey
import com.domandev.kscp.data.repository.GuardianSurveyQuestion
import com.domandev.kscp.data.repository.GuardianSurveyQuestionType
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import com.domandev.kscp.data.repository.GuardianSurveyUpdateInput
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import retrofit2.HttpException

class GuardianSurveyViewModel(
    private val patientId: String,
    private val surveyRepository:
        GuardianSurveyRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            GuardianSurveyUiState(),
        )

    val uiState:
        StateFlow<GuardianSurveyUiState> =
        _uiState.asStateFlow()

    private var originalEditAnswers:
        Map<
            String,
            GuardianSurveyAnswerInput
        >? = null

    private var originalEditProfileInput:
        GuardianSurveyProfileInput? = null

    fun loadSurvey() {
        if (
            _uiState.value.isSubmitting
        ) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading = true,
                    errorMessage = null,
                    successMessage = null,
                )
            }

            try {
                val existing =
                    surveyRepository
                        .getPatientSurveyOrNull(
                            patientId,
                        )

                if (existing != null) {
                    val survey =
                        surveyRepository
                            .getSurveyOrNull(
                                existing
                                    .response
                                    .surveyId,
                            )

                    val existingAnswers =
                        survey
                            ?.questions
                            ?.associate {
                                question ->

                                question.key to
                                    question
                                        .toAnswerInput(
                                            existing
                                                .response
                                                .answers[
                                                    question.key
                                                ],
                                        )
                            }
                            .orEmpty()

                    _uiState.update {
                        it.copy(
                            patient =
                                existing.patient,
                            survey = survey,
                            existingDetail =
                                existing,
                            answers =
                                existingAnswers,
                            isEditingExistingSurvey =
                                false,
                            hasEditDraftChanges =
                                false,
                            profileInput =
                                existing
                                    .patient
                                    .toProfileInput(),
                            isLoading = false,
                        )
                    }

                    return@launch
                }

                val patient =
                    surveyRepository
                        .getPatient(
                            patientId,
                        )

                val activeSurvey =
                    surveyRepository
                        .getActiveSurvey()

                val initialAnswers =
                    activeSurvey
                        .questions
                        .associate {
                            question ->

                            question.key to
                                question
                                    .initialAnswer(
                                        patient,
                                    )
                        }

                _uiState.update {
                    it.copy(
                        patient = patient,
                        survey = activeSurvey,
                        answers =
                            initialAnswers,
                        profileInput =
                            patient
                                .toProfileInput(),
                        existingDetail = null,
                        isEditingExistingSurvey = false,
                        hasEditDraftChanges = false,
                        isLoading = false,
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        errorMessage =
                            exception
                                .toLoadMessage(),
                    )
                }
            }
        }
    }

    fun updateTextAnswer(
        questionKey: String,
        value: String,
    ) {
        updateAnswer(
            questionKey,
        ) {
            it.copy(
                text = value,
            )
        }
    }

    fun selectSingleChoice(
        questionKey: String,
        choice: String,
    ) {
        updateAnswer(
            questionKey,
        ) {
            it.copy(
                text = choice,
            )
        }
    }

    fun toggleMultipleChoice(
        questionKey: String,
        choice: String,
    ) {
        updateAnswer(
            questionKey,
        ) {
            val current =
                it.selectedChoices

            val updated =
                if (
                    choice in current
                ) {
                    current - choice
                } else {
                    current + choice
                }

            it.copy(
                selectedChoices =
                    updated,
            )
        }
    }

    fun updateBooleanAnswer(
        questionKey: String,
        value: Boolean,
    ) {
        updateAnswer(
            questionKey,
        ) {
            it.copy(
                booleanValue = value,
            )
        }
    }

    private fun updateAnswer(
        questionKey: String,
        transform:
            (
                GuardianSurveyAnswerInput,
            ) -> GuardianSurveyAnswerInput,
    ) {
        if (
            _uiState.value.isSubmitting ||
            (
                _uiState.value
                    .hasExistingSurvey &&
                !_uiState.value
                    .isEditingExistingSurvey
            )
        ) {
            return
        }

        _uiState.update {
            val current =
                it.answers[
                    questionKey
                ] ?: GuardianSurveyAnswerInput()

            it.copy(
                answers =
                    it.answers +
                        (
                            questionKey to
                                transform(
                                    current,
                                )
                        ),

                hasEditDraftChanges =
                    if (
                        it.isEditingExistingSurvey
                    ) {
                        true
                    } else {
                        it.hasEditDraftChanges
                    },

                errorMessage =
                    null,
            )
        }
    }

    fun updatePrimaryGuardianName(
        value: String,
    ) {
        updateProfileInput {
            it.copy(
                primaryGuardianName =
                    value,
            )
        }
    }

    fun updatePrimaryGuardianPhone(
        value: String,
    ) {
        updateProfileInput {
            it.copy(
                primaryGuardianPhone =
                    value
                        .formatPhoneNumber(),
            )
        }
    }

    fun updateEmergencyDecision(
        value: String,
    ) {
        updateProfileInput {
            it.copy(
                emergencyDecision =
                    value,
            )
        }
    }

    fun toggleSafetyDevice(
        value: String,
    ) {
        if (
            _uiState.value.isSubmitting ||
            (
                _uiState.value
                    .hasExistingSurvey &&
                !_uiState.value
                    .isEditingExistingSurvey
            )
        ) {
            return
        }

        _uiState.update {
            val current =
                it.profileInput
                    .safetyDevices

            val updated =
                when {
                    value == "없음" -> {
                        if (
                            "없음" in current
                        ) {
                            emptySet()
                        } else {
                            setOf("없음")
                        }
                    }

                    "없음" in current -> {
                        current
                    }

                    value in current -> {
                        current - value
                    }

                    else -> {
                        current + value
                    }
                }

            it.copy(
                profileInput =
                    it.profileInput.copy(
                        safetyDevices =
                            updated,
                    ),

                hasEditDraftChanges =
                    if (
                        it.isEditingExistingSurvey
                    ) {
                        true
                    } else {
                        it.hasEditDraftChanges
                    },

                errorMessage =
                    null,
            )
        }
    }

    private fun updateProfileInput(
        transform:
            (
                GuardianSurveyProfileInput,
            ) -> GuardianSurveyProfileInput,
    ) {
        if (
            _uiState.value.isSubmitting ||
            (
                _uiState.value
                    .hasExistingSurvey &&
                !_uiState.value
                    .isEditingExistingSurvey
            )
        ) {
            return
        }

        _uiState.update {
            it.copy(
                profileInput =
                    transform(
                        it.profileInput,
                    ),

                hasEditDraftChanges =
                    if (
                        it.isEditingExistingSurvey
                    ) {
                        true
                    } else {
                        it.hasEditDraftChanges
                    },

                errorMessage =
                    null,
            )
        }
    }

    fun startExistingSurveyEdit() {
        val detail =
            _uiState.value
                .existingDetail
                ?: return

        if (!detail.canEdit) {
            _uiState.update {
                it.copy(
                    errorMessage =
                        detail.editBlockReason
                            ?: "현재 설문은 수정할 수 없습니다.",
                )
            }

            return
        }

        originalEditAnswers =
            _uiState.value
                .answers

        originalEditProfileInput =
            _uiState.value
                .profileInput

        _uiState.update {
            it.copy(
                isEditingExistingSurvey =
                    true,

                hasEditDraftChanges =
                    false,

                errorMessage =
                    null,

                successMessage =
                    null,
            )
        }
    }

    fun cancelExistingSurveyEdit() {
        if (
            _uiState.value
                .isSubmitting
        ) {
            return
        }

        val restoredAnswers =
            originalEditAnswers

        val restoredProfileInput =
            originalEditProfileInput

        _uiState.update {
            state ->

            state.copy(
                answers =
                    restoredAnswers
                        ?: state.answers,

                profileInput =
                    restoredProfileInput
                        ?: state.profileInput,

                isEditingExistingSurvey =
                    false,

                hasEditDraftChanges =
                    false,

                errorMessage =
                    null,

                successMessage =
                    null,
            )
        }

        originalEditAnswers =
            null

        originalEditProfileInput =
            null
    }

    fun submitSurvey() {
        val state =
            _uiState.value

        if (
            state.isSubmitting ||
            state.hasExistingSurvey
        ) {
            return
        }

        val survey =
            state.survey
                ?: return

        val patient =
            state.patient
                ?: return

        val answerValidation =
            validateAnswers(
                survey.questions,
                state.answers,
            )

        if (
            answerValidation != null
        ) {
            _uiState.update {
                it.copy(
                    errorMessage =
                        answerValidation,
                )
            }

            return
        }

        val profileValidation =
            validateProfileCompatibility(
                patient = patient,
                survey = survey,
                answers = state.answers,
                profileInput =
                    state.profileInput,
            )

        if (
            profileValidation != null
        ) {
            _uiState.update {
                it.copy(
                    errorMessage =
                        profileValidation,
                )
            }

            return
        }

        val answers =
            buildAnswers(
                survey.questions,
                state.answers,
            )

        val profile =
            buildCompatibleProfile(
                patient = patient,
                survey = survey,
                answers = state.answers,
                profileInput =
                    state.profileInput,
            )

        val cognitiveText =
            resolveProfileText(
                key =
                    "cognitiveStatus",
                patient = patient,
                survey = survey,
                answers =
                    state.answers,
            )

        val mobilityText =
            resolveProfileText(
                key =
                    "mobilityType",
                patient = patient,
                survey = survey,
                answers =
                    state.answers,
            )

        val cognitiveStatus =
            cognitiveText
                .toCognitiveStatusCode()
                ?: return

        val mobilityStatus =
            mobilityText
                .toMobilityStatusCode()
                ?: return

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isSubmitting = true,
                    errorMessage = null,
                    successMessage = null,
                )
            }

            var profileSaved =
                false

            try {
                val updatedPatient =
                    surveyRepository
                        .updatePatientSurveyProfile(
                            patientId =
                                patient.id,
                            cognitiveStatus =
                                cognitiveStatus,
                            mobilityStatus =
                                mobilityStatus,
                            profile =
                                profile,
                        )

                profileSaved = true

                val submittedResponse =
                    surveyRepository
                        .submitSurvey(
                            surveyId =
                                survey.id,
                            patientId =
                                patient.id,
                            answers =
                                answers,
                        )

                val loadedDetail =
                    try {
                        surveyRepository
                            .getPatientSurveyOrNull(
                                patient.id,
                            )
                    } catch (
                        _: Exception
                    ) {
                        null
                    }

                val detail =
                    loadedDetail
                        ?: GuardianPatientSurveyDetail(
                            patient =
                                updatedPatient,
                            response =
                                submittedResponse,
                            canEdit = true,
                            editBlockReason =
                                null,
                        )

                _uiState.update {
                    it.copy(
                        patient =
                            detail.patient,
                        existingDetail =
                            detail,
                        profileInput =
                            detail
                                .patient
                                .toProfileInput(),
                        isSubmitting = false,
                        successMessage =
                            "환자 정보와 설문을 저장했습니다.",
                    )
                }
            } catch (
                exception: Exception
            ) {
                val message =
                    exception
                        .toSubmitMessage()

                _uiState.update {
                    it.copy(
                        isSubmitting = false,
                        errorMessage =
                            if (
                                profileSaved
                            ) {
                                "환자 필수정보는 저장되었지만 $message"
                            } else {
                                message
                            },
                    )
                }
            }
        }
    }

    fun submitExistingSurveyUpdate() {
        val state =
            _uiState.value

        if (
            state.isSubmitting ||
            !state.isEditingExistingSurvey
        ) {
            return
        }

        val detail =
            state.existingDetail
                ?: return

        if (!detail.canEdit) {
            _uiState.update {
                it.copy(
                    isEditingExistingSurvey =
                        false,

                    hasEditDraftChanges =
                        false,

                    errorMessage =
                        detail.editBlockReason
                            ?: "현재 설문은 수정할 수 없습니다.",
                )
            }

            originalEditAnswers =
                null

            originalEditProfileInput =
                null

            return
        }

        val survey =
            state.survey
                ?: return

        val patient =
            state.patient
                ?: detail.patient

        val answerValidation =
            validateAnswers(
                survey.questions,
                state.answers,
            )

        if (
            answerValidation != null
        ) {
            _uiState.update {
                it.copy(
                    errorMessage =
                        answerValidation,
                )
            }

            return
        }

        val profileValidation =
            validateProfileCompatibility(
                patient = patient,
                survey = survey,
                answers = state.answers,
                profileInput =
                    state.profileInput,
            )

        if (
            profileValidation != null
        ) {
            _uiState.update {
                it.copy(
                    errorMessage =
                        profileValidation,
                )
            }

            return
        }

        val birthDate =
            patient.birthDate
                ?: return

        val relation =
            patient.relation
                ?.trim()
                .orEmpty()

        val address =
            patient.address
                ?.trim()
                .orEmpty()

        val profile =
            buildCompatibleProfile(
                patient = patient,
                survey = survey,
                answers = state.answers,
                profileInput =
                    state.profileInput,
            )

        val answers =
            buildAnswers(
                survey.questions,
                state.answers,
            )

        val cognitiveStatus =
            resolveProfileText(
                key = "cognitiveStatus",
                patient = patient,
                survey = survey,
                answers = state.answers,
            )
                .toCognitiveStatusCode()
                ?: return

        val mobilityStatus =
            resolveProfileText(
                key = "mobilityType",
                patient = patient,
                survey = survey,
                answers = state.answers,
            )
                .toMobilityStatusCode()
                ?: return

        val memo =
            profile
                .stringValue(
                    "specialNote",
                )
                .ifBlank {
                    profile.stringValue(
                        "guardianRequest",
                    )
                }
                .ifBlank {
                    patient.memo.orEmpty()
                }
                .trim()
                .takeIf {
                    it.isNotBlank()
                }

        val input =
            GuardianSurveyUpdateInput(
                responseId =
                    detail.response.id,

                name =
                    patient.name,

                birthDate =
                    birthDate,

                gender =
                    patient.gender
                        .toWebGender(),

                relation =
                    relation,

                diagnosis =
                    patient.diagnosis,

                cognitiveStatus =
                    cognitiveStatus,

                mobilityStatus =
                    mobilityStatus,

                address =
                    address,

                memo =
                    memo,

                profile =
                    profile,

                answers =
                    answers,
            )

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isSubmitting = true,
                    errorMessage = null,
                    successMessage = null,
                )
            }

            try {
                val updated =
                    surveyRepository
                        .updateSurvey(
                            input,
                        )

                val refreshedSurvey =
                    surveyRepository
                        .getSurveyOrNull(
                            updated
                                .response
                                .surveyId,
                        )
                        ?: survey

                val refreshedAnswers =
                    refreshedSurvey
                        .questions
                        .associate {
                            question ->

                            question.key to
                                question
                                    .toAnswerInput(
                                        updated
                                            .response
                                            .answers[
                                                question.key
                                            ],
                                    )
                        }

                _uiState.update {
                    it.copy(
                        patient =
                            updated.patient,

                        existingDetail =
                            updated,

                        survey =
                            refreshedSurvey,

                        answers =
                            refreshedAnswers,

                        profileInput =
                            updated
                                .patient
                                .toProfileInput(),

                        isEditingExistingSurvey =
                            false,

                        hasEditDraftChanges =
                            false,

                        isSubmitting =
                            false,

                        errorMessage =
                            null,

                        successMessage =
                            "환자 정보와 설문 응답을 수정했습니다.",
                    )
                }

                originalEditAnswers =
                    null

                originalEditProfileInput =
                    null
            } catch (
                exception: Exception
            ) {
                if (
                    exception is HttpException &&
                    exception.code() == 409
                ) {
                    val refreshed =
                        try {
                            surveyRepository
                                .getPatientSurveyOrNull(
                                    patientId,
                                )
                        } catch (
                            _: Exception
                        ) {
                            null
                        }

                    _uiState.update {
                        it.copy(
                            existingDetail =
                                refreshed
                                    ?: it.existingDetail,

                            isEditingExistingSurvey =
                                false,

                            hasEditDraftChanges =
                                false,

                            isSubmitting =
                                false,

                            errorMessage =
                                refreshed
                                    ?.editBlockReason
                                    ?: "AI 케어 스케줄 생성이 시작된 설문은 수정할 수 없습니다.",
                        )
                    }

                    originalEditAnswers =
                        null

                    originalEditProfileInput =
                        null

                    return@launch
                }

                _uiState.update {
                    it.copy(
                        isSubmitting = false,
                        errorMessage =
                            exception
                                .toUpdateMessage(),
                    )
                }
            }
        }
    }

    private fun validateAnswers(
        questions:
            List<GuardianSurveyQuestion>,
        answers:
            Map<
                String,
                GuardianSurveyAnswerInput
            >,
    ): String? {
        for (
            question in questions
        ) {
            if (
                question.type ==
                GuardianSurveyQuestionType
                    .UNSUPPORTED
            ) {
                return "지원하지 않는 설문 문항 형식이 포함되어 있습니다."
            }

            val answer =
                answers[
                    question.key
                ] ?: GuardianSurveyAnswerInput()

            if (!question.isRequired) {
                if (
                    question.type ==
                    GuardianSurveyQuestionType
                        .NUMBER &&
                    answer.text
                        .isNotBlank() &&
                    answer.text
                        .toDoubleOrNull() ==
                    null
                ) {
                    return "${question.text}: 숫자를 입력해 주세요."
                }

                continue
            }

            when (
                question.type
            ) {
                GuardianSurveyQuestionType.TEXT,
                GuardianSurveyQuestionType.TEXTAREA,
                GuardianSurveyQuestionType.DATE,
                GuardianSurveyQuestionType
                    .SINGLE_CHOICE -> {
                    if (
                        answer.text
                            .isBlank()
                    ) {
                        return "필수 문항을 입력해 주세요: ${question.text}"
                    }
                }

                GuardianSurveyQuestionType.NUMBER -> {
                    if (
                        answer.text
                            .toDoubleOrNull() ==
                        null
                    ) {
                        return "숫자를 입력해 주세요: ${question.text}"
                    }
                }

                GuardianSurveyQuestionType
                    .MULTIPLE_CHOICE -> {
                    if (
                        answer
                            .selectedChoices
                            .isEmpty()
                    ) {
                        return "필수 문항을 선택해 주세요: ${question.text}"
                    }
                }

                GuardianSurveyQuestionType.BOOLEAN -> {
                    if (
                        answer
                            .booleanValue ==
                        null
                    ) {
                        return "필수 문항을 선택해 주세요: ${question.text}"
                    }
                }

                GuardianSurveyQuestionType
                    .UNSUPPORTED -> {
                    return "지원하지 않는 설문 문항 형식입니다."
                }
            }
        }

        return null
    }

    private fun validateProfileCompatibility(
        patient: GuardianPatient,
        survey: GuardianSurvey,
        answers:
            Map<
                String,
                GuardianSurveyAnswerInput
            >,
        profileInput:
            GuardianSurveyProfileInput,
    ): String? {
        if (
            patient.birthDate
                .isNullOrBlank()
        ) {
            return "설문 저장 전에 환자 기본정보에서 생년월일을 입력해 주세요."
        }

        if (
            patient.gender
                .isNullOrBlank()
        ) {
            return "설문 저장 전에 환자 기본정보에서 성별을 입력해 주세요."
        }

        if (
            patient.relation
                .isNullOrBlank()
        ) {
            return "설문 저장 전에 보호자와 환자의 관계를 입력해 주세요."
        }

        if (
            patient.address
                .isNullOrBlank()
        ) {
            return "설문 저장 전에 환자 주소를 입력해 주세요."
        }

        if (
            profileInput
                .primaryGuardianName
                .trim()
                .isBlank()
        ) {
            return "주 보호자 성함을 입력해 주세요."
        }

        if (
            !profileInput
                .primaryGuardianPhone
                .trim()
                .matches(
                    Regex(
                        """010-\d{4}-\d{4}""",
                    ),
                )
        ) {
            return "주 보호자 연락처는 010-0000-0000 형식으로 입력해 주세요."
        }

        if (
            profileInput
                .safetyDevices
                .isEmpty()
        ) {
            return "안전장치가 없다면 '없음'을 선택해 주세요."
        }

        if (
            "없음" in
            profileInput
                .safetyDevices &&
            profileInput
                .safetyDevices
                .size > 1
        ) {
            return "'없음'과 다른 안전장치를 동시에 선택할 수 없습니다."
        }

        if (
            profileInput
                .emergencyDecision
                .isBlank()
        ) {
            return "119 호출 권한을 선택해 주세요."
        }

        val requiredProfileFields =
            listOf(
                "cognitiveStatus" to
                    "인지 상태",
                "consciousness" to
                    "의식 수준",
                "mobilityType" to
                    "이동 유형",
                "mealType" to
                    "식이 유형",
                "foodPreference" to
                    "선호·비선호 음식 및 식사 형태",
                "unexpectedManual" to
                    "돌발 상황 대응 매뉴얼",
                "emergencyHospital" to
                    "응급 이송 병원",
                "workType" to
                    "근무 형태",
            )

        for (
            (
                key,
                label,
            ) in requiredProfileFields
        ) {
            if (
                resolveProfileText(
                    key = key,
                    patient = patient,
                    survey = survey,
                    answers = answers,
                ).isBlank()
            ) {
                return "$label" + "을(를) 입력해 주세요."
            }
        }

        val cognitiveStatus =
            resolveProfileText(
                key =
                    "cognitiveStatus",
                patient = patient,
                survey = survey,
                answers = answers,
            )

        if (
            cognitiveStatus
                .toCognitiveStatusCode() ==
            null
        ) {
            return "인지 상태는 '정상', '경도 치매', '중증 치매', '기타' 중 하나로 입력해 주세요."
        }

        val mobilityType =
            resolveProfileText(
                key =
                    "mobilityType",
                patient = patient,
                survey = survey,
                answers = answers,
            )

        if (
            mobilityType
                .toMobilityStatusCode() ==
            null
        ) {
            return "이동 유형은 '독립 보행', '보행 보조', '휠체어', '침상 생활' 중 하나로 입력해 주세요."
        }

        if (
            !patient
                .diagnosis
                .isNullOrBlank()
        ) {
            val diseasePrecaution =
                resolveProfileText(
                    key =
                        "diseasePrecaution",
                    patient = patient,
                    survey = survey,
                    answers = answers,
                )

            if (
                diseasePrecaution
                    .isBlank()
            ) {
                return "진단명 또는 병력이 있는 경우 질환별 주의사항을 입력해 주세요."
            }
        }

        return null
    }

    private fun buildCompatibleProfile(
        patient: GuardianPatient,
        survey: GuardianSurvey,
        answers:
            Map<
                String,
                GuardianSurveyAnswerInput
            >,
        profileInput:
            GuardianSurveyProfileInput,
    ): JsonObject {
        return buildJsonObject {
            patient.profile
                .forEach {
                    (
                        key,
                        value,
                    ) ->

                    put(
                        key,
                        value,
                    )
                }

            put(
                "name",
                patient.name,
            )

            patient.birthDate
                ?.let {
                    put(
                        "birthDate",
                        it.toWebBirthDate(),
                    )
                }

            put(
                "gender",
                patient
                    .gender
                    .toWebGender(),
            )

            put(
                "relation",
                patient
                    .relation
                    .orEmpty(),
            )

            put(
                "diagnosis",
                patient
                    .diagnosis
                    .orEmpty(),
            )

            put(
                "address",
                patient
                    .address
                    .orEmpty(),
            )

            put(
                "primaryGuardianName",
                profileInput
                    .primaryGuardianName
                    .trim(),
            )

            put(
                "primaryGuardianPhone",
                profileInput
                    .primaryGuardianPhone
                    .trim(),
            )

            put(
                "safetyDevices",
                JsonArray(
                    profileInput
                        .safetyDevices
                        .map {
                            JsonPrimitive(it)
                        },
                ),
            )

            put(
                "emergencyDecision",
                profileInput
                    .emergencyDecision,
            )

            listOf(
                "cognitiveStatus",
                "consciousness",
                "mobilityType",
                "mealType",
                "foodPreference",
                "unexpectedManual",
                "emergencyHospital",
                "workType",
            ).forEach {
                key ->

                put(
                    key,
                    resolveProfileText(
                        key = key,
                        patient = patient,
                        survey = survey,
                        answers = answers,
                    ),
                )
            }

            val diseasePrecaution =
                resolveProfileText(
                    key =
                        "diseasePrecaution",
                    patient = patient,
                    survey = survey,
                    answers = answers,
                )

            if (
                diseasePrecaution
                    .isNotBlank()
            ) {
                put(
                    "diseasePrecaution",
                    diseasePrecaution,
                )
            }

            listOf(
                "guardianRequest",
                "specialNote",
            ).forEach {
                key ->

                val value =
                    resolveProfileText(
                        key = key,
                        patient = patient,
                        survey = survey,
                        answers = answers,
                    )

                if (
                    value.isNotBlank()
                ) {
                    put(
                        key,
                        value,
                    )
                }
            }
        }
    }

    private fun resolveProfileText(
        key: String,
        patient: GuardianPatient,
        survey: GuardianSurvey,
        answers:
            Map<
                String,
                GuardianSurveyAnswerInput
            >,
    ): String {
        val surveyContainsKey =
            survey.questions
                .any {
                    it.key == key
                }

        if (
            surveyContainsKey
        ) {
            return answers[
                key
            ]
                ?.text
                ?.trim()
                .orEmpty()
        }

        return patient
            .profile
            .stringValue(
                key,
            )
            .trim()
    }

    private fun buildAnswers(
        questions:
            List<GuardianSurveyQuestion>,
        inputs:
            Map<
                String,
                GuardianSurveyAnswerInput
            >,
    ) = buildJsonObject {
        questions.forEach {
            question ->

            val input =
                inputs[
                    question.key
                ] ?: GuardianSurveyAnswerInput()

            val element:
                JsonElement? =
                question
                    .toJsonAnswer(
                        input,
                    )

            if (
                element != null
            ) {
                put(
                    question.key,
                    element,
                )
            }
        }
    }

    class Factory(
        private val patientId: String,
        private val surveyRepository:
            GuardianSurveyRepository,
    ) : ViewModelProvider.Factory {

        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel>
            create(
                modelClass: Class<T>,
            ): T {
            if (
                modelClass
                    .isAssignableFrom(
                        GuardianSurveyViewModel::
                            class.java,
                    )
            ) {
                return GuardianSurveyViewModel(
                    patientId =
                        patientId,
                    surveyRepository =
                        surveyRepository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}

private fun GuardianPatient.toProfileInput():
    GuardianSurveyProfileInput {
    return GuardianSurveyProfileInput(
        primaryGuardianName =
            profile.stringValue(
                "primaryGuardianName",
            ),

        primaryGuardianPhone =
            profile.stringValue(
                "primaryGuardianPhone",
            ),

        safetyDevices =
            profile.stringSet(
                "safetyDevices",
            ),

        emergencyDecision =
            profile.stringValue(
                "emergencyDecision",
            ),
    )
}

private fun GuardianSurveyQuestion.initialAnswer(
    patient: GuardianPatient,
): GuardianSurveyAnswerInput {
    val profileValue =
        patient.profile[
            key
        ]

    val profileAnswer =
        toAnswerInput(
            profileValue,
        )

    if (
        profileAnswer.hasValue()
    ) {
        return profileAnswer
    }

    return when (
        key
    ) {
        "diagnosis" ->
            GuardianSurveyAnswerInput(
                text =
                    patient
                        .diagnosis
                        .orEmpty(),
            )

        "cognitiveStatus" ->
            GuardianSurveyAnswerInput(
                text =
                    patient
                        .cognitiveStatus
                        .toCognitiveDisplayValue(),
            )

        "mobilityType" ->
            GuardianSurveyAnswerInput(
                text =
                    patient
                        .mobilityStatus
                        .toMobilityDisplayValue(),
            )

        else ->
            GuardianSurveyAnswerInput()
    }
}

private fun GuardianSurveyQuestion
    .toAnswerInput(
        element: JsonElement?,
    ): GuardianSurveyAnswerInput {
    if (
        element == null ||
        element is JsonNull
    ) {
        return GuardianSurveyAnswerInput()
    }

    return when (
        type
    ) {
        GuardianSurveyQuestionType.TEXT,
        GuardianSurveyQuestionType.TEXTAREA,
        GuardianSurveyQuestionType.DATE,
        GuardianSurveyQuestionType.NUMBER,
        GuardianSurveyQuestionType
            .SINGLE_CHOICE -> {
            GuardianSurveyAnswerInput(
                text =
                    when (
                        element
                    ) {
                        is JsonPrimitive ->
                            element.content

                        is JsonArray ->
                            element
                                .joinToString(
                                    separator =
                                        ", ",
                                ) {
                                    item ->
                                    (
                                        item
                                            as?
                                            JsonPrimitive
                                    )
                                        ?.content
                                        .orEmpty()
                                }

                        else ->
                            element
                                .toString()
                    },
            )
        }

        GuardianSurveyQuestionType
            .MULTIPLE_CHOICE -> {
            val values =
                (
                    element
                        as?
                        JsonArray
                )
                    ?.mapNotNull {
                        item ->
                        (
                            item
                                as?
                                JsonPrimitive
                        )
                            ?.content
                    }
                    ?.toSet()
                    .orEmpty()

            GuardianSurveyAnswerInput(
                selectedChoices =
                    values,
            )
        }

        GuardianSurveyQuestionType
            .BOOLEAN -> {
            val value =
                (
                    element
                        as?
                        JsonPrimitive
                )
                    ?.content
                    ?.let {
                        when (
                            it
                        ) {
                            "true" ->
                                true

                            "false" ->
                                false

                            else ->
                                null
                        }
                    }

            GuardianSurveyAnswerInput(
                booleanValue =
                    value,
            )
        }

        GuardianSurveyQuestionType
            .UNSUPPORTED ->
            GuardianSurveyAnswerInput()
    }
}

private fun GuardianSurveyAnswerInput.hasValue():
    Boolean {
    return (
        text.isNotBlank() ||
        selectedChoices.isNotEmpty() ||
        booleanValue != null
    )
}

private fun GuardianSurveyQuestion
    .toJsonAnswer(
        input:
            GuardianSurveyAnswerInput,
    ): JsonElement? {
    return when (
        type
    ) {
        GuardianSurveyQuestionType.TEXT,
        GuardianSurveyQuestionType.TEXTAREA,
        GuardianSurveyQuestionType.DATE -> {
            input.text
                .takeIf {
                    it.isNotBlank()
                }
                ?.let {
                    JsonPrimitive(it)
                }
        }

        GuardianSurveyQuestionType.NUMBER -> {
            val value =
                input.text
                    .trim()

            if (
                value.isBlank()
            ) {
                null
            } else {
                value
                    .toLongOrNull()
                    ?.let {
                        JsonPrimitive(it)
                    }
                    ?: value
                        .toDoubleOrNull()
                        ?.let {
                            JsonPrimitive(it)
                        }
            }
        }

        GuardianSurveyQuestionType
            .SINGLE_CHOICE -> {
            input.text
                .takeIf {
                    it.isNotBlank()
                }
                ?.let {
                    JsonPrimitive(it)
                }
        }

        GuardianSurveyQuestionType
            .MULTIPLE_CHOICE -> {
            if (
                input
                    .selectedChoices
                    .isEmpty()
            ) {
                null
            } else {
                JsonArray(
                    input
                        .selectedChoices
                        .map {
                            JsonPrimitive(it)
                        },
                )
            }
        }

        GuardianSurveyQuestionType
            .BOOLEAN -> {
            input.booleanValue
                ?.let {
                    JsonPrimitive(it)
                }
        }

        GuardianSurveyQuestionType
            .UNSUPPORTED ->
            null
    }
}

private fun JsonObject.stringValue(
    key: String,
): String {
    return (
        this[
            key
        ] as? JsonPrimitive
    )
        ?.content
        .orEmpty()
}

private fun JsonObject.stringSet(
    key: String,
): Set<String> {
    return (
        this[
            key
        ] as? JsonArray
    )
        ?.mapNotNull {
            item ->
            (
                item
                    as? JsonPrimitive
            )
                ?.content
                ?.takeIf {
                    it.isNotBlank()
                }
        }
        ?.toSet()
        .orEmpty()
}

private fun String?.toWebGender():
    String {
    return when (
        this
    ) {
        "MALE" ->
            "남"

        "FEMALE" ->
            "여"

        else ->
            this.orEmpty()
    }
}

private fun String.toWebBirthDate():
    String {
    val parts =
        split("-")

    if (
        parts.size != 3
    ) {
        return this
    }

    return (
        "${parts[1]}/" +
            "${parts[2]}/" +
            parts[0]
    )
}

private fun String?
    .toCognitiveDisplayValue():
    String {
    return when (
        this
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
            this.orEmpty()
    }
}

private fun String?
    .toMobilityDisplayValue():
    String {
    return when (
        this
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
            this.orEmpty()
    }
}

private fun String
    .toCognitiveStatusCode():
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
    .toMobilityStatusCode():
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

private fun String.formatPhoneNumber():
    String {
    val numbers =
        filter {
            it.isDigit()
        }
            .take(11)

    return when {
        numbers.length <= 3 ->
            numbers

        numbers.length <= 7 ->
            (
                numbers
                    .take(3) +
                    "-" +
                    numbers
                        .drop(3)
            )

        else ->
            (
                numbers
                    .take(3) +
                    "-" +
                    numbers
                        .substring(
                            3,
                            7,
                        ) +
                    "-" +
                    numbers
                        .drop(7)
            )
    }
}

private fun Exception.toLoadMessage():
    String {
    return when (
        this
    ) {
        is IOException ->
            "설문 정보를 불러올 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                401, 403 ->
                    "설문 정보를 조회할 권한이 없거나 로그인 정보가 만료되었습니다."

                404 ->
                    "환자 또는 현재 사용할 수 있는 활성 설문을 찾을 수 없습니다."

                else ->
                    "설문 정보를 불러오지 못했습니다."
            }

        else ->
            "설문 정보를 불러오는 중 오류가 발생했습니다."
    }
}

private fun Exception.toSubmitMessage():
    String {
    return when (
        this
    ) {
        is IOException ->
            "설문을 저장할 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                400 ->
                    "필수 문항 또는 입력 형식을 다시 확인해 주세요."

                401, 403 ->
                    "환자 정보 또는 설문을 저장할 권한이 없거나 로그인 정보가 만료되었습니다."

                404 ->
                    "환자 또는 활성 설문 정보를 찾을 수 없습니다."

                422 ->
                    "환자 필수정보 또는 설문 데이터 형식을 확인해 주세요."

                else ->
                    "설문 저장에 실패했습니다."
            }

        else ->
            "설문을 저장하는 중 오류가 발생했습니다."
    }
}

private fun Exception.toUpdateMessage():
    String {
    return when (
        this
    ) {
        is IOException ->
            "설문을 수정할 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                400 ->
                    "필수 문항 또는 설문 입력값을 다시 확인해 주세요."

                401, 403 ->
                    "설문을 수정할 권한이 없거나 로그인 정보가 만료되었습니다."

                404 ->
                    "수정할 환자 또는 설문 정보를 찾을 수 없습니다."

                409 ->
                    "AI 케어 스케줄 생성이 시작된 설문은 수정할 수 없습니다."

                422 ->
                    "환자 필수정보 또는 설문 데이터 형식을 확인해 주세요."

                else ->
                    "설문 수정에 실패했습니다."
            }

        else ->
            "설문을 수정하는 중 오류가 발생했습니다."
    }
}