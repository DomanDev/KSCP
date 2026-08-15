package com.domandev.kscp.feature.record

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverCareRecordRepository
import com.domandev.kscp.data.repository.CaregiverPatientRepository
import java.time.format.DateTimeFormatter
import java.util.Locale

private val checklistDateFormatter =
    DateTimeFormatter.ofPattern(
        "yyyy년 M월 d일 EEEE",
        Locale.KOREAN,
    )

@Composable
fun CaregiverChecklistScreen(
    assignmentRepository:
        CaregiverAssignmentRepository,

    patientRepository:
        CaregiverPatientRepository,

    careRecordRepository:
        CaregiverCareRecordRepository,

    preselectedAssignmentId:
        String? = null,

    modifier:
        Modifier = Modifier,
) {
    val checklistViewModel:
        CaregiverChecklistViewModel =
        viewModel(
            factory =
                CaregiverChecklistViewModel
                    .Factory(
                        assignmentRepository =
                            assignmentRepository,
                        patientRepository =
                            patientRepository,
                        careRecordRepository =
                            careRecordRepository,
                    ),
        )

    val uiState =
        checklistViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    LaunchedEffect(
        preselectedAssignmentId,
        uiState.hasLoaded,
        uiState.patients,
    ) {
        val assignmentId =
            preselectedAssignmentId
                ?: return@LaunchedEffect

        /*
        * 환자 목록 로딩이 완료된 뒤
        * 전달받은 assignment가 실제 목록에
        * 존재할 때만 자동 선택한다.
        */
        if (
            uiState.hasLoaded &&
            uiState.patients.any {
                it.assignmentId ==
                    assignmentId
            } &&
            uiState.selectedAssignmentId !=
            assignmentId
        ) {
            checklistViewModel
                .selectPatient(
                    assignmentId,
                )
        }
    }

    LazyColumn(
        modifier =
            modifier.fillMaxSize(),
        contentPadding =
            PaddingValues(
                horizontal = 18.dp,
                vertical = 18.dp,
            ),
        verticalArrangement =
            Arrangement.spacedBy(
                12.dp,
            ),
    ) {
        item {
            Text(
                text =
                    "오늘의 돌봄 체크리스트",
                style =
                    MaterialTheme
                        .typography
                        .titleLarge,
                fontWeight =
                    FontWeight.Bold,
            )

            Spacer(
                modifier =
                    Modifier.height(
                        5.dp,
                    ),
            )

            Text(
                text =
                    uiState.careDate
                        .format(
                            checklistDateFormatter,
                        ),
                color =
                    MaterialTheme
                        .colorScheme
                        .onSurfaceVariant,
            )
        }

        when {
            uiState.isLoading &&
                !uiState.hasLoaded -> {
                item {
                    LoadingChecklistCard()
                }
            }

            uiState.errorMessage != null -> {
                item {
                    ChecklistErrorCard(
                        message =
                            uiState
                                .errorMessage,
                        onRetry =
                            checklistViewModel::
                                loadPatients,
                    )
                }
            }

            uiState.patients.isEmpty() -> {
                item {
                    ChecklistMessageCard(
                        message =
                            "현재 수락 완료 또는 돌봄 진행 중인 담당 환자가 없습니다.",
                    )
                }
            }

            else -> {
                item {
                    PatientSelectionCard(
                        patients =
                            uiState.patients,
                        selectedPatient =
                            uiState
                                .selectedPatient,
                        onSelect =
                            checklistViewModel::
                                selectPatient,
                    )
                }

                if (
                    uiState
                        .missingScheduleCount >
                    0
                ) {
                    item {
                        Surface(
                            modifier =
                                Modifier
                                    .fillMaxWidth(),
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .secondaryContainer,
                            shape =
                                MaterialTheme
                                    .shapes
                                    .medium,
                        ) {
                            Text(
                                text =
                                    "담당 환자 ${uiState.missingScheduleCount}명의 승인 일정을 불러오지 못했습니다.",
                                modifier =
                                    Modifier.padding(
                                        14.dp,
                                    ),
                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .onSecondaryContainer,
                            )
                        }
                    }
                }

                uiState.selectedPatient
                    ?.let {
                        patient ->

                        item {
                            ChecklistSummaryCard(
                                patient =
                                    patient,
                                completedCount =
                                    uiState
                                        .completedCount,
                                itemCount =
                                    uiState
                                        .itemCount,
                                completionRate =
                                    uiState
                                        .completionRate,
                                isLoading =
                                    uiState
                                        .isChecklistLoading,
                                hasUnsavedChanges =
                                    uiState
                                        .hasUnsavedChanges,
                            )
                        }

                        if (
                            !patient.canEdit
                        ) {
                            item {
                                ChecklistMessageCard(
                                    message =
                                        if (
                                            patient
                                                .isCompletionLocked
                                        ) {
                                            "돌봄 완료를 보호자에게 요청했습니다. 기존 체크 상태는 확인할 수 있지만 더 이상 수정하거나 저장할 수 없습니다."
                                        } else {
                                            "이 환자는 배정 수락 상태입니다. 돌봄을 시작한 뒤 체크리스트를 저장할 수 있습니다."
                                        },
                                )
                            }
                        }

                        if (
                            patient.items
                                .isEmpty()
                        ) {
                            item {
                                ChecklistMessageCard(
                                    message =
                                        "오늘 등록된 케어 항목이 없습니다.",
                                )
                            }
                        } else {
                            items(
                                items =
                                    patient.items,
                                key = {
                                    it.id
                                },
                            ) {
                                checklistItem ->

                                ChecklistItemCard(
                                    item =
                                        checklistItem,
                                    checked =
                                        uiState
                                            .checkedItemIds
                                            .contains(
                                                checklistItem
                                                    .id,
                                            ),
                                    enabled =
                                        patient.canEdit &&
                                            !uiState
                                                .isChecklistLoading &&
                                            !uiState
                                                .isSaving,
                                    onToggle = {
                                        checklistViewModel
                                            .toggleItem(
                                                checklistItem
                                                    .id,
                                            )
                                    },
                                )
                            }
                        }

                        uiState.saveMessage
                            ?.let {
                                message ->

                                item {
                                    Surface(
                                        modifier =
                                            Modifier
                                                .fillMaxWidth(),
                                        color =
                                            MaterialTheme
                                                .colorScheme
                                                .primaryContainer,
                                        shape =
                                            MaterialTheme
                                                .shapes
                                                .medium,
                                    ) {
                                        Text(
                                            text =
                                                message,
                                            modifier =
                                                Modifier.padding(
                                                    14.dp,
                                                ),
                                            color =
                                                MaterialTheme
                                                    .colorScheme
                                                    .onPrimaryContainer,
                                        )
                                    }
                                }
                            }

                        uiState.saveErrorMessage
                            ?.let {
                                message ->

                                item {
                                    Surface(
                                        modifier =
                                            Modifier
                                                .fillMaxWidth(),
                                        color =
                                            MaterialTheme
                                                .colorScheme
                                                .errorContainer,
                                        shape =
                                            MaterialTheme
                                                .shapes
                                                .medium,
                                    ) {
                                        Text(
                                            text =
                                                message,
                                            modifier =
                                                Modifier.padding(
                                                    14.dp,
                                                ),
                                            color =
                                                MaterialTheme
                                                    .colorScheme
                                                    .onErrorContainer,
                                        )
                                    }
                                }
                            }

                        item {
                            Button(
                                onClick =
                                    checklistViewModel::
                                        saveChecklist,
                                modifier =
                                    Modifier
                                        .fillMaxWidth(),
                                enabled =
                                    patient.canEdit &&
                                        patient.items
                                            .isNotEmpty() &&
                                        uiState
                                            .hasUnsavedChanges &&
                                        !uiState
                                            .isSaving &&
                                        !uiState
                                            .isChecklistLoading,
                            ) {
                                if (
                                    uiState.isSaving
                                ) {
                                    CircularProgressIndicator()

                                    Text(
                                        text =
                                            "저장 중",
                                        modifier =
                                            Modifier.padding(
                                                start =
                                                    10.dp,
                                            ),
                                    )
                                } else {
                                    Text(
                                        "체크리스트 저장",
                                    )
                                }
                            }
                        }
                    }
            }
        }
    }
}

@Composable
private fun PatientSelectionCard(
    patients:
        List<
            CaregiverChecklistPatient
        >,
    selectedPatient:
        CaregiverChecklistPatient?,
    onSelect:
        (String) -> Unit,
) {
    var isExpanded by
        remember {
            mutableStateOf(false)
        }

    Card(
        modifier =
            Modifier.fillMaxWidth(),
        colors =
            CardDefaults.cardColors(
                containerColor =
                    MaterialTheme
                        .colorScheme
                        .surface,
            ),
        border =
            BorderStroke(
                width = 1.dp,
                color =
                    MaterialTheme
                        .colorScheme
                        .outlineVariant,
            ),
    ) {
        Column(
            modifier =
                Modifier.padding(
                    16.dp,
                ),
        ) {
            Text(
                text = "담당 환자 선택",
                fontWeight =
                    FontWeight.Bold,
            )

            Spacer(
                modifier =
                    Modifier.height(
                        10.dp,
                    ),
            )

            Box(
                modifier =
                    Modifier.fillMaxWidth(),
            ) {
                OutlinedButton(
                    onClick = {
                        isExpanded = true
                    },
                    modifier =
                        Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text =
                            selectedPatient
                                ?.patientSelectionLabel
                                ?: "환자를 선택해 주세요.",
                    )
                }

                DropdownMenu(
                    expanded =
                        isExpanded,
                    onDismissRequest = {
                        isExpanded = false
                    },
                ) {
                    patients.forEach {
                        patient ->

                        DropdownMenuItem(
                            text = {
                                Text(
                                    text =
                                        patient
                                            .patientSelectionLabel,
                                )
                            },
                            onClick = {
                                isExpanded = false

                                onSelect(
                                    patient
                                        .assignmentId,
                                )
                            },
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ChecklistSummaryCard(
    patient:
        CaregiverChecklistPatient,
    completedCount: Int,
    itemCount: Int,
    completionRate: Int,
    isLoading: Boolean,
    hasUnsavedChanges: Boolean,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
        colors =
            CardDefaults.cardColors(
                containerColor =
                    MaterialTheme
                        .colorScheme
                        .surface,
            ),
        border =
            BorderStroke(
                width = 1.dp,
                color =
                    MaterialTheme
                        .colorScheme
                        .outlineVariant,
            ),
    ) {
        Column(
            modifier =
                Modifier.padding(
                    16.dp,
                ),
        ) {
            Text(
                text =
                    patient.patientName,
                style =
                    MaterialTheme
                        .typography
                        .titleMedium,
                fontWeight =
                    FontWeight.Bold,
            )

            Spacer(
                modifier =
                    Modifier.height(
                        6.dp,
                    ),
            )

            Text(
                text =
                    "완료 $completedCount / $itemCount · $completionRate%",
                color =
                    MaterialTheme
                        .colorScheme
                        .primary,
                fontWeight =
                    FontWeight.SemiBold,
            )

            Spacer(
                modifier =
                    Modifier.height(
                        10.dp,
                    ),
            )

            LinearProgressIndicator(
                progress = {
                    completionRate /
                        100f
                },
                modifier =
                    Modifier.fillMaxWidth(),
            )

            if (isLoading) {
                Spacer(
                    modifier =
                        Modifier.height(
                            10.dp,
                        ),
                )

                Text(
                    text =
                        "저장된 체크 상태를 불러오는 중입니다.",
                    style =
                        MaterialTheme
                            .typography
                            .bodySmall,
                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,
                )
            } else if (
                hasUnsavedChanges
            ) {
                Spacer(
                    modifier =
                        Modifier.height(
                            10.dp,
                        ),
                )

                Text(
                    text =
                        "저장하지 않은 변경사항이 있습니다.",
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
}

@Composable
private fun ChecklistItemCard(
    item:
        CaregiverChecklistItem,
    checked: Boolean,
    enabled: Boolean,
    onToggle: () -> Unit,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
        colors =
            CardDefaults.cardColors(
                containerColor =
                    MaterialTheme
                        .colorScheme
                        .surface,
            ),
        border =
            BorderStroke(
                width = 1.dp,
                color =
                    MaterialTheme
                        .colorScheme
                        .outlineVariant,
            ),
    ) {
        Row(
            modifier =
                Modifier.padding(
                    14.dp,
                ),
            verticalAlignment =
                Alignment.Top,
        ) {
            Checkbox(
                checked =
                    checked,
                onCheckedChange = {
                    onToggle()
                },
                enabled =
                    enabled,
            )

            Column(
                modifier =
                    Modifier
                        .padding(
                            start = 8.dp,
                        ),
            ) {
                item.time
                    ?.let {
                        time ->

                        Text(
                            text = time,
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .primary,
                            fontWeight =
                                FontWeight.SemiBold,
                        )

                        Spacer(
                            modifier =
                                Modifier.height(
                                    4.dp,
                                ),
                        )
                    }

                Row(
                    horizontalArrangement =
                        Arrangement.spacedBy(
                            6.dp,
                        ),
                    verticalAlignment =
                        Alignment.CenterVertically,
                ) {
                    Text(
                        text =
                            item.label,
                        style =
                            MaterialTheme
                                .typography
                                .titleSmall,
                        fontWeight =
                            FontWeight.Bold,
                    )

                    if (item.required) {
                        Text(
                            text = "필수",
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .error,
                            style =
                                MaterialTheme
                                    .typography
                                    .labelMedium,
                            fontWeight =
                                FontWeight.Bold,
                        )
                    }
                }

                item.category
                    ?.let {
                        category ->

                        Spacer(
                            modifier =
                                Modifier.height(
                                    4.dp,
                                ),
                        )

                        Text(
                            text =
                                "분류: $category",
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

                item.description
                    ?.let {
                        description ->

                        Spacer(
                            modifier =
                                Modifier.height(
                                    5.dp,
                                ),
                        )

                        Text(
                            text =
                                description,
                        )
                    }

                item.reason
                    ?.let {
                        reason ->

                        Spacer(
                            modifier =
                                Modifier.height(
                                    5.dp,
                                ),
                        )

                        Text(
                            text =
                                "참고: $reason",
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
    }
}

@Composable
private fun LoadingChecklistCard() {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Row(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .padding(
                        vertical = 36.dp,
                        horizontal = 20.dp,
                    ),
            horizontalArrangement =
                Arrangement.Center,
            verticalAlignment =
                Alignment.CenterVertically,
        ) {
            CircularProgressIndicator()

            Text(
                text =
                    "체크리스트를 불러오는 중입니다.",
                modifier =
                    Modifier.padding(
                        start = 12.dp,
                    ),
            )
        }
    }
}

@Composable
private fun ChecklistErrorCard(
    message: String,
    onRetry: () -> Unit,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier =
                Modifier.padding(
                    18.dp,
                ),
        ) {
            Text(
                text = message,
                color =
                    MaterialTheme
                        .colorScheme
                        .error,
            )

            Spacer(
                modifier =
                    Modifier.height(
                        12.dp,
                    ),
            )

            Button(
                onClick =
                    onRetry,
                modifier =
                    Modifier.fillMaxWidth(),
            ) {
                Text("다시 시도")
            }
        }
    }
}

@Composable
private fun ChecklistMessageCard(
    message: String,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Text(
            text = message,
            modifier =
                Modifier.padding(
                    18.dp,
                ),
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )
    }
}