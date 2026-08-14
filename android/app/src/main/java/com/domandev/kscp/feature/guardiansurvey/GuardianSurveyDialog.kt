package com.domandev.kscp.feature.guardiansurvey

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.repository.GuardianSurveyQuestion
import com.domandev.kscp.data.repository.GuardianSurveyQuestionType
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import com.domandev.kscp.ui.components.CareDialogActions
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

@Composable
fun GuardianSurveyDialog(
    patientId: String,
    patientName: String,
    surveyRepository:
        GuardianSurveyRepository,
    onDismiss: () -> Unit,
) {
    val surveyViewModel:
        GuardianSurveyViewModel =
        viewModel(
            key =
                "guardian-survey-$patientId",
            factory =
                GuardianSurveyViewModel
                    .Factory(
                        patientId =
                            patientId,
                        surveyRepository =
                            surveyRepository,
                    ),
        )

    val uiState =
        surveyViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    LaunchedEffect(
        patientId,
    ) {
        surveyViewModel
            .loadSurvey()
    }

    AlertDialog(
        onDismissRequest = {
            if (!uiState.isSubmitting) {
                if (
                    uiState
                        .isEditingExistingSurvey
                ) {
                    surveyViewModel
                        .cancelExistingSurveyEdit()
                } else {
                    onDismiss()
                }
            }
        },
        containerColor =
            MaterialTheme
                .colorScheme
                .surface,

        tonalElevation =
            0.dp,
        title = {
            Text(
                text =
                    "$patientName 설문 정보",
            )
        },
        text = {
            when {
                uiState.isLoading -> {
                    Column(
                        modifier =
                            Modifier.fillMaxWidth(),
                    ) {
                        CircularProgressIndicator()

                        Text(
                            text =
                                "설문 정보를 불러오는 중입니다.",
                        )
                    }
                }

                uiState.errorMessage != null &&
                    uiState.survey == null &&
                    uiState.existingDetail == null -> {
                    Column(
                        verticalArrangement =
                            Arrangement.spacedBy(
                                12.dp,
                            ),
                    ) {
                        Text(
                            text =
                                uiState.errorMessage,
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .error,
                        )

                        TextButton(
                            onClick =
                                surveyViewModel::
                                    loadSurvey,
                        ) {
                            Text("다시 시도")
                        }
                    }
                }

                uiState.hasExistingSurvey &&
                    !uiState.isEditingExistingSurvey -> {

                    ExistingSurveyContent(
                        uiState =
                            uiState,
                    )
                }

                else -> {
                    NewSurveyContent(
                        uiState =
                            uiState,

                        onTextChange =
                            surveyViewModel::
                                updateTextAnswer,

                        onSingleChoice =
                            surveyViewModel::
                                selectSingleChoice,

                        onMultipleChoice =
                            surveyViewModel::
                                toggleMultipleChoice,

                        onBooleanChange =
                            surveyViewModel::
                                updateBooleanAnswer,

                        onPrimaryGuardianNameChange =
                            surveyViewModel::
                                updatePrimaryGuardianName,

                        onPrimaryGuardianPhoneChange =
                            surveyViewModel::
                                updatePrimaryGuardianPhone,

                        onSafetyDeviceToggle =
                            surveyViewModel::
                                toggleSafetyDevice,

                        onEmergencyDecisionChange =
                            surveyViewModel::
                                updateEmergencyDecision,
                    )
                }
            }
        },
        confirmButton = {
            when {
                uiState.isLoading -> {
                    TextButton(
                        onClick =
                            onDismiss,
                    ) {
                        Text(
                            "닫기",
                        )
                    }
                }

                uiState.hasExistingSurvey &&
                    uiState
                        .isEditingExistingSurvey -> {

                    CareDialogActions(
                        primaryLabel =
                            "수정 완료",

                        onPrimaryClick =
                            surveyViewModel::
                                submitExistingSurveyUpdate,

                        secondaryLabel =
                            "수정 취소",

                        onSecondaryClick =
                            surveyViewModel::
                                cancelExistingSurveyEdit,

                        primaryEnabled =
                            !uiState.isSubmitting,

                        secondaryEnabled =
                            !uiState.isSubmitting,

                        isPrimaryLoading =
                            uiState.isSubmitting,
                    )
                }

                uiState.hasExistingSurvey &&
                    uiState
                        .existingDetail
                        ?.canEdit ==
                    true -> {

                    CareDialogActions(
                        primaryLabel =
                            "설문 수정",

                        onPrimaryClick =
                            surveyViewModel::
                                startExistingSurveyEdit,

                        secondaryLabel =
                            "닫기",

                        onSecondaryClick =
                            onDismiss,
                    )
                }

                uiState.hasExistingSurvey -> {
                    TextButton(
                        onClick =
                            onDismiss,
                    ) {
                        Text(
                            "닫기",
                        )
                    }
                }

                uiState.survey !=
                    null -> {

                    CareDialogActions(
                        primaryLabel =
                            "설문 저장",

                        onPrimaryClick =
                            surveyViewModel::
                                submitSurvey,

                        secondaryLabel =
                            "닫기",

                        onSecondaryClick =
                            onDismiss,

                        primaryEnabled =
                            !uiState.isSubmitting,

                        secondaryEnabled =
                            !uiState.isSubmitting,

                        isPrimaryLoading =
                            uiState.isSubmitting,
                    )
                }

                else -> {
                    TextButton(
                        onClick =
                            onDismiss,
                    ) {
                        Text(
                            "닫기",
                        )
                    }
                }
            }
        },

        dismissButton = {},
    )
}

@Composable
private fun NewSurveyContent(
    uiState:
        GuardianSurveyUiState,

    onTextChange:
        (String, String) -> Unit,

    onSingleChoice:
        (String, String) -> Unit,

    onMultipleChoice:
        (String, String) -> Unit,

    onBooleanChange:
        (String, Boolean) -> Unit,

    onPrimaryGuardianNameChange:
        (String) -> Unit,

    onPrimaryGuardianPhoneChange:
        (String) -> Unit,

    onSafetyDeviceToggle:
        (String) -> Unit,

    onEmergencyDecisionChange:
        (String) -> Unit,
) {
    val survey =
        uiState.survey
            ?: return

    LazyColumn(
        modifier =
            Modifier.heightIn(
                max = 560.dp,
            ),
        verticalArrangement =
            Arrangement.spacedBy(
                18.dp,
            ),
    ) {
        item {
            Text(
                text =
                    survey.title,
                style =
                    MaterialTheme
                        .typography
                        .titleMedium,
                fontWeight =
                    FontWeight.Bold,
            )

            survey.description
                ?.takeIf {
                    it.isNotBlank()
                }
                ?.let {
                    Text(
                        text = it,
                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,
                    )
                }
        }

        item {
            SurveyRequiredProfileSection(
                profileInput =
                    uiState.profileInput,

                onPrimaryGuardianNameChange =
                    onPrimaryGuardianNameChange,

                onPrimaryGuardianPhoneChange =
                    onPrimaryGuardianPhoneChange,

                onSafetyDeviceToggle =
                    onSafetyDeviceToggle,

                onEmergencyDecisionChange =
                    onEmergencyDecisionChange,

                enabled =
                    !uiState.isSubmitting,
            )
        }

        items(
            items =
                survey.questions,
            key = {
                it.id
            },
        ) {
            question ->

            SurveyQuestionInput(
                question =
                    question,
                answer =
                    uiState.answers[
                        question.key
                    ] ?: GuardianSurveyAnswerInput(),
                onTextChange = {
                    value ->
                    onTextChange(
                        question.key,
                        value,
                    )
                },
                onSingleChoice = {
                    value ->
                    onSingleChoice(
                        question.key,
                        value,
                    )
                },
                onMultipleChoice = {
                    value ->
                    onMultipleChoice(
                        question.key,
                        value,
                    )
                },
                onBooleanChange = {
                    value ->
                    onBooleanChange(
                        question.key,
                        value,
                    )
                },
                enabled =
                    !uiState.isSubmitting,
            )
        }
        uiState.errorMessage
            ?.let {
                message ->

                item {
                    Text(
                        text =
                            message,
                        color =
                            MaterialTheme
                                .colorScheme
                                .error,
                    )
                }
            }
        uiState.successMessage
            ?.let {
                message ->

                item {
                    Text(
                        text = message,
                        color =
                            MaterialTheme
                                .colorScheme
                                .primary,
                    )
                }
            }
    }
}

private val surveySafetyDeviceOptions =
    listOf(
        "없음",
        "화장실 안전바",
        "미끄럼 방지 매트",
        "야간 조명",
        "복도 손잡이",
    )

private val emergencyDecisionOptions =
    listOf(
        "간병인 판단",
        "가족 승인",
    )

@Composable
private fun SurveyRequiredProfileSection(
    profileInput:
        GuardianSurveyProfileInput,

    onPrimaryGuardianNameChange:
        (String) -> Unit,

    onPrimaryGuardianPhoneChange:
        (String) -> Unit,

    onSafetyDeviceToggle:
        (String) -> Unit,

    onEmergencyDecisionChange:
        (String) -> Unit,

    enabled: Boolean,
) {
    Column(
        modifier =
            Modifier.fillMaxWidth(),
        verticalArrangement =
            Arrangement.spacedBy(
                12.dp,
            ),
    ) {
        Text(
            text =
                "보호자 · 안전 필수정보",
            style =
                MaterialTheme
                    .typography
                    .titleMedium,
            fontWeight =
                FontWeight.Bold,
        )

        Text(
            text =
                "웹과 동일한 케어 정보 구조를 유지하기 위해 설문 제출 전 필요한 정보입니다.",
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )

        OutlinedTextField(
            value =
                profileInput
                    .primaryGuardianName,
            onValueChange =
                onPrimaryGuardianNameChange,
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text(
                    "주 보호자 성함 *",
                )
            },
            enabled =
                enabled,
            singleLine =
                true,
        )

        OutlinedTextField(
            value =
                profileInput
                    .primaryGuardianPhone,
            onValueChange =
                onPrimaryGuardianPhoneChange,
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text(
                    "주 보호자 연락처 *",
                )
            },
            placeholder = {
                Text(
                    "010-0000-0000",
                )
            },
            keyboardOptions =
                KeyboardOptions(
                    keyboardType =
                        KeyboardType.Phone,
                ),
            enabled =
                enabled,
            singleLine =
                true,
        )

        Text(
            text =
                "안전장치 *",
            fontWeight =
                FontWeight.SemiBold,
        )

        Column(
            verticalArrangement =
                Arrangement.spacedBy(
                    6.dp,
                ),
        ) {
            surveySafetyDeviceOptions
                .forEach {
                    option ->

                    val noneSelected =
                        "없음" in
                            profileInput
                                .safetyDevices

                    FilterChip(
                        selected =
                            option in
                                profileInput
                                    .safetyDevices,
                        onClick = {
                            onSafetyDeviceToggle(
                                option,
                            )
                        },
                        label = {
                            Text(
                                option,
                            )
                        },
                        enabled =
                            enabled &&
                                (
                                    option ==
                                        "없음" ||
                                    !noneSelected
                                ),
                    )
                }
        }

        Text(
            text =
                "119 호출 권한 *",
            fontWeight =
                FontWeight.SemiBold,
        )

        Row(
            horizontalArrangement =
                Arrangement.spacedBy(
                    8.dp,
                ),
        ) {
            emergencyDecisionOptions
                .forEach {
                    option ->

                    FilterChip(
                        selected =
                            profileInput
                                .emergencyDecision ==
                                option,
                        onClick = {
                            onEmergencyDecisionChange(
                                option,
                            )
                        },
                        label = {
                            Text(
                                option,
                            )
                        },
                        enabled =
                            enabled,
                    )
                }
        }

        Text(
            text =
                "환자 생년월일·성별·관계·주소는 환자 기본정보에 저장된 값을 사용합니다.",
            style =
                MaterialTheme
                    .typography
                    .bodySmall,
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )
    }
}

@Composable
private fun SurveyQuestionInput(
    question:
        GuardianSurveyQuestion,
    answer:
        GuardianSurveyAnswerInput,
    onTextChange:
        (String) -> Unit,
    onSingleChoice:
        (String) -> Unit,
    onMultipleChoice:
        (String) -> Unit,
    onBooleanChange:
        (Boolean) -> Unit,
    enabled: Boolean,
) {
    Column(
        modifier =
            Modifier.fillMaxWidth(),
        verticalArrangement =
            Arrangement.spacedBy(
                8.dp,
            ),
    ) {
        Text(
            text =
                if (question.isRequired) {
                    "${question.text} *"
                } else {
                    question.text
                },
            fontWeight =
                FontWeight.SemiBold,
        )

        when (question.type) {
            GuardianSurveyQuestionType.TEXT,
            GuardianSurveyQuestionType.DATE -> {
                OutlinedTextField(
                    value =
                        answer.text,
                    onValueChange =
                        onTextChange,
                    modifier =
                        Modifier.fillMaxWidth(),
                    enabled = enabled,
                    singleLine = true,
                    placeholder = {
                        if (
                            question.type ==
                            GuardianSurveyQuestionType
                                .DATE
                        ) {
                            Text("YYYY-MM-DD")
                        }
                    },
                )
            }

            GuardianSurveyQuestionType.TEXTAREA -> {
                OutlinedTextField(
                    value =
                        answer.text,
                    onValueChange =
                        onTextChange,
                    modifier =
                        Modifier.fillMaxWidth(),
                    enabled = enabled,
                    minLines = 3,
                    maxLines = 6,
                )
            }

            GuardianSurveyQuestionType.NUMBER -> {
                OutlinedTextField(
                    value =
                        answer.text,
                    onValueChange =
                        onTextChange,
                    modifier =
                        Modifier.fillMaxWidth(),
                    enabled = enabled,
                    singleLine = true,
                    keyboardOptions =
                        KeyboardOptions(
                            keyboardType =
                                KeyboardType
                                    .Decimal,
                        ),
                )
            }

            GuardianSurveyQuestionType
                .SINGLE_CHOICE -> {
                Column(
                    verticalArrangement =
                        Arrangement.spacedBy(
                            6.dp,
                        ),
                ) {
                    question.choices
                        .forEach {
                            choice ->

                            FilterChip(
                                selected =
                                    answer.text ==
                                        choice,
                                onClick = {
                                    onSingleChoice(
                                        choice,
                                    )
                                },
                                label = {
                                    Text(choice)
                                },
                                enabled = enabled,
                            )
                        }
                }
            }

            GuardianSurveyQuestionType
                .MULTIPLE_CHOICE -> {
                Column(
                    verticalArrangement =
                        Arrangement.spacedBy(
                            6.dp,
                        ),
                ) {
                    question.choices
                        .forEach {
                            choice ->

                            FilterChip(
                                selected =
                                    choice in
                                        answer
                                            .selectedChoices,
                                onClick = {
                                    onMultipleChoice(
                                        choice,
                                    )
                                },
                                label = {
                                    Text(choice)
                                },
                                enabled = enabled,
                            )
                        }
                }
            }

            GuardianSurveyQuestionType.BOOLEAN -> {
                Row(
                    horizontalArrangement =
                        Arrangement.spacedBy(
                            8.dp,
                        ),
                ) {
                    FilterChip(
                        selected =
                            answer
                                .booleanValue ==
                                true,
                        onClick = {
                            onBooleanChange(
                                true,
                            )
                        },
                        label = {
                            Text("예")
                        },
                        enabled = enabled,
                    )

                    FilterChip(
                        selected =
                            answer
                                .booleanValue ==
                                false,
                        onClick = {
                            onBooleanChange(
                                false,
                            )
                        },
                        label = {
                            Text("아니오")
                        },
                        enabled = enabled,
                    )
                }
            }

            GuardianSurveyQuestionType
                .UNSUPPORTED -> {
                Text(
                    text =
                        "현재 앱에서 지원하지 않는 문항 형식입니다.",
                    color =
                        MaterialTheme
                            .colorScheme
                            .error,
                )
            }
        }
    }
}

@Composable
private fun ExistingSurveyContent(
    uiState:
        GuardianSurveyUiState,
) {
    val detail =
        uiState.existingDetail
            ?: return

    LazyColumn(
        modifier =
            Modifier.heightIn(
                max = 560.dp,
            ),
        verticalArrangement =
            Arrangement.spacedBy(
                14.dp,
            ),
    ) {
        item {
            Text(
                text =
                    "상태: ${detail.response.status.toStatusLabel()}",
                color =
                    MaterialTheme
                        .colorScheme
                        .primary,
                fontWeight =
                    FontWeight.SemiBold,
            )

            detail.response
                .submittedAt
                ?.let {
                    Text(
                        text =
                            "제출일: $it",
                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,
                    )
                }

            if (!detail.canEdit) {
                Text(
                    text =
                        detail.editBlockReason
                            ?: "현재 설문은 수정할 수 없습니다.",
                    color =
                        MaterialTheme
                            .colorScheme
                            .error,
                )
            }
        }

        val survey =
            uiState.survey

        if (survey != null) {
            items(
                items =
                    survey.questions,
                key = {
                    it.id
                },
            ) {
                question ->

                SurveyAnswerRow(
                    label =
                        question.text,
                    value =
                        detail
                            .response
                            .answers[
                                question.key
                            ]
                            .toDisplayText(),
                )
            }
        } else {
            items(
                items =
                    detail
                        .response
                        .answers
                        .entries
                        .sortedBy {
                            it.key
                        },
                key = {
                    it.key
                },
            ) {
                entry ->

                SurveyAnswerRow(
                    label =
                        entry.key,
                    value =
                        entry
                            .value
                            .toDisplayText(),
                )
            }
        }

        uiState.successMessage
            ?.let {
                item {
                    Text(
                        text = it,
                        color =
                            MaterialTheme
                                .colorScheme
                                .primary,
                    )
                }
            }
    }
}

@Composable
private fun SurveyAnswerRow(
    label: String,
    value: String,
) {
    Column {
        Text(
            text = label,
            style =
                MaterialTheme
                    .typography
                    .labelLarge,
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )

        Text(
            text =
                value.ifBlank {
                    "미입력"
                },
        )
    }
}

private fun JsonElement?.toDisplayText():
    String {
    return when (this) {
        null ->
            ""

        is JsonPrimitive ->
            content

        is JsonArray ->
            joinToString(
                separator = ", ",
            ) {
                element ->
                (
                    element
                        as? JsonPrimitive
                )
                    ?.content
                    ?: element
                        .toString()
            }

        is JsonObject ->
            toString()

        else ->
            toString()
    }
}

private fun String.toStatusLabel():
    String {
    return when (this) {
        "SUBMITTED" ->
            "제출 완료"

        "AI_GENERATING" ->
            "AI 생성 중"

        "AI_GENERATED" ->
            "AI 생성 완료"

        "AI_FAILED" ->
            "AI 생성 실패"

        "UNDER_REVIEW" ->
            "관리자 검토 중"

        "REVISED" ->
            "수정 완료"

        "APPROVED" ->
            "최종 승인"

        "DELIVERED" ->
            "전달 완료"

        else ->
            this
    }
}