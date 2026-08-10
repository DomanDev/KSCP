package com.domandev.kscp.feature.guardiansurvey

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.GuardianSurveyQuestion
import com.domandev.kscp.data.repository.GuardianSurveyQuestionType
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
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

    init {
        loadSurvey()
    }

    fun loadSurvey() {
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading = true,
                    errorMessage = null,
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

                    _uiState.update {
                        it.copy(
                            survey = survey,
                            existingDetail =
                                existing,
                            isLoading = false,
                        )
                    }

                    return@launch
                }

                val activeSurvey =
                    surveyRepository
                        .getActiveSurvey()

                val initialAnswers =
                    activeSurvey
                        .questions
                        .associate {
                            question ->
                            question.key to
                                GuardianSurveyAnswerInput()
                        }

                _uiState.update {
                    it.copy(
                        survey = activeSurvey,
                        answers =
                            initialAnswers,
                        existingDetail = null,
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
        if (_uiState.value.isSubmitting) {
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
                errorMessage = null,
            )
        }
    }

    fun submitSurvey() {
        if (
            _uiState.value.isSubmitting ||
            _uiState.value.hasExistingSurvey
        ) {
            return
        }

        val survey =
            _uiState.value.survey
                ?: return

        val validationError =
            validateAnswers(
                survey.questions,
                _uiState.value.answers,
            )

        if (validationError != null) {
            _uiState.update {
                it.copy(
                    errorMessage =
                        validationError,
                )
            }

            return
        }

        val answers =
            buildAnswers(
                survey.questions,
                _uiState.value.answers,
            )

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isSubmitting = true,
                    errorMessage = null,
                )
            }

            try {
                surveyRepository
                    .submitSurvey(
                        surveyId =
                            survey.id,
                        patientId =
                            patientId,
                        answers =
                            answers,
                    )

                val detail =
                    surveyRepository
                        .getPatientSurveyOrNull(
                            patientId,
                        )

                _uiState.update {
                    it.copy(
                        existingDetail =
                            detail,
                        isSubmitting = false,
                        successMessage =
                            "환자 설문을 저장했습니다.",
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isSubmitting = false,
                        errorMessage =
                            exception
                                .toSubmitMessage(),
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
        for (question in questions) {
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

            when (question.type) {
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

            if (element != null) {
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

private fun GuardianSurveyQuestion
    .toJsonAnswer(
        input:
            GuardianSurveyAnswerInput,
    ): JsonElement? {
    return when (type) {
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

            if (value.isBlank()) {
                null
            } else {
                value.toLongOrNull()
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

        GuardianSurveyQuestionType.BOOLEAN -> {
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

private fun Exception.toLoadMessage():
    String {
    return when (this) {
        is IOException ->
            "설문 정보를 불러올 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (code()) {
                401, 403 ->
                    "설문 정보를 조회할 권한이 없거나 로그인 정보가 만료되었습니다."

                404 ->
                    "현재 사용할 수 있는 활성 설문이 없습니다."

                else ->
                    "설문 정보를 불러오지 못했습니다."
            }

        else ->
            "설문 정보를 불러오는 중 오류가 발생했습니다."
    }
}

private fun Exception.toSubmitMessage():
    String {
    return when (this) {
        is IOException ->
            "설문을 저장할 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (code()) {
                400 ->
                    "필수 문항 또는 입력 형식을 다시 확인해 주세요."

                401, 403 ->
                    "설문을 저장할 권한이 없거나 로그인 정보가 만료되었습니다."

                404 ->
                    "환자 또는 활성 설문 정보를 찾을 수 없습니다."

                422 ->
                    "설문 데이터 형식을 확인해 주세요."

                else ->
                    "설문 저장에 실패했습니다."
            }

        else ->
            "설문을 저장하는 중 오류가 발생했습니다."
    }
}