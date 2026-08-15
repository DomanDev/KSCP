package com.domandev.kscp.feature.guardiansurvey

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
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
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.draw.clip
import com.domandev.kscp.feature.guardianpatient.GuardianPatientRegistrationStep
import com.domandev.kscp.feature.guardianpatient.guardianPatientRegistrationSteps
import com.domandev.kscp.data.repository.GuardianSurveyQuestion
import com.domandev.kscp.data.repository.GuardianSurveyQuestionType
import com.domandev.kscp.data.repository.GuardianSurveyRepository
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

    var currentStep by
        rememberSaveable(
            patientId,
        ) {
            mutableIntStateOf(
                0,
            )
        }

    val normalizedStep =
        currentStep.coerceIn(
            0,
            guardianPatientRegistrationSteps
                .lastIndex,
        )

    val registrationStep =
        guardianPatientRegistrationSteps[
            normalizedStep
        ]

    val isLastStep =
        normalizedStep ==
            guardianPatientRegistrationSteps
                .lastIndex

    val isSurveyEditable =
        !uiState.hasExistingSurvey ||
            uiState.isEditingExistingSurvey

    val listState =
        rememberLazyListState()

    LaunchedEffect(
        patientId,
    ) {
        surveyViewModel
            .loadSurvey()
    }

    LaunchedEffect(
        normalizedStep,
        uiState.survey?.id,
    ) {
        if (
            uiState.survey !=
            null
        ) {
            listState.scrollToItem(
                0,
            )
        }
    }

    LaunchedEffect(
        uiState.isEditingExistingSurvey,
    ) {
        currentStep =
            0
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

                        verticalArrangement =
                            Arrangement.spacedBy(
                                12.dp,
                            ),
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
                            Text(
                                "다시 시도",
                            )
                        }
                    }
                }

                uiState.survey !=
                    null -> {
                    SteppedSurveyContent(
                        uiState =
                            uiState,

                        currentStep =
                            normalizedStep,

                        step =
                            registrationStep,

                        listState =
                            listState,

                        editable =
                            isSurveyEditable,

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

                uiState.existingDetail !=
                    null -> {
                    ExistingSurveyContent(
                        uiState =
                            uiState,
                    )
                }

                else -> {
                    Text(
                        text =
                            "설문 정보를 표시할 수 없습니다.",

                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,
                    )
                }
            }
        },
        confirmButton = {
            when {
                uiState.isLoading ||
                    uiState.survey ==
                    null -> {
                    TextButton(
                        onClick =
                            onDismiss,

                        enabled =
                            !uiState.isSubmitting,
                    ) {
                        Text(
                            "닫기",
                        )
                    }
                }

                else -> {
                    Row(
                        horizontalArrangement =
                            Arrangement.spacedBy(
                                8.dp,
                            ),
                    ) {
                        if (
                            normalizedStep >
                            0
                        ) {
                            TextButton(
                                onClick = {
                                    currentStep =
                                        normalizedStep -
                                            1
                                },

                                enabled =
                                    !uiState.isSubmitting,
                            ) {
                                Text(
                                    "이전",
                                )
                            }
                        }

                        if (
                            !isLastStep
                        ) {
                            Button(
                                onClick = {
                                    currentStep =
                                        normalizedStep +
                                            1
                                },

                                enabled =
                                    !uiState.isSubmitting,
                            ) {
                                Text(
                                    "다음",
                                )
                            }
                        } else {
                            when {
                                uiState.hasExistingSurvey &&
                                    uiState.isEditingExistingSurvey -> {
                                    Button(
                                        onClick =
                                            surveyViewModel::
                                                submitExistingSurveyUpdate,

                                        enabled =
                                            !uiState.isSubmitting,
                                    ) {
                                        if (
                                            uiState.isSubmitting
                                        ) {
                                            CircularProgressIndicator(
                                                modifier =
                                                    Modifier.size(
                                                        18.dp,
                                                    ),

                                                strokeWidth =
                                                    2.dp,
                                            )
                                        } else {
                                            Text(
                                                "수정 완료",
                                            )
                                        }
                                    }
                                }

                                uiState.hasExistingSurvey &&
                                    uiState
                                        .existingDetail
                                        ?.canEdit ==
                                    true -> {
                                    Button(
                                        onClick =
                                            surveyViewModel::
                                                startExistingSurveyEdit,

                                        enabled =
                                            !uiState.isSubmitting,
                                    ) {
                                        Text(
                                            "설문 수정",
                                        )
                                    }
                                }

                                !uiState.hasExistingSurvey -> {
                                    Button(
                                        onClick =
                                            surveyViewModel::
                                                submitSurvey,

                                        enabled =
                                            !uiState.isSubmitting,
                                    ) {
                                        if (
                                            uiState.isSubmitting
                                        ) {
                                            CircularProgressIndicator(
                                                modifier =
                                                    Modifier.size(
                                                        18.dp,
                                                    ),

                                                strokeWidth =
                                                    2.dp,
                                            )
                                        } else {
                                            Text(
                                                "설문 저장",
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        TextButton(
                            onClick = {
                                if (
                                    uiState.isEditingExistingSurvey
                                ) {
                                    surveyViewModel
                                        .cancelExistingSurveyEdit()
                                } else {
                                    onDismiss()
                                }
                            },

                            enabled =
                                !uiState.isSubmitting,
                        ) {
                            Text(
                                if (
                                    uiState.isEditingExistingSurvey
                                ) {
                                    "수정 취소"
                                } else {
                                    "닫기"
                                },
                            )
                        }
                    }
                }
            }
        },

        dismissButton = {},
    )
}

@Composable
private fun SteppedSurveyContent(
    uiState:
        GuardianSurveyUiState,

    currentStep:
        Int,

    step:
        GuardianPatientRegistrationStep,

    listState:
        androidx.compose.foundation.lazy.LazyListState,

    editable:
        Boolean,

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

    val questions =
        survey.questions
            .filter {
                question ->

                question
                    .toRegistrationStep() ==
                    step
            }

    val hasProfileContent =
        step ==
            GuardianPatientRegistrationStep.CONTACT ||
            step ==
            GuardianPatientRegistrationStep.HOME ||
            step ==
            GuardianPatientRegistrationStep.COGNITIVE

    LazyColumn(
        state =
            listState,

        modifier =
            Modifier.heightIn(
                max =
                    580.dp,
            ),

        verticalArrangement =
            Arrangement.spacedBy(
                14.dp,
            ),
    ) {
        item {
            SurveyStepHeader(
                currentStep =
                    currentStep,

                step =
                    step,

                editable =
                    editable,
            )
        }

        if (
            currentStep ==
            0 &&
            uiState.hasExistingSurvey
        ) {
            item {
                ExistingSurveyMeta(
                    uiState =
                        uiState,
                )
            }
        }

        if (
            hasProfileContent
        ) {
            item {
                SurveyProfileStepContent(
                    step =
                        step,

                    profileInput =
                        uiState.profileInput,

                    editable =
                        editable,

                    isSubmitting =
                        uiState.isSubmitting,

                    onPrimaryGuardianNameChange =
                        onPrimaryGuardianNameChange,

                    onPrimaryGuardianPhoneChange =
                        onPrimaryGuardianPhoneChange,

                    onSafetyDeviceToggle =
                        onSafetyDeviceToggle,

                    onEmergencyDecisionChange =
                        onEmergencyDecisionChange,
                )
            }
        }

        items(
            items =
                questions,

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

                readOnly =
                    !editable,
            )
        }

        if (
            questions.isEmpty() &&
            !hasProfileContent
        ) {
            item {
                Text(
                    text =
                        "이 단계에 등록된 설문 항목이 없습니다.",

                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,
                )
            }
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

                        fontWeight =
                            FontWeight.SemiBold,
                    )
                }
            }

        uiState.successMessage
            ?.let {
                message ->

                item {
                    Text(
                        text =
                            message,

                        color =
                            MaterialTheme
                                .colorScheme
                                .primary,

                        fontWeight =
                            FontWeight.SemiBold,
                    )
                }
            }
    }
}

@Composable
private fun SurveyStepHeader(
    currentStep:
        Int,

    step:
        GuardianPatientRegistrationStep,

    editable:
        Boolean,
) {
    Column(
        verticalArrangement =
            Arrangement.spacedBy(
                10.dp,
            ),
    ) {
        Row(
            modifier =
                Modifier.fillMaxWidth(),

            horizontalArrangement =
                Arrangement.SpaceBetween,
        ) {
            Column(
                modifier =
                    Modifier.weight(
                        1f,
                    ),
            ) {
                Text(
                    text =
                        step.title,

                    style =
                        MaterialTheme
                            .typography
                            .titleLarge,

                    fontWeight =
                        FontWeight.Bold,
                )

                Text(
                    text =
                        step.subtitle,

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

            Text(
                text =
                    "${currentStep + 1}/${guardianPatientRegistrationSteps.size}",

                color =
                    MaterialTheme
                        .colorScheme
                        .primary,

                fontWeight =
                    FontWeight.Bold,
            )
        }

        if (
            editable
        ) {
            Text(
                text =
                    "* 표시 항목은 필수 입력입니다.",

                style =
                    MaterialTheme
                        .typography
                        .bodySmall,

                color =
                    MaterialTheme
                        .colorScheme
                        .primary,

                fontWeight =
                    FontWeight.SemiBold,
            )
        }

        Box(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .height(
                        6.dp,
                    )
                    .clip(
                        RoundedCornerShape(
                            999.dp,
                        ),
                    )
                    .background(
                        MaterialTheme
                            .colorScheme
                            .surfaceVariant,
                    ),
        ) {
            Box(
                modifier =
                    Modifier
                        .fillMaxWidth(
                            (
                                currentStep +
                                    1
                                ).toFloat() /
                                guardianPatientRegistrationSteps
                                    .size
                                    .toFloat(),
                        )
                        .fillMaxHeight()
                        .background(
                            MaterialTheme
                                .colorScheme
                                .primary,
                        ),
            )
        }

        LazyRow(
            horizontalArrangement =
                Arrangement.spacedBy(
                    12.dp,
                ),
        ) {
            items(
                items =
                    guardianPatientRegistrationSteps,
            ) {
                item ->

                Text(
                    text =
                        item.shortLabel,

                    style =
                        MaterialTheme
                            .typography
                            .labelSmall,

                    fontWeight =
                        if (
                            item ==
                            step
                        ) {
                            FontWeight.Bold
                        } else {
                            FontWeight.Normal
                        },

                    color =
                        if (
                            item ==
                            step
                        ) {
                            MaterialTheme
                                .colorScheme
                                .primary
                        } else {
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant
                        },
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
private fun SurveyProfileStepContent(
    step:
        GuardianPatientRegistrationStep,

    profileInput:
        GuardianSurveyProfileInput,

    editable:
        Boolean,

    isSubmitting:
        Boolean,

    onPrimaryGuardianNameChange:
        (String) -> Unit,

    onPrimaryGuardianPhoneChange:
        (String) -> Unit,

    onSafetyDeviceToggle:
        (String) -> Unit,

    onEmergencyDecisionChange:
        (String) -> Unit,
) {
    when (
        step
    ) {
        GuardianPatientRegistrationStep.CONTACT -> {
            Column(
                modifier =
                    Modifier.fillMaxWidth(),

                verticalArrangement =
                    Arrangement.spacedBy(
                        12.dp,
                    ),
            ) {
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
                        !isSubmitting,

                    readOnly =
                        !editable,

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

                    keyboardOptions =
                        KeyboardOptions(
                            keyboardType =
                                KeyboardType.Phone,
                        ),

                    enabled =
                        !isSubmitting,

                    readOnly =
                        !editable,

                    singleLine =
                        true,
                )
            }
        }

        GuardianPatientRegistrationStep.HOME -> {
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

                            FilterChip(
                                selected =
                                    option in
                                        profileInput
                                            .safetyDevices,

                                onClick = {
                                    if (
                                        editable
                                    ) {
                                        onSafetyDeviceToggle(
                                            option,
                                        )
                                    }
                                },

                                label = {
                                    Text(
                                        option,
                                    )
                                },

                                enabled =
                                    !isSubmitting,
                            )
                        }
                }
            }
        }

        GuardianPatientRegistrationStep.COGNITIVE -> {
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
                                    if (
                                        editable
                                    ) {
                                        onEmergencyDecisionChange(
                                            option,
                                        )
                                    }
                                },

                                label = {
                                    Text(
                                        option,
                                    )
                                },

                                enabled =
                                    !isSubmitting,
                            )
                        }
                }
            }
        }

        else -> Unit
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
    readOnly:
        Boolean = false,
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
                    readOnly = readOnly,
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
                    readOnly = readOnly,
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
                    readOnly = readOnly,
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
                                    if (
                                        !readOnly
                                    ) {
                                        onSingleChoice(
                                            choice,
                                        )
                                    }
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
                                    if (
                                        !readOnly
                                    ) {
                                        onMultipleChoice(
                                            choice,
                                        )
                                    }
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
                            if (
                                !readOnly
                            ) {
                                onBooleanChange(
                                    true,
                                )
                            }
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
                            if (
                                !readOnly
                            ) {
                                onBooleanChange(
                                    false,
                                )
                            }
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

@Composable
private fun ExistingSurveyMeta(
    uiState:
        GuardianSurveyUiState,
) {
    val detail =
        uiState.existingDetail
            ?: return

    Column(
        verticalArrangement =
            Arrangement.spacedBy(
                4.dp,
            ),
    ) {
        Text(
            text =
                "설문 상태: ${
                    detail.response.status
                        .toStatusLabel()
                }",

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
                submittedAt ->

                Text(
                    text =
                        "제출일: ${
                            submittedAt
                                .substringBefore(
                                    "T",
                                )
                        }",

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

        if (
            !detail.canEdit
        ) {
            Text(
                text =
                    detail.editBlockReason
                        ?: "현재 설문은 수정할 수 없습니다.",

                style =
                    MaterialTheme
                        .typography
                        .bodySmall,

                color =
                    MaterialTheme
                        .colorScheme
                        .error,
            )
        }
    }
}

private fun GuardianSurveyQuestion
    .toRegistrationStep():
    GuardianPatientRegistrationStep {

    val normalizedKey =
        key
            .trim()
            .lowercase()
            .replace(
                "_",
                "",
            )
            .replace(
                "-",
                "",
            )
            .replace(
                " ",
                "",
            )

    return when {
        normalizedKey in
            basicSurveyKeys ->
            GuardianPatientRegistrationStep.BASIC

        normalizedKey in
            contactSurveyKeys ->
            GuardianPatientRegistrationStep.CONTACT

        normalizedKey in
            homeSurveyKeys ->
            GuardianPatientRegistrationStep.HOME

        normalizedKey in
            healthSurveyKeys ||
            normalizedKey.startsWith(
                "adl",
            ) ||
            normalizedKey.startsWith(
                "iadl",
            ) ->
            GuardianPatientRegistrationStep.HEALTH

        normalizedKey in
            medicationSurveyKeys ->
            GuardianPatientRegistrationStep.MEDICATION

        normalizedKey in
            routineSurveyKeys ->
            GuardianPatientRegistrationStep.ROUTINE

        normalizedKey in
            cognitiveSurveyKeys ->
            GuardianPatientRegistrationStep.COGNITIVE

        else ->
            GuardianPatientRegistrationStep.WORK
    }
}

private val basicSurveyKeys =
    setOf(
        "diagnosis",
        "allergy",
        "insurancetype",
        "longtermcaregrade",
        "diseaseprecaution",
        "bloodtype",
        "height",
        "weight",
    )

private val contactSurveyKeys =
    setOf(
        "primaryguardianname",
        "primaryguardianphone",
        "subguardianname",
        "subguardianphone",
        "emergencyname",
        "emergencyphone",
        "doctorname",
        "hospitalname",
        "hospitalphone",
        "pharmacyname",
    )

private val homeSurveyKeys =
    setOf(
        "address",
        "elevator",
        "floor",
        "stairs",
        "doorthreshold",
        "safetydevices",
        "bedtype",
        "heatingcooling",
        "pets",
        "nearbyfacilities",
    )

private val healthSurveyKeys =
    setOf(
        "cognitivestatus",
        "consciousness",
        "mobilitytype",
        "mealtype",
        "foodpreference",
    )

private val medicationSurveyKeys =
    setOf(
        "medicationname",
        "medicationdose",
        "medicationtime",
        "medicationaftermeal",
        "medicationnote",
        "specialtreatments",
        "insulinnote",
        "recentadmission",
        "recentsurgery",
        "regularcarecycle",
        "nextappointment",
    )

private val routineSurveyKeys =
    setOf(
        "dailyroutine",
        "mealpreparation",
        "bowelpattern",
        "diaperchange",
        "constipationhistory",
        "nightbathroomcount",
        "positionchangecycle",
        "pressuresore",
        "fallhistory",
        "bathcycle",
        "sleeppatterndetail",
    )

private val cognitiveSurveyKeys =
    setOf(
        "communication",
        "visionhearing",
        "memoryjudgement",
        "riskbehaviors",
        "emergencyhospital",
        "emergencydecision",
        "unexpectedmanual",
    )