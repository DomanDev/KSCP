package com.domandev.kscp.feature.guardiansurvey

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import com.domandev.kscp.feature.guardianpatient.GuardianPatientRegistrationStepContent
import com.domandev.kscp.feature.guardianpatient.GuardianRegistrationStepHeader
import com.domandev.kscp.feature.guardianpatient.guardianPatientRegistrationSteps

@Composable
fun GuardianSurveyDialog(
    patientId:
        String,

    patientName:
        String,

    patientRepository:
        GuardianPatientRepository,

    surveyRepository:
        GuardianSurveyRepository,

    onDismiss:
        () -> Unit,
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

                        patientRepository =
                            patientRepository,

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

    val listState =
        rememberLazyListState()

    val displayPatientName =
        uiState.patient
            ?.name
            ?.trim()
            ?.takeIf {
                it.isNotBlank()
            }
            ?: patientName

    val editable =
        !uiState.hasExistingSurvey ||
            uiState.isEditingExistingSurvey

    LaunchedEffect(
        patientId,
    ) {
        surveyViewModel
            .loadSurvey()
    }

    /*
     * 등록 팝업과 동일하게 단계가 바뀌면
     * 현재 단계의 맨 위에서 시작한다.
     */
    LaunchedEffect(
        normalizedStep,
    ) {
        listState.scrollToItem(
            0,
        )
    }

    /*
     * "수정 확인" 시 8단계 전체 validation을 수행하고,
     * 오류가 발견된 단계로 ViewModel이 이동을 요청한다.
     */
    LaunchedEffect(
        uiState.validationStepIndex,
    ) {
        val requestedStep =
            uiState.validationStepIndex
                ?: return@LaunchedEffect

        currentStep =
            requestedStep.coerceIn(
                0,
                guardianPatientRegistrationSteps
                    .lastIndex,
            )

        surveyViewModel
            .consumeValidationStepRequest()
    }

    AlertDialog(
        onDismissRequest = {
            /*
             * 읽기 모드에서는 바깥 영역/뒤로가기로 닫을 수 있다.
             *
             * 수정 모드에서는 실수로 편집 중인 값이 사라지지 않도록
             * "수정 확인" 또는 "수정 취소"를 명시적으로 선택하게 한다.
             */
            if (
                !uiState.isSubmitting &&
                !uiState.isEditingExistingSurvey
            ) {
                onDismiss()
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
                    "$displayPatientName 설문 정보",

                fontWeight =
                    FontWeight.Bold,
            )
        },

        text = {
            when {
                uiState.isLoading -> {
                    SurveyLoadingContent()
                }

                /*
                 * 기존 설문도 없고 활성 설문도 불러오지 못한 경우.
                 *
                 * 기존 설문이 존재하지만 과거 survey 정의 조회만 실패한
                 * 경우에는 patient.profile 자체는 조회 가능하므로
                 * 아래 동일 등록 Form을 읽기 전용으로 표시한다.
                 */
                uiState.survey ==
                    null &&
                    !uiState.hasExistingSurvey -> {
                    SurveyLoadErrorContent(
                        message =
                            uiState.errorMessage
                                ?: "설문 정보를 불러올 수 없습니다.",

                        onRetry =
                            surveyViewModel::
                                loadSurvey,
                    )
                }

                else -> {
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
                        /*
                         * 환자 등록 팝업에서 실제 사용하는
                         * 단계 제목/설명/진행률 UI를 그대로 재사용한다.
                         */
                        item {
                            GuardianRegistrationStepHeader(
                                currentStep =
                                    normalizedStep,

                                step =
                                    registrationStep,
                            )
                        }

                        /*
                         * 설문 상세 자체의 상태 정보는 1단계에서만 간단히 표시한다.
                         * 질문/입력 UI는 아래 공용 등록 컴포넌트가 그대로 담당한다.
                         */
                        if (
                            normalizedStep ==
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

                        /*
                         * 수정 모드 안내.
                         *
                         * 사용자가 값을 변경해도 이 단계에서는 ViewModel의
                         * form만 바뀌며 서버 PATCH는 수행되지 않는다.
                         */
                        if (
                            uiState.isEditingExistingSurvey
                        ) {
                            item {
                                EditModeNotice(
                                    hasChanges =
                                        uiState
                                            .hasEditDraftChanges,
                                )
                            }
                        }

                        /*
                         * validation/서버 오류는 질문 UI 위에 표시한다.
                         * validationStepIndex가 함께 설정된 경우 해당 단계로
                         * 자동 이동된 뒤 이 메시지를 확인하게 된다.
                         */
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

                        /*
                         * 이번 구조의 핵심.
                         *
                         * 설문 상세용 질문 UI를 별도로 만들지 않고
                         * 환자 등록 팝업이 실제 사용하는 8단계 질문 컴포넌트를
                         * 그대로 호출한다.
                         *
                         * 읽기:
                         *   editable = false
                         *
                         * 신규 설문 작성 / 기존 설문 수정:
                         *   editable = true
                         */
                        item {
                            GuardianPatientRegistrationStepContent(
                                form =
                                    uiState.form,

                                step =
                                    registrationStep,

                                editable =
                                    editable,

                                onFormChange =
                                    surveyViewModel::
                                        updateForm,
                            )
                        }
                    }
                }
            }
        },

        confirmButton = {
            when {
                uiState.isLoading -> {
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

                uiState.survey ==
                    null &&
                    !uiState.hasExistingSurvey -> {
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
                    SurveyDialogActions(
                        uiState =
                            uiState,

                        normalizedStep =
                            normalizedStep,

                        isLastStep =
                            isLastStep,

                        onEditOrConfirm = {
                            if (
                                uiState
                                    .isEditingExistingSurvey
                            ) {
                                surveyViewModel
                                    .submitExistingSurveyUpdate()
                            } else {
                                surveyViewModel
                                    .startExistingSurveyEdit()
                            }
                        },

                        onSubmitNewSurvey =
                            surveyViewModel::
                                submitSurvey,

                        onPrevious = {
                            currentStep =
                                (
                                    normalizedStep -
                                        1
                                )
                                    .coerceAtLeast(
                                        0,
                                    )
                        },

                        onNext = {
                            currentStep =
                                (
                                    normalizedStep +
                                        1
                                )
                                    .coerceAtMost(
                                        guardianPatientRegistrationSteps
                                            .lastIndex,
                                    )
                        },

                        onCloseOrCancelEdit = {
                            if (
                                uiState
                                    .isEditingExistingSurvey
                            ) {
                                surveyViewModel
                                    .cancelExistingSurveyEdit()
                            } else {
                                onDismiss()
                            }
                        },
                    )
                }
            }
        },

        dismissButton = {},
    )
}

@Composable
private fun SurveyLoadingContent() {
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

@Composable
private fun SurveyLoadErrorContent(
    message:
        String,

    onRetry:
        () -> Unit,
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
                message,

            color =
                MaterialTheme
                    .colorScheme
                    .error,

            fontWeight =
                FontWeight.SemiBold,
        )

        TextButton(
            onClick =
                onRetry,
        ) {
            Text(
                "다시 시도",
            )
        }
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
        modifier =
            Modifier.fillMaxWidth(),

        verticalArrangement =
            Arrangement.spacedBy(
                4.dp,
            ),
    ) {
        Text(
            text =
                "설문 상태: ${
                    detail
                        .response
                        .status
                        .toSurveyStatusLabel()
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

        Text(
            text =
                "제출일: ${
                    detail
                        .response
                        .submittedAt
                        ?.substringBefore(
                            "T",
                        )
                        ?: "미제출"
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

                fontWeight =
                    FontWeight.SemiBold,
            )
        }

        if (
            uiState.survey ==
            null
        ) {
            Text(
                text =
                    "기존 설문 정의를 불러오지 못해 저장된 내용은 조회만 할 수 있습니다.",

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

@Composable
private fun EditModeNotice(
    hasChanges:
        Boolean,
) {
    Text(
        text =
            if (
                hasChanges
            ) {
                "변경 내용은 현재 수정 화면에 임시 보관 중입니다. '수정 확인'을 눌러야 실제 저장됩니다."
            } else {
                "수정 모드입니다. 필요한 내용을 변경한 뒤 '수정 확인'을 눌러 저장해 주세요."
            },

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

@Composable
private fun SurveyDialogActions(
    uiState:
        GuardianSurveyUiState,

    normalizedStep:
        Int,

    isLastStep:
        Boolean,

    onEditOrConfirm:
        () -> Unit,

    onSubmitNewSurvey:
        () -> Unit,

    onPrevious:
        () -> Unit,

    onNext:
        () -> Unit,

    onCloseOrCancelEdit:
        () -> Unit,
) {
    Row(
        modifier =
            Modifier.fillMaxWidth(),

        horizontalArrangement =
            Arrangement.SpaceBetween,

        verticalAlignment =
            Alignment.CenterVertically,
    ) {
        /*
         * 왼쪽 하단 액션.
         *
         * 기존 설문:
         *   - 버튼은 항상 표시
         *   - canEdit=false -> disabled
         *   - 수정 모드 -> "수정 확인"
         *
         * 신규 설문:
         *   - 마지막 단계에서 "설문 저장"
         */
        when {
            uiState.hasExistingSurvey -> {
                Button(
                    onClick =
                        onEditOrConfirm,

                    enabled =
                        !uiState.isSubmitting &&
                            (
                                uiState
                                    .isEditingExistingSurvey ||
                                    (
                                        uiState
                                            .existingDetail
                                            ?.canEdit ==
                                            true &&
                                            uiState.survey !=
                                            null
                                    )
                            ),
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
                            text =
                                if (
                                    uiState
                                        .isEditingExistingSurvey
                                ) {
                                    "수정 확인"
                                } else {
                                    "수정"
                                },
                        )
                    }
                }
            }

            isLastStep -> {
                Button(
                    onClick =
                        onSubmitNewSurvey,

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

        /*
         * 오른쪽 하단 단계 이동/종료.
         */
        Row(
            horizontalArrangement =
                Arrangement.spacedBy(
                    8.dp,
                ),

            verticalAlignment =
                Alignment.CenterVertically,
        ) {
            if (
                normalizedStep >
                0
            ) {
                TextButton(
                    onClick =
                        onPrevious,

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
                    onClick =
                        onNext,

                    enabled =
                        !uiState.isSubmitting,
                ) {
                    Text(
                        "다음",
                    )
                }
            }

            TextButton(
                onClick =
                    onCloseOrCancelEdit,

                enabled =
                    !uiState.isSubmitting,
            ) {
                Text(
                    text =
                        if (
                            uiState
                                .isEditingExistingSurvey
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

private fun String.toSurveyStatusLabel():
    String {

    return when (
        trim()
            .uppercase()
    ) {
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
