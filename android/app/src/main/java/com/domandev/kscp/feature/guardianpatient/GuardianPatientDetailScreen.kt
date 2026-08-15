package com.domandev.kscp.feature.guardianpatient

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.ButtonDefaults
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.domandev.kscp.ui.components.CareOutlinedCard
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.repository.GuardianCaregiverAssignment
import com.domandev.kscp.data.repository.GuardianCaregiverRepository
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import com.domandev.kscp.feature.guardiansurvey.GuardianSurveyDialog
import com.domandev.kscp.ui.components.CareDialogActions
import java.text.NumberFormat
import java.util.Locale
import java.time.LocalDate
import java.time.Period

@Composable
fun GuardianPatientDetailScreen(
    patientId:
        String,
    patientRepository:
        GuardianPatientRepository,
    surveyRepository:
        GuardianSurveyRepository,
    caregiverRepository:
        GuardianCaregiverRepository,
    onAiScheduleClick:
        (String) -> Unit,
    onBack:
        () -> Unit,
    onDeleted:
        () -> Unit,

    modifier:
        Modifier = Modifier,
) {
    val detailViewModel:
        GuardianPatientDetailViewModel =
        viewModel(
            key =
                "guardian-patient-detail-$patientId",

            factory =
                GuardianPatientDetailViewModel
                    .Factory(
                        patientId =
                            patientId,

                        patientRepository =
                            patientRepository,

                        surveyRepository =
                            surveyRepository,

                        caregiverRepository =
                            caregiverRepository,
                    ),
        )

    val uiState =
        detailViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    LaunchedEffect(
        uiState.deletedPatientId,
    ) {
        if (
            uiState.deletedPatientId !=
            null
        ) {
            detailViewModel
                .consumeDeletedPatient()

            onDeleted()
        }
    }

    if (
        uiState.isLoading &&
        !uiState.hasLoaded
    ) {
        Column(
            modifier =
                modifier
                    .fillMaxSize()
                    .padding(
                        24.dp,
                    ),

            verticalArrangement =
                Arrangement.Center,
        ) {
            CircularProgressIndicator()

            Text(
                text =
                    "환자 상세 정보를 불러오는 중입니다.",

                modifier =
                    Modifier.padding(
                        top =
                            12.dp,
                    ),
            )
        }

        return
    }

    uiState.errorMessage
        ?.let {
            message ->

            Column(
                modifier =
                    modifier
                        .fillMaxSize()
                        .padding(
                            24.dp,
                        ),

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
                )

                TextButton(
                    onClick =
                        detailViewModel::load,
                ) {
                    Text(
                        "다시 불러오기",
                    )
                }

                TextButton(
                    onClick =
                        onBack,
                ) {
                    Text(
                        "뒤로가기",
                    )
                }
            }

            return
        }

    val patient =
        uiState.patient
            ?: return

    var isBasicInfoExpanded by
        rememberSaveable(
            patient.id,
        ) {
            mutableStateOf(
                false,
            )
        }

    var isSurveyInfoExpanded by
        rememberSaveable(
            patient.id,
        ) {
            mutableStateOf(
                false,
            )
        }

    var isAssignmentHistoryExpanded by
        rememberSaveable(
            patient.id,
        ) {
            mutableStateOf(
                false,
            )
        }

    LazyColumn(
        modifier =
            modifier
                .fillMaxSize()
                .padding(
                    horizontal =
                        16.dp,

                    vertical =
                        12.dp,
                ),

        verticalArrangement =
            Arrangement.spacedBy(
                14.dp,
            ),
    ) {
        item {
            TextButton(
                onClick =
                    onBack,
            ) {
                Text(
                    "‹ 돌아가기",
                )
            }
        }

        item {
            CareOutlinedCard(
                modifier =
                    Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier =
                        Modifier.padding(
                            16.dp,
                        ),

                    verticalArrangement =
                        Arrangement.spacedBy(
                            8.dp,
                        ),
                ) {
                    Row(
                        modifier =
                            Modifier.fillMaxWidth(),

                        horizontalArrangement =
                            Arrangement.SpaceBetween,

                        verticalAlignment =
                            Alignment.CenterVertically,
                    ) {
                        Column(
                            modifier =
                                Modifier.weight(
                                    1f,
                                ),

                            verticalArrangement =
                                Arrangement.spacedBy(
                                    5.dp,
                                ),
                        ) {
                            Row(
                                horizontalArrangement =
                                    Arrangement.spacedBy(
                                        8.dp,
                                    ),

                                verticalAlignment =
                                    Alignment.CenterVertically,
                            ) {
                                Text(
                                    text =
                                        patient.name,

                                    style =
                                        MaterialTheme
                                            .typography
                                            .headlineSmall,

                                    fontWeight =
                                        FontWeight.Bold,
                                )

                                GuardianPatientStatusBadge(
                                    status =
                                        uiState.careStatus,
                                )
                            }

                            Text(
                                text =
                                    listOf(
                                        patient
                                            .birthDate
                                            .toPatientDetailAgeText(),

                                        patient
                                            .gender
                                            .toGuardianPatientGenderLabel(
                                                missingLabel =
                                                    "성별 미등록",
                                            ),

                                        patient
                                            .diagnosis
                                            ?.trim()
                                            ?.takeIf {
                                                it.isNotBlank()
                                            }
                                            ?: "진단 미등록",
                                    )
                                        .joinToString(
                                            separator =
                                                " · ",
                                        ),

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

                        OutlinedButton(
                            onClick = {
                                onAiScheduleClick(
                                    patient.id,
                                )
                            },

                            shape =
                                RoundedCornerShape(
                                    12.dp,
                                ),
                        ) {
                            Text(
                                text =
                                    "AI 케어 스케줄",

                                style =
                                    MaterialTheme
                                        .typography
                                        .labelMedium,

                                fontWeight =
                                    FontWeight.SemiBold,
                            )
                        }
                    }

                    uiState.successMessage
                        ?.let {
                            message ->

                            Text(
                                text =
                                    message,

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .primary,

                                style =
                                    MaterialTheme
                                        .typography
                                        .bodySmall,

                                fontWeight =
                                    FontWeight.SemiBold,
                            )
                        }

                    Row(
                        modifier =
                            Modifier.fillMaxWidth(),

                        horizontalArrangement =
                            Arrangement.spacedBy(
                                8.dp,
                            ),
                    ) {
                        OutlinedButton(
                            onClick =
                                detailViewModel::
                                    openEditDialog,

                            modifier =
                                Modifier.weight(
                                    1f,
                                ),
                        ) {
                            Text(
                                "정보 수정",
                            )
                        }

                        OutlinedButton(
                            onClick =
                                detailViewModel::
                                    requestDeletePatient,

                            modifier =
                                Modifier.weight(
                                    1f,
                                ),

                            border =
                                BorderStroke(
                                    width =
                                        1.dp,

                                    color =
                                        MaterialTheme
                                            .colorScheme
                                            .error
                                            .copy(
                                                alpha =
                                                    0.6f,
                                            ),
                                ),

                            colors =
                                ButtonDefaults
                                    .outlinedButtonColors(
                                        containerColor =
                                            MaterialTheme
                                                .colorScheme
                                                .surface,

                                        contentColor =
                                            MaterialTheme
                                                .colorScheme
                                                .error,
                                    ),
                        ) {
                            Text(
                                "환자 삭제",
                            )
                        }
                    }
                }
            }
        }

        item {
            GuardianCareProgress(
                status =
                    uiState.careStatus,
            )
        }

        uiState.warningMessage
            ?.let {
                warning ->

                item {
                    Text(
                        text =
                            warning,

                        color =
                            MaterialTheme
                                .colorScheme
                                .tertiary,
                    )
                }
            }

        item {
            PatientDetailSection(
                title =
                    "돌봄 현황",
            ) {
                PatientDetailStatusRow(
                    label =
                        "현재 단계",

                    value =
                        uiState
                            .careStatus
                            .toGuardianCareStatusLabel(),
                )

                uiState
                    .currentAssignment
                    ?.let {
                        assignment ->

                        PatientDetailRow(
                            label =
                                "담당 간병인",

                            value =
                                assignment
                                    .caregiverName,
                        )

                        PatientDetailRow(
                            label =
                                "배정 기간",

                            value =
                                "${assignment.startDate} ~ ${assignment.endDate}",
                        )

                        PatientDetailRow(
                            label =
                                "시급",

                            value =
                                assignment
                                    .hourlyRate
                                    .toPatientRateText(),
                        )

                        if (
                            assignment
                                .caregiverCompletionRequestedAt !=
                            null
                        ) {
                            Text(
                                text =
                                    "간병인이 돌봄 완료 확인을 요청했습니다.",

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .tertiary,

                                fontWeight =
                                    FontWeight.SemiBold,
                            )
                        }
                    }
                    ?: Text(
                        text =
                            "현재 진행 중인 간병인 배정이 없습니다.",

                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,
                    )
            }
        }

        


        item {
            PatientDetailSection(
                title =
                    "기본 정보",

                expanded =
                    isBasicInfoExpanded,

                onExpandedChange = {
                    isExpanded ->

                    isBasicInfoExpanded =
                        isExpanded
                },
            ) {
                PatientDetailRow(
                    "생년월일",
                    patient.birthDate
                        ?: "미등록",
                )

                PatientDetailRow(
                    label =
                        "성별",

                    value =
                        patient
                            .gender
                            .toGuardianPatientGenderLabel(),
                )

                PatientDetailRow(
                    "보호자와 관계",
                    patient.relation
                        ?: "미등록",
                )

                PatientDetailRow(
                    "연락처",
                    patient.phone
                        ?: "미등록",
                )

                PatientDetailRow(
                    "진단",
                    patient.diagnosis
                        ?: "미등록",
                )

                PatientDetailRow(
                    label =
                        "인지 상태",

                    value =
                        patient
                            .cognitiveStatus
                            .toGuardianPatientCognitiveStatusLabel(),
                )

                PatientDetailRow(
                    label =
                        "거동 상태",

                    value =
                        patient
                            .mobilityStatus
                            .toGuardianPatientMobilityStatusLabel(),
                )

                PatientDetailRow(
                    "주소",
                    patient.address
                        ?: "미등록",
                )

                PatientDetailRow(
                    "메모",
                    patient.memo
                        ?: "없음",
                )
            }
        }

        item {
            PatientDetailSection(
                title =
                    "설문 정보",

                expanded =
                    isSurveyInfoExpanded,

                onExpandedChange = {
                    isExpanded ->

                    isSurveyInfoExpanded =
                        isExpanded
                },
            ) {
                val survey =
                    uiState.survey

                if (
                    survey ==
                    null
                ) {
                    Text(
                        text =
                            "아직 작성된 설문이 없습니다.",

                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,
                    )
                } else {
                    PatientDetailRow(
                        label =
                            "설문 상태",

                        value =
                            survey.response
                                .status
                                .toSurveyStatusLabel(),
                    )

                    PatientDetailRow(
                        label =
                            "제출일",

                        value =
                            survey.response
                                .submittedAt
                                ?.substringBefore(
                                    "T",
                                )
                                ?: "미제출",
                    )

                    PatientDetailRow(
                        label =
                            "응답 항목",

                        value =
                            "${survey.response.answers.size}개",
                    )

                    PatientDetailRow(
                        label =
                            "수정 가능",

                        value =
                            if (
                                survey.canEdit
                            ) {
                                "가능"
                            } else {
                                "불가"
                            },
                    )
                }

                OutlinedButton(
                    onClick =
                        detailViewModel::
                            openSurvey,

                    shape =
                        RoundedCornerShape(
                            12.dp,
                        ),
                ) {
                    Text(
                        text =
                            if (
                                uiState.survey ==
                                null
                            ) {
                                "설문 작성"
                            } else {
                                "상세보기"
                            },

                        fontWeight =
                            FontWeight.SemiBold,
                    )
                }
            }
        }

        item {
            PatientDetailSection(
                title =
                    "배정 이력",

                expanded =
                    isAssignmentHistoryExpanded,

                onExpandedChange = {
                    isExpanded ->

                    isAssignmentHistoryExpanded =
                        isExpanded
                },
            ) {
                if (
                    uiState.assignments
                        .isEmpty()
                ) {
                    Text(
                        text =
                            "배정 요청 이력이 없습니다.",

                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,
                    )
                } else {
                    uiState.assignments
                        .forEach {
                            assignment ->

                            PatientAssignmentHistoryCard(
                                assignment =
                                    assignment,
                            )
                        }
                }
            }
        }
    }  

        

    if (
        uiState.isSurveyDialogOpen
    ) {
        GuardianSurveyDialog(
            patientId =
                patient.id,

            patientName =
                patient.name,

            patientRepository =
                patientRepository,

            surveyRepository =
                surveyRepository,

            onDismiss =
                detailViewModel::
                    closeSurvey,
        )
    }

    if (
        uiState.isEditDialogOpen
    ) {
        GuardianPatientCreateDialog(
            form =
                uiState.editForm,

            isSaving =
                uiState.isUpdating,

            errorMessage =
                uiState.editErrorMessage,

            onFormChange =
                detailViewModel::
                    updateEditForm,

            onConfirm =
                detailViewModel::
                    updatePatient,

            onDismiss =
                detailViewModel::
                    closeEditDialog,

            title =
                "환자 정보 수정",

            description =
                "변경할 환자 정보를 수정한 뒤 저장해 주세요.",

            confirmLabel =
                "수정",
        )
    }

    if (
        uiState.isDeleteDialogOpen
    ) {
        AlertDialog(
            onDismissRequest = {
                if (
                    !uiState.isDeleting
                ) {
                    detailViewModel
                        .cancelDeletePatient()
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
                        "환자 삭제",

                    fontWeight =
                        FontWeight.Bold,
                )
            },

            text = {
                Column(
                    verticalArrangement =
                        Arrangement.spacedBy(
                            10.dp,
                        ),
                ) {
                    Text(
                        text =
                            "${patient.name} 환자를 삭제하시겠습니까?",
                    )

                    Text(
                        text =
                            "삭제한 환자 정보는 되돌릴 수 없습니다.",

                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,
                    )

                    uiState.deleteErrorMessage
                        ?.let {
                            message ->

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
            },

            confirmButton = {
                CareDialogActions(
                    primaryLabel =
                        "삭제",

                    onPrimaryClick =
                        detailViewModel::
                            confirmDeletePatient,

                    secondaryLabel =
                        "취소",

                    onSecondaryClick =
                        detailViewModel::
                            cancelDeletePatient,

                    primaryEnabled =
                        !uiState.isDeleting,

                    secondaryEnabled =
                        !uiState.isDeleting,

                    isPrimaryLoading =
                        uiState.isDeleting,
                )
            },

            dismissButton = {},
        )
    }
}

@Composable
private fun PatientDetailSection(
    title:
        String,

    expanded:
        Boolean = true,

    onExpandedChange:
        ((Boolean) -> Unit)? = null,

    content:
        @Composable () -> Unit,
) {
    CareOutlinedCard(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier =
                Modifier.padding(
                    18.dp,
                ),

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

                verticalAlignment =
                    Alignment.CenterVertically,
            ) {
                Text(
                    text =
                        title,

                    style =
                        MaterialTheme
                            .typography
                            .titleMedium,

                    fontWeight =
                        FontWeight.Bold,
                )

                if (
                    onExpandedChange !=
                    null
                ) {
                    TextButton(
                        onClick = {
                            onExpandedChange(
                                !expanded,
                            )
                        },
                    ) {
                        Text(
                            text =
                                if (
                                    expanded
                                ) {
                                    "접기"
                                } else {
                                    "펼치기"
                                },
                        )
                    }
                }
            }

            if (
                expanded
            ) {
                HorizontalDivider()

                content()
            }
        }
    }
}

@Composable
private fun PatientDetailRow(
    label:
        String,

    value:
        String,
) {
    Column(
        modifier =
            Modifier.fillMaxWidth(),

        verticalArrangement =
            Arrangement.spacedBy(
                3.dp,
            ),
    ) {
        Text(
            text =
                label,

            style =
                MaterialTheme
                    .typography
                    .labelMedium,

            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )

        Text(
            text =
                value,

            fontWeight =
                FontWeight.Medium,
        )
    }
}

@Composable
private fun PatientDetailStatusRow(
    label:
        String,

    value:
        String,
) {
    Column(
        modifier =
            Modifier.fillMaxWidth(),

        verticalArrangement =
            Arrangement.spacedBy(
                3.dp,
            ),
    ) {
        Text(
            text =
                label,

            style =
                MaterialTheme
                    .typography
                    .labelMedium,

            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )

        Text(
            text =
                value,

            color =
                MaterialTheme
                    .colorScheme
                    .primary,

            fontWeight =
                FontWeight.SemiBold,
        )
    }
}

@Composable
private fun PatientAssignmentHistoryCard(
    assignment:
        GuardianCaregiverAssignment,
) {
    CareOutlinedCard(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier =
                Modifier.padding(
                    16.dp,
                ),

            verticalArrangement =
                Arrangement.spacedBy(
                    6.dp,
                ),
        ) {
            Row(
                modifier =
                    Modifier.fillMaxWidth(),

                horizontalArrangement =
                    Arrangement.SpaceBetween,
            ) {
                Text(
                    text =
                        assignment
                            .caregiverName,

                    fontWeight =
                        FontWeight.Bold,
                )

                GuardianPatientStatusBadge(
                    status =
                        assignment.status,

                    labelOverride =
                        if (
                            assignment.status ==
                                "ACTIVE" &&
                            assignment
                                .caregiverCompletionRequestedAt !=
                                null
                        ) {
                            "완료 확인 대기"
                        } else {
                            null
                        },
                )
            }

            Text(
    text =
        "시급: ${
            assignment
                .hourlyRate
                ?.toDoubleOrNull()
                ?.takeIf {
                    it > 0.0
                }
                ?.let {
                    amount ->

                    "${
                        NumberFormat
                            .getNumberInstance(
                                Locale.KOREA,
                            )
                            .format(
                                amount,
                            )
                    }원"
                }
                ?: "-"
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
        "배정 기간: ${assignment.startDate} ~ ${assignment.endDate}",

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
        "완료일: ${
            assignment
                .completedAt
                ?.substringBefore(
                    "T",
                )
                ?.takeIf {
                    it.isNotBlank()
                }
                ?: "-"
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
        "메모: ${
            assignment
                .memo
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                }
                ?: "-"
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

        "DRAFT" ->
            "작성 중"

        else ->
            this
    }
}

private fun String?
    .toPatientDetailAgeText():
    String {

    val birthDate =
        this
            ?.trim()
            ?.takeIf {
                it.isNotBlank()
            }
            ?.let {
                value ->

                runCatching {
                    LocalDate.parse(
                        value,
                    )
                }
                    .getOrNull()
            }
            ?: return "나이 미등록"

    val today =
        LocalDate.now()

    if (
        birthDate.isAfter(
            today,
        )
    ) {
        return "나이 미등록"
    }

    val age =
        Period
            .between(
                birthDate,
                today,
            )
            .years

    return "${age}세"
}

private fun String?.toPatientRateText():
    String {

    val amount =
        this
            ?.toDoubleOrNull()
            ?.takeIf {
                it >
                    0.0
            }
            ?: return "시급 미입력"

    return "${
        NumberFormat
            .getNumberInstance(
                Locale.KOREA,
            )
            .format(
                amount,
            )
    }원"
}