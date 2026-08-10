package com.domandev.kscp.feature.guardianpatient

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.repository.GuardianPatient
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import com.domandev.kscp.feature.guardiansurvey.GuardianSurveyDialog

@Composable
fun GuardianPatientsScreen(
    patientRepository:
        GuardianPatientRepository,
    surveyRepository:
        GuardianSurveyRepository,
    modifier: Modifier = Modifier,
) {
    val viewModel:
        GuardianPatientsViewModel =
        viewModel(
            factory =
                GuardianPatientsViewModel
                    .Factory(
                        patientRepository,
                    ),
        )

    val uiState =
        viewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    GuardianPatientsContent(
        uiState = uiState,
        onRetry =
            viewModel::loadPatients,
        onPatientClick =
            viewModel::openPatientDetail,
        onCreateClick =
            viewModel::openCreateDialog,
        modifier = modifier,
    )

    if (uiState.isCreateDialogOpen) {
        GuardianPatientCreateDialog(
            form =
                uiState.createForm,
            isSaving =
                uiState.isCreating,
            errorMessage =
                uiState.createErrorMessage,
            onFormChange =
                viewModel::updateCreateForm,
            onConfirm =
                viewModel::createPatient,
            onDismiss =
                viewModel::closeCreateDialog,

            showDraftActions =
                true,

            isDraftLoading =
                uiState.isDraftLoading,

            isDraftSaving =
                uiState.isDraftSaving,

            isDraftDeleting =
                uiState.isDraftDeleting,

            hasDraft =
                uiState.hasRegistrationDraft,

            draftStatusMessage =
                uiState.draftStatusMessage,

            onSaveDraft =
                viewModel::
                    saveRegistrationDraft,

            onDeleteDraft =
                viewModel::
                    deleteRegistrationDraft,
        )
    }

    if (uiState.isEditDialogOpen) {
        GuardianPatientCreateDialog(
            form =
                uiState.editForm,
            isSaving =
                uiState.isUpdating,
            errorMessage =
                uiState.editErrorMessage,
            onFormChange =
                viewModel::updateEditForm,
            onConfirm =
                viewModel::updatePatient,
            onDismiss =
                viewModel::closeEditDialog,
            title =
                "환자 정보 수정",
            description =
                "변경할 환자 정보를 수정한 뒤 저장해 주세요.",
            confirmLabel =
                "수정",
        )
    }

    if (uiState.isDetailLoading) {
        AlertDialog(
            onDismissRequest = {},
            confirmButton = {},
            title = {
                Text(
                    text = "환자 정보",
                )
            },
            text = {
                Row(
                    modifier =
                        Modifier.fillMaxWidth(),
                    horizontalArrangement =
                        Arrangement.Center,
                ) {
                    CircularProgressIndicator()
                }
            },
        )
    }

    uiState.selectedPatient
        ?.let {
            patient ->

            GuardianPatientDetailDialog(
                patient = patient,
                onSurvey = {
                    viewModel.openSurvey(
                        patient,
                    )
                },
                onEdit = {
                    viewModel
                        .openEditDialog(
                            patient,
                        )
                },
                onDelete = {
                    viewModel
                        .requestDeletePatient(
                            patient,
                        )
                },
                onDismiss =
                    viewModel::
                        closePatientDetail,
            )
        }

    uiState.surveyTarget
        ?.let {
            patient ->

            GuardianSurveyDialog(
                patientId =
                    patient.id,
                patientName =
                    patient.name,
                surveyRepository =
                    surveyRepository,
                onDismiss =
                    viewModel::
                        closeSurvey,
            )
        }

    uiState.deleteTarget
        ?.let {
            patient ->

            AlertDialog(
                onDismissRequest = {
                    if (!uiState.isDeleting) {
                        viewModel
                            .cancelDeletePatient()
                    }
                },
                title = {
                    Text(
                        text =
                            "환자 삭제",
                    )
                },
                text = {
                    Column(
                        verticalArrangement =
                            Arrangement.spacedBy(
                                12.dp,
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

                        uiState
                            .deleteErrorMessage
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
                    Button(
                        onClick =
                            viewModel::
                                confirmDeletePatient,
                        enabled =
                            !uiState.isDeleting,
                    ) {
                        if (
                            uiState.isDeleting
                        ) {
                            CircularProgressIndicator()
                        } else {
                            Text("삭제")
                        }
                    }
                },
                dismissButton = {
                    TextButton(
                        onClick =
                            viewModel::
                                cancelDeletePatient,
                        enabled =
                            !uiState.isDeleting,
                    ) {
                        Text("취소")
                    }
                },
            )
        }

    if (
        uiState.detailErrorMessage
        != null
    ) {
        AlertDialog(
            onDismissRequest =
                viewModel::
                    clearDetailError,
            title = {
                Text(
                    text =
                        "환자 정보 조회 실패",
                )
            },
            text = {
                Text(
                    text =
                        uiState
                            .detailErrorMessage,
                )
            },
            confirmButton = {
                TextButton(
                    onClick =
                        viewModel::
                            clearDetailError,
                ) {
                    Text("확인")
                }
            },
        )
    }
}

@Composable
private fun GuardianPatientsContent(
    uiState:
        GuardianPatientsUiState,
    onRetry: () -> Unit,
    onPatientClick:
        (String) -> Unit,
    onCreateClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    when {
        uiState.isLoading &&
            !uiState.hasLoaded -> {

            Column(
                modifier =
                    modifier
                        .fillMaxSize(),
                horizontalAlignment =
                    Alignment.CenterHorizontally,
                verticalArrangement =
                    Arrangement.Center,
            ) {
                CircularProgressIndicator()

                Spacer(
                    modifier =
                        Modifier.height(
                            12.dp,
                        ),
                )

                Text(
                    text =
                        "환자 정보를 불러오는 중입니다.",
                )
            }
        }

        uiState.errorMessage != null &&
            uiState.patients.isEmpty() -> {

            Column(
                modifier =
                    modifier
                        .fillMaxSize()
                        .padding(24.dp),
                horizontalAlignment =
                    Alignment.CenterHorizontally,
                verticalArrangement =
                    Arrangement.Center,
            ) {
                Text(
                    text =
                        uiState.errorMessage,
                    color =
                        MaterialTheme
                            .colorScheme
                            .error,
                )

                Spacer(
                    modifier =
                        Modifier.height(
                            16.dp,
                        ),
                )

                OutlinedButton(
                    onClick = onRetry,
                ) {
                    Text("다시 시도")
                }
            }
        }

        uiState.patients.isEmpty() -> {
            Column(
                modifier =
                    modifier
                        .fillMaxSize()
                        .padding(24.dp),
                horizontalAlignment =
                    Alignment.CenterHorizontally,
                verticalArrangement =
                    Arrangement.Center,
            ) {
                Text(
                    text =
                        "등록된 환자가 없습니다.",
                    style =
                        MaterialTheme
                            .typography
                            .titleMedium,
                    fontWeight =
                        FontWeight.SemiBold,
                )

                Spacer(
                    modifier =
                        Modifier.height(
                            8.dp,
                        ),
                )

                Text(
                    text =
                        "돌봄 서비스를 이용할 환자를 먼저 등록해 주세요.",
                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,
                )

                Spacer(
                    modifier =
                        Modifier.height(
                            20.dp,
                        ),
                )

                Button(
                    onClick =
                        onCreateClick,
                ) {
                    Text("환자 등록")
                }
            }
        }

        else -> {
            LazyColumn(
                modifier =
                    modifier
                        .fillMaxSize()
                        .padding(
                            horizontal = 16.dp,
                        ),
                verticalArrangement =
                    Arrangement.spacedBy(
                        12.dp,
                    ),
            ) {
                item {
                    Spacer(
                        modifier =
                            Modifier.height(
                                4.dp,
                            ),
                    )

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
                                Modifier.weight(1f),
                        ) {
                            Text(
                                text =
                                    "등록 환자 ${uiState.patients.size}명",
                                style =
                                    MaterialTheme
                                        .typography
                                        .titleMedium,
                                fontWeight =
                                    FontWeight.Bold,
                            )

                            Text(
                                text =
                                    "환자를 선택하면 상세 정보를 확인할 수 있습니다.",
                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .onSurfaceVariant,
                            )
                        }

                        Button(
                            onClick =
                                onCreateClick,
                        ) {
                            Text("환자 등록")
                        }
                    }

                    uiState.successMessage
                        ?.let {
                            message ->

                            Spacer(
                                modifier =
                                    Modifier.height(
                                        8.dp,
                                    ),
                            )

                            Text(
                                text = message,
                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .primary,
                            )
                        }
                }

                items(
                    items =
                        uiState.patients,
                    key = {
                        it.id
                    },
                ) {
                    patient ->

                    GuardianPatientCard(
                        patient = patient,
                        onDetailClick = {
                            onPatientClick(
                                patient.id,
                            )
                        },
                    )
                }

                item {
                    Spacer(
                        modifier =
                            Modifier.height(
                                20.dp,
                            ),
                    )
                }
            }
        }
    }
}

@Composable
private fun GuardianPatientCard(
    patient: GuardianPatient,
    onDetailClick: () -> Unit,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier =
                Modifier.padding(18.dp),
        ) {
            Row(
                modifier =
                    Modifier.fillMaxWidth(),
                horizontalArrangement =
                    Arrangement.SpaceBetween,
                verticalAlignment =
                    Alignment.CenterVertically,
            ) {
                Column {
                    Text(
                        text =
                            patient.name,
                        style =
                            MaterialTheme
                                .typography
                                .titleMedium,
                        fontWeight =
                            FontWeight.Bold,
                    )

                    Text(
                        text =
                            patient.relation
                                ?.takeIf {
                                    it.isNotBlank()
                                }
                                ?: "관계 정보 없음",
                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,
                    )
                }

                Text(
                    text =
                        patient
                            .careStatus
                            .toCareStatusLabel(),
                    style =
                        MaterialTheme
                            .typography
                            .labelLarge,
                    color =
                        MaterialTheme
                            .colorScheme
                            .primary,
                )
            }

            Spacer(
                modifier =
                    Modifier.height(
                        12.dp,
                    ),
            )

            PatientSummaryRow(
                label = "생년월일",
                value =
                    patient.birthDate
                        ?: "미등록",
            )

            PatientSummaryRow(
                label = "성별",
                value =
                    patient.gender
                        ?: "미등록",
            )

            PatientSummaryRow(
                label = "진단",
                value =
                    patient.diagnosis
                        ?: "미등록",
            )

            Spacer(
                modifier =
                    Modifier.height(
                        14.dp,
                    ),
            )

            Button(
                onClick =
                    onDetailClick,
                modifier =
                    Modifier.fillMaxWidth(),
            ) {
                Text("상세 보기")
            }
        }
    }
}

@Composable
private fun GuardianPatientDetailDialog(
    patient: GuardianPatient,
    onSurvey: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
    onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest =
            onDismiss,
        title = {
            Text(
                text =
                    "${patient.name} 환자 정보",
            )
        },
        text = {
            LazyColumn(
                verticalArrangement =
                    Arrangement.spacedBy(
                        8.dp,
                    ),
            ) {
                item {
                    DetailRow(
                        label = "돌봄 상태",
                        value =
                            patient
                                .careStatus
                                .toCareStatusLabel(),
                    )

                    HorizontalDivider(
                        modifier =
                            Modifier.padding(
                                vertical = 8.dp,
                            ),
                    )

                    DetailRow(
                        label = "생년월일",
                        value =
                            patient.birthDate
                                ?: "미등록",
                    )

                    DetailRow(
                        label = "성별",
                        value =
                            patient.gender
                                ?: "미등록",
                    )

                    DetailRow(
                        label = "관계",
                        value =
                            patient.relation
                                ?: "미등록",
                    )

                    DetailRow(
                        label = "연락처",
                        value =
                            patient.phone
                                ?: "미등록",
                    )

                    DetailRow(
                        label = "진단",
                        value =
                            patient.diagnosis
                                ?: "미등록",
                    )

                    DetailRow(
                        label = "인지 상태",
                        value =
                            patient
                                .cognitiveStatus
                                ?: "미등록",
                    )

                    DetailRow(
                        label = "거동 상태",
                        value =
                            patient
                                .mobilityStatus
                                ?: "미등록",
                    )

                    DetailRow(
                        label = "주소",
                        value =
                            patient.address
                                ?: "미등록",
                    )

                    DetailRow(
                        label = "메모",
                        value =
                            patient.memo
                                ?: "없음",
                    )
                }
            }
        },
        confirmButton = {
            Row {
                TextButton(
                    onClick =
                        onSurvey,
                ) {
                    Text("설문 정보")
                }

                TextButton(
                    onClick =
                        onEdit,
                ) {
                    Text("수정")
                }
            }
        },
        dismissButton = {
            Row {
                TextButton(
                    onClick =
                        onDelete,
                ) {
                    Text(
                        text = "삭제",
                        color =
                            MaterialTheme
                                .colorScheme
                                .error,
                    )
                }

                TextButton(
                    onClick =
                        onDismiss,
                ) {
                    Text("닫기")
                }
            }
        },
    )
}

@Composable
private fun PatientSummaryRow(
    label: String,
    value: String,
) {
    Row(
        modifier =
            Modifier.fillMaxWidth(),
        horizontalArrangement =
            Arrangement.SpaceBetween,
    ) {
        Text(
            text = label,
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )

        Text(
            text = value,
            fontWeight =
                FontWeight.Medium,
        )
    }
}

@Composable
private fun DetailRow(
    label: String,
    value: String,
) {
    Column(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Text(
            text = label,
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
            text = value,
            style =
                MaterialTheme
                    .typography
                    .bodyLarge,
        )
    }
}

private fun String
    .toCareStatusLabel():
    String {
    return when (this) {
        "REGISTERED" ->
            "등록 완료"

        "MATCHING" ->
            "간병인 매칭 중"

        "MATCHED" ->
            "매칭 완료"

        "ASSIGNED" ->
            "간병인 배정"

        "ACTIVE" ->
            "돌봄 진행 중"

        else ->
            this
    }
}