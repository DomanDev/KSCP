package com.domandev.kscp.feature.guardianaiplan

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.AlertDialog
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.Alignment
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.repository.GuardianApprovedAiSchedule
import com.domandev.kscp.data.repository.GuardianDaySchedule
import com.domandev.kscp.data.repository.GuardianEmergencyProtocol
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.data.repository.GuardianScheduleTask
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import com.domandev.kscp.data.repository.GuardianVipPlan
import com.domandev.kscp.ui.components.CareOutlinedCard
import com.domandev.kscp.ui.components.CareDialogActions

private const val RESULT_WARNING =
    "관리자가 최종 검토하고 승인한 비의료 돌봄 계획입니다. " +
        "환자의 상태가 달라지거나 의료적 판단이 필요한 경우 의료진과 상의해 주세요."

@Composable
fun GuardianAiScheduleScreen(
    patientRepository:
        GuardianPatientRepository,

    surveyRepository:
        GuardianSurveyRepository,

    initialPatientId:
        String? = null,

    modifier:
        Modifier =
        Modifier,
) {
    val viewModel:
        GuardianAiScheduleViewModel =
        viewModel(
            factory =
                GuardianAiScheduleViewModel
                    .Factory(
                        patientRepository =
                            patientRepository,

                        surveyRepository =
                            surveyRepository,
                    ),
        )

    val uiState =
        viewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    LaunchedEffect(
        initialPatientId,
        uiState.isLoading,
        uiState.patients,
    ) {
        val targetPatientId =
            initialPatientId
                ?: return@LaunchedEffect

        if (
            uiState.isLoading
        ) {
            return@LaunchedEffect
        }

        val patientExists =
            uiState.patients
                .any {
                    patient ->

                    patient.id ==
                        targetPatientId
                }

        if (
            !patientExists
        ) {
            return@LaunchedEffect
        }

        if (
            uiState.selectedPatientId !=
            targetPatientId
        ) {
            viewModel.selectPatient(
                targetPatientId,
            )
        }
    }

    var isScheduleTypeDialogOpen
        by rememberSaveable {
            mutableStateOf(
                false,
            )
        }

    when {
        uiState.isLoading -> {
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
                        "AI 케어 스케줄 정보를 불러오는 중입니다.",

                    modifier =
                        Modifier.padding(
                            top =
                                16.dp,
                        ),
                )
            }
        }

        uiState.errorMessage !=
            null -> {
            Column(
                modifier =
                    modifier
                        .fillMaxSize()
                        .padding(
                            24.dp,
                        ),

                verticalArrangement =
                    Arrangement.spacedBy(
                        16.dp,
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

                Button(
                    onClick =
                        viewModel::loadData,
                ) {
                    Text(
                        "다시 불러오기",
                    )
                }
            }
        }

        else -> {
            GuardianAiScheduleContent(
                uiState =
                    uiState,

                onPatientSelect =
                    viewModel::selectPatient,

                onScheduleSelect =
                    viewModel::selectSchedule,

                onViewSelect =
                    viewModel::selectView,

                onRequest = {
                    isScheduleTypeDialogOpen =
                        true
                },

                onRefresh =
                    viewModel::refreshStatus,

                modifier =
                    modifier,
            )
        }
    }

    if (
        isScheduleTypeDialogOpen
    ) {
        uiState.selectedPatient
            ?.let {
                patient ->

                AiScheduleTypeRequestDialog(
                    patientName =
                        patient.name,

                    isSubmitting =
                        uiState
                            .isRequesting,

                    onDismiss = {
                        isScheduleTypeDialogOpen =
                            false
                    },

                    onSubmit = {
                        scheduleTypeIds ->

                        isScheduleTypeDialogOpen =
                            false

                        viewModel
                            .requestSchedule(
                                scheduleTypeIds =
                                    scheduleTypeIds,
                            )
                    },
                )
            }
    }

}

@Composable
private fun GuardianAiScheduleContent(
    uiState:
        GuardianAiScheduleUiState,

    onPatientSelect:
        (String) -> Unit,

    onScheduleSelect:
        (String) -> Unit,

    onViewSelect:
        (GuardianAiPlanView) -> Unit,

    onRequest:
        () -> Unit,

    onRefresh:
        () -> Unit,

    modifier:
        Modifier = Modifier,
) {
    LazyColumn(
        modifier =
            modifier
                .fillMaxSize()
                .padding(
                    horizontal =
                        20.dp,

                    vertical =
                        16.dp,
                ),

        verticalArrangement =
            Arrangement.spacedBy(
                16.dp,
            ),
    ) {
        item {
            Text(
                text =
                    "AI 케어 스케줄 생성을 요청하고 관리자가 최종 승인한 돌봄 계획을 환자별로 확인합니다.",

                color =
                    MaterialTheme
                        .colorScheme
                        .onSurfaceVariant,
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
                                .error,
                    )
                }
            }

        uiState.feedbackMessage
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
                    )
                }
            }

        if (
            uiState.patients
                .isEmpty()
        ) {
            item {
                CareOutlinedCard(
                    modifier =
                        Modifier.fillMaxWidth(),
                ) {
                    Column(
                        modifier =
                            Modifier.padding(
                                20.dp,
                            ),
                    ) {
                        Text(
                            text =
                                "등록된 환자가 없습니다.",

                            fontWeight =
                                FontWeight.Bold,
                        )

                        Text(
                            text =
                                "환자를 먼저 등록한 후 AI 케어 스케줄을 요청해 주세요.",

                            modifier =
                                Modifier.padding(
                                    top =
                                        8.dp,
                                ),
                        )
                    }
                }
            }

            return@LazyColumn
        }

        item {
            Text(
                text =
                    "환자 선택",

                fontWeight =
                    FontWeight.Bold,
            )
        }

        item {
            LazyRow(
                horizontalArrangement =
                    Arrangement.spacedBy(
                        8.dp,
                    ),
            ) {
                items(
                    items =
                        uiState.patients,

                    key = {
                        it.id
                    },
                ) {
                    patient ->

                    FilterChip(
                        selected =
                            uiState
                                .selectedPatientId ==
                                patient.id,

                        onClick = {
                            onPatientSelect(
                                patient.id,
                            )
                        },

                        label = {
                            Text(
                                patient.name,
                            )
                        },

                        enabled =
                            !uiState
                                .isRequesting,
                    )
                }
            }
        }

        val patient =
            uiState.selectedPatient

        if (
            patient != null
        ) {
            item {
                CareOutlinedCard(
                    modifier =
                        Modifier.fillMaxWidth(),
                ) {
                    Column(
                        modifier =
                            Modifier.padding(
                                20.dp,
                            ),

                        verticalArrangement =
                            Arrangement.spacedBy(
                                8.dp,
                            ),
                    ) {
                        Text(
                            text =
                                patient.name,

                            style =
                                MaterialTheme
                                    .typography
                                    .titleLarge,

                            fontWeight =
                                FontWeight.Bold,
                        )

                        Text(
                            text =
                                "진단: " +
                                    (
                                        patient
                                            .diagnosis
                                            ?.takeIf {
                                                it.isNotBlank()
                                            }
                                            ?: "미등록"
                                    ),
                        )
                    }
                }
            }

            item {
                AiRequestStatusCard(
                    uiState =
                        uiState,
                )
            }

            item {
                Button(
                    onClick =
                        onRequest,

                    modifier =
                        Modifier
                            .fillMaxWidth(),

                    enabled =
                        uiState
                            .canRequestSchedule,
                ) {
                    if (
                        uiState.isRequesting
                    ) {
                        CircularProgressIndicator()
                    } else {
                        Text(
                            text =
                                when (
                                    uiState
                                        .selectedAiRequest
                                        ?.status
                                        ?.uppercase()
                                ) {
                                    "REJECTED" ->
                                        "AI 케어 스케줄 다시 요청"

                                    "COMPLETED" ->
                                        "새 AI 케어 스케줄 요청"

                                    else ->
                                        "AI 케어 스케줄 생성 요청"
                                },
                        )
                    }
                }
            }

            item {
                OutlinedButton(
                    onClick =
                        onRefresh,

                    modifier =
                        Modifier
                            .fillMaxWidth(),

                    enabled =
                        !uiState
                            .isRefreshing &&
                            !uiState
                                .isRequesting,

                    colors =
                        ButtonDefaults
                            .outlinedButtonColors(
                                containerColor =
                                    Color.White,

                                contentColor =
                                    MaterialTheme
                                        .colorScheme
                                        .onSurface,
                            ),

                    border =
                        BorderStroke(
                            width =
                                1.dp,

                            color =
                                Color(
                                    0xFFEAD7C8,
                                ),
                        ),
                ) {
                    if (
                        uiState.isRefreshing
                    ) {
                        CircularProgressIndicator()
                    } else {
                        Text(
                            "최신 상태 새로고침",
                        )
                    }
                }
            }

            item {
                HorizontalDivider()
            }

            if (
                uiState
                    .selectedPatientSchedules
                    .isEmpty()
            ) {
                item {
                    CareOutlinedCard(
                        modifier =
                            Modifier.fillMaxWidth(),
                    ) {
                        Column(
                            modifier =
                                Modifier.padding(
                                    20.dp,
                                ),
                        ) {
                            Text(
                                text =
                                    "열람할 AI 케어 스케줄이 없습니다.",

                                fontWeight =
                                    FontWeight.Bold,
                            )

                            Text(
                                text =
                                    "${patient.name} 환자의 AI 생성 요청과 관리자 최종 승인이 완료되면 이곳에 표시됩니다.",

                                modifier =
                                    Modifier.padding(
                                        top =
                                            8.dp,
                                    ),

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .onSurfaceVariant,
                            )
                        }
                    }
                }
            } else {
                item {
                    Text(
                        text =
                            "승인된 스케줄 (${uiState.selectedPatientSchedules.size})",

                        fontWeight =
                            FontWeight.Bold,
                    )
                }

                item {
                    LazyRow(
                        horizontalArrangement =
                            Arrangement.spacedBy(
                                8.dp,
                            ),
                    ) {
                        items(
                            items =
                                uiState
                                    .selectedPatientSchedules,

                            key = {
                                it.id
                            },
                        ) {
                            schedule ->

                            FilterChip(
                                selected =
                                    uiState
                                        .selectedSchedule
                                        ?.id ==
                                        schedule.id,

                                onClick = {
                                    onScheduleSelect(
                                        schedule.id,
                                    )
                                },

                                label = {
                                    Text(
                                        schedule
                                            .versionLabel,
                                    )
                                },
                            )
                        }
                    }
                }

                val schedule =
                    uiState
                        .selectedSchedule

                if (
                    schedule != null
                ) {
                    item {
                        ApprovedScheduleHeader(
                            schedule =
                                schedule,
                        )
                    }

                    item {
                        CareOutlinedCard(
                            modifier =
                                Modifier.fillMaxWidth(),
                        ) {
                            Text(
                                text =
                                    RESULT_WARNING,

                                modifier =
                                    Modifier.padding(
                                        16.dp,
                                    ),

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .onSurfaceVariant,
                            )
                        }
                    }

                    item {
                        Row(
                            horizontalArrangement =
                                Arrangement.spacedBy(
                                    8.dp,
                                ),
                        ) {
                            FilterChip(
                                selected =
                                    uiState
                                        .selectedView ==
                                        GuardianAiPlanView
                                            .VIP,

                                onClick = {
                                    onViewSelect(
                                        GuardianAiPlanView
                                            .VIP,
                                    )
                                },

                                label = {
                                    Text(
                                        "VIP 돌봄 계획",
                                    )
                                },
                            )

                            FilterChip(
                                selected =
                                    uiState
                                        .selectedView ==
                                        GuardianAiPlanView
                                            .WEEKLY,

                                onClick = {
                                    onViewSelect(
                                        GuardianAiPlanView
                                            .WEEKLY,
                                    )
                                },

                                label = {
                                    Text(
                                        "주간 상세 스케줄",
                                    )
                                },
                            )
                        }
                    }

                    item {
                        when (
                            uiState.selectedView
                        ) {
                            GuardianAiPlanView
                                .VIP -> {
                                GuardianVipPlanContent(
                                    plan =
                                        schedule.vipPlan,
                                )
                            }

                            GuardianAiPlanView
                                .WEEKLY -> {
                                GuardianWeeklyScheduleContent(
                                    schedule =
                                        schedule,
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
private fun AiScheduleTypeRequestDialog(
    patientName:
        String,

    isSubmitting:
        Boolean,

    onDismiss:
        () -> Unit,

    onSubmit:
        (List<String>) -> Unit,
) {
    var selectedTypeIds
        by remember(
            patientName,
        ) {
            mutableStateOf(
                listOf(
                    GUARDIAN_AI_BASE_SCHEDULE_TYPE_ID,
                ),
            )
        }

    val selectedOptions =
        guardianAiScheduleTypeOptions
            .filter {
                option ->

                option.id in
                    selectedTypeIds
            }

    AlertDialog(
        onDismissRequest = {
            if (
                !isSubmitting
            ) {
                onDismiss()
            }
        },

        containerColor =
            Color.White,

        tonalElevation =
            0.dp,

        title = {
            Column(
                verticalArrangement =
                    Arrangement.spacedBy(
                        6.dp,
                    ),
            ) {
                Text(
                    text =
                        "AI SCHEDULE REQUEST",

                    style =
                        MaterialTheme
                            .typography
                            .labelSmall,

                    color =
                        Color(
                            0xFF059669,
                        ),

                    fontWeight =
                        FontWeight.Bold,
                )

                Text(
                    text =
                        "AI 케어 스케줄 유형 선택",

                    style =
                        MaterialTheme
                            .typography
                            .titleLarge,

                    fontWeight =
                        FontWeight.Bold,
                )
            }
        },

        text = {
            LazyColumn(
                modifier =
                    Modifier
                        .fillMaxWidth()
                        .heightIn(
                            max =
                                600.dp,
                        ),

                verticalArrangement =
                    Arrangement.spacedBy(
                        14.dp,
                    ),
            ) {
                item {
                    Text(
                        text =
                            "${patientName} 환자에게는 기본 돌봄형이 항상 적용됩니다. " +
                            "필요에 따라 인지·정서 안정형과 기능 회복·활동 유지형을 " +
                            "추가로 선택할 수 있습니다.",

                        style =
                            MaterialTheme
                                .typography
                                .bodyMedium,

                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,
                    )
                }

                items(
                    items =
                        guardianAiScheduleTypeOptions,

                    key = {
                        it.id
                    },
                ) {
                    option ->

                    val isSelected =
                        option.id in
                            selectedTypeIds

                    val isRequired =
                        option.id ==
                            GUARDIAN_AI_BASE_SCHEDULE_TYPE_ID

                    Surface(
                        modifier =
                            Modifier
                                .fillMaxWidth()
                                .clickable(
                                    enabled =
                                        !isSubmitting &&
                                            !isRequired,
                                ) {
                                    selectedTypeIds =
                                        if (
                                            isSelected
                                        ) {
                                            selectedTypeIds -
                                                option.id
                                        } else {
                                            selectedTypeIds +
                                                option.id
                                        }
                                },

                        color =
                            if (
                                isSelected
                            ) {
                                Color(
                                    0xFFECFDF5,
                                )
                            } else {
                                Color.White
                            },

                        shape =
                            RoundedCornerShape(
                                18.dp,
                            ),

                        border =
                            BorderStroke(
                                width =
                                    1.dp,

                                color =
                                    if (
                                        isSelected
                                    ) {
                                        Color(
                                            0xFF1F3B2D,
                                        )
                                    } else {
                                        Color(
                                            0xFFEAD7C8,
                                        )
                                    },
                            ),
                    ) {
                        Column(
                            modifier =
                                Modifier.padding(
                                    16.dp,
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
                                    Alignment.Top,
                            ) {
                                Column(
                                    modifier =
                                        Modifier.weight(
                                            1f,
                                        ),

                                    verticalArrangement =
                                        Arrangement.spacedBy(
                                            4.dp,
                                        ),
                                ) {
                                    Text(
                                        text =
                                            option.title,

                                        style =
                                            MaterialTheme
                                                .typography
                                                .titleMedium,

                                        fontWeight =
                                            FontWeight.Bold,
                                    )

                                    Text(
                                        text =
                                            option.subtitle,

                                        style =
                                            MaterialTheme
                                                .typography
                                                .bodySmall,

                                        color =
                                            Color(
                                                0xFF047857,
                                            ),

                                        fontWeight =
                                            FontWeight.SemiBold,
                                    )
                                }

                                Surface(
                                    color =
                                        if (
                                            isSelected
                                        ) {
                                            Color(
                                                0xFF1F3B2D,
                                            )
                                        } else {
                                            Color.White
                                        },

                                    shape =
                                        RoundedCornerShape(
                                            999.dp,
                                        ),

                                    border =
                                        BorderStroke(
                                            width =
                                                1.dp,

                                            color =
                                                if (
                                                    isSelected
                                                ) {
                                                    Color(
                                                        0xFF1F3B2D,
                                                    )
                                                } else {
                                                    Color(
                                                        0xFFDDCDBD,
                                                    )
                                                },
                                        ),
                                ) {
                                    Text(
                                        text =
                                            if (
                                                isSelected
                                            ) {
                                                "✓"
                                            } else {
                                                " "
                                            },

                                        modifier =
                                            Modifier.padding(
                                                horizontal =
                                                    8.dp,

                                                vertical =
                                                    4.dp,
                                            ),

                                        color =
                                            Color.White,

                                        fontWeight =
                                            FontWeight.Bold,
                                    )
                                }
                            }

                            Text(
                                text =
                                    option.description,

                                style =
                                    MaterialTheme
                                        .typography
                                        .bodySmall,

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .onSurfaceVariant,
                            )

                            LazyRow(
                                horizontalArrangement =
                                    Arrangement.spacedBy(
                                        6.dp,
                                    ),
                            ) {
                                items(
                                    items =
                                        option.emphasis,
                                ) {
                                    emphasis ->

                                    Surface(
                                        color =
                                            if (
                                                isSelected
                                            ) {
                                                Color.White
                                            } else {
                                                Color(
                                                    0xFFF8FAFC,
                                                )
                                            },

                                        shape =
                                            RoundedCornerShape(
                                                999.dp,
                                            ),
                                    ) {
                                        Text(
                                            text =
                                                emphasis,

                                            modifier =
                                                Modifier.padding(
                                                    horizontal =
                                                        9.dp,

                                                    vertical =
                                                        5.dp,
                                                ),

                                            style =
                                                MaterialTheme
                                                    .typography
                                                    .labelSmall,

                                            color =
                                                if (
                                                    isSelected
                                                ) {
                                                    Color(
                                                        0xFF047857,
                                                    )
                                                } else {
                                                    Color(
                                                        0xFF64748B,
                                                    )
                                                },

                                            fontWeight =
                                                FontWeight.SemiBold,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                item {
                    Surface(
                        modifier =
                            Modifier.fillMaxWidth(),

                        color =
                            Color(
                                0xFFEFF6FF,
                            ),

                        shape =
                            RoundedCornerShape(
                                18.dp,
                            ),

                        border =
                            BorderStroke(
                                width =
                                    1.dp,

                                color =
                                    Color(
                                        0xFFDBEAFE,
                                    ),
                            ),
                    ) {
                        Column(
                            modifier =
                                Modifier.padding(
                                    16.dp,
                                ),

                            verticalArrangement =
                                Arrangement.spacedBy(
                                    12.dp,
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
                                        "선택된 요청 방향",

                                    color =
                                        Color(
                                            0xFF1E3A8A,
                                        ),

                                    fontWeight =
                                        FontWeight.Bold,
                                )

                                Surface(
                                    color =
                                        Color.White,

                                    shape =
                                        RoundedCornerShape(
                                            10.dp,
                                        ),
                                ) {
                                    Text(
                                        text =
                                            "${selectedTypeIds.size}개 선택",

                                        modifier =
                                            Modifier.padding(
                                                horizontal =
                                                    10.dp,

                                                vertical =
                                                    7.dp,
                                            ),

                                        style =
                                            MaterialTheme
                                                .typography
                                                .labelSmall,

                                        color =
                                            Color(
                                                0xFF2563EB,
                                            ),

                                        fontWeight =
                                            FontWeight.Bold,
                                    )
                                }
                            }

                            Text(
                                text =
                                    "기본 돌봄형을 기반으로 선택한 추가 유형의 강조점을 결합해 " +
                                        "환자 맞춤형 케어 스케줄 생성 요청에 반영합니다.",

                                style =
                                    MaterialTheme
                                        .typography
                                        .bodySmall,

                                color =
                                    Color(
                                        0xFF1D4ED8,
                                    ),
                            )

                            if (
                                selectedOptions
                                    .isEmpty()
                            ) {
                                Surface(
                                    modifier =
                                        Modifier.fillMaxWidth(),

                                    color =
                                        Color.White,

                                    shape =
                                        RoundedCornerShape(
                                            12.dp,
                                        ),
                                ) {
                                    Text(
                                        text =
                                            "최소 1개 이상의 AI 유형을 선택해야 합니다.",

                                        modifier =
                                            Modifier.padding(
                                                12.dp,
                                            ),

                                        color =
                                            MaterialTheme
                                                .colorScheme
                                                .error,

                                        fontWeight =
                                            FontWeight.SemiBold,
                                    )
                                }
                            } else {
                                selectedOptions
                                    .forEach {
                                        option ->

                                        Surface(
                                            modifier =
                                                Modifier.fillMaxWidth(),

                                            color =
                                                Color.White,

                                            shape =
                                                RoundedCornerShape(
                                                    12.dp,
                                                ),
                                        ) {
                                            Column(
                                                modifier =
                                                    Modifier.padding(
                                                        12.dp,
                                                    ),

                                                verticalArrangement =
                                                    Arrangement.spacedBy(
                                                        4.dp,
                                                    ),
                                            ) {
                                                Text(
                                                    text =
                                                        option.title,

                                                    color =
                                                        Color(
                                                            0xFF1E3A8A,
                                                        ),

                                                    fontWeight =
                                                        FontWeight.Bold,
                                                )

                                                Text(
                                                    text =
                                                        option.promptGuide,

                                                    style =
                                                        MaterialTheme
                                                            .typography
                                                            .bodySmall,

                                                    color =
                                                        Color(
                                                            0xFF475569,
                                                        ),
                                                )
                                            }
                                        }
                                    }
                            }
                        }
                    }
                }

                item {
                    Text(
                        text =
                            "요청 후에는 관리자가 검토하고 최종 승인한 결과만 보호자 화면에 표시됩니다.",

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
        },

        confirmButton = {
            CareDialogActions(
                primaryLabel =
                    "선택 유형으로 요청",

                onPrimaryClick = {
                    onSubmit(
                        selectedTypeIds,
                    )
                },

                secondaryLabel =
                    "취소",

                onSecondaryClick =
                    onDismiss,

                primaryEnabled =
                    !isSubmitting,

                secondaryEnabled =
                    !isSubmitting,

                isPrimaryLoading =
                    isSubmitting,
            )
        },

        dismissButton = {},
    )
}

@Composable
private fun AiRequestStatusCard(
    uiState:
        GuardianAiScheduleUiState,
) {
    val survey =
        uiState
            .selectedSurveyResponse

    val request =
        uiState
            .selectedAiRequest

    val statusLabel =
        when {
            survey == null ->
                "설문 없음"

            request == null ->
                "요청 가능"

            request.status ==
                "REQUESTED" ->
                "승인 대기"

            request.status ==
                "APPROVED" ->
                "생성 · 검토 중"

            request.status ==
                "REJECTED" ->
                "반려됨"

            request.status ==
                "COMPLETED" ->
                "최종 승인 완료"

            else ->
                request.status
        }

    val description =
        when {
            survey == null ->
                "AI 케어 스케줄을 요청하려면 먼저 환자 설문을 작성해야 합니다."

            request == null ->
                "설문이 준비되었습니다. AI 케어 스케줄 생성을 요청할 수 있습니다."

            request.status ==
                "REQUESTED" ->
                "요청이 접수되어 관리자 승인을 기다리고 있습니다."

            request.status ==
                "APPROVED" ->
                "요청이 승인되어 AI 생성 및 관리자 검토가 진행 중입니다."

            request.status ==
                "REJECTED" ->
                "기존 요청이 반려되었습니다. 설문 상태를 확인한 뒤 다시 요청할 수 있습니다."

            request.status ==
                "COMPLETED" ->
                "관리자의 최종 승인 절차가 완료되었습니다."

            else ->
                "AI 케어 스케줄 요청 상태를 확인해 주세요."
        }

    CareOutlinedCard(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier =
                Modifier.padding(
                    20.dp,
                ),

            verticalArrangement =
                Arrangement.spacedBy(
                    8.dp,
                ),
        ) {
            Text(
                text =
                    "현재 상태",

                color =
                    MaterialTheme
                        .colorScheme
                        .onSurfaceVariant,
            )

            Text(
                text =
                    statusLabel,

                style =
                    MaterialTheme
                        .typography
                        .titleMedium,

                fontWeight =
                    FontWeight.Bold,
            )

            Text(
                text =
                    description,
            )

            request
                ?.createdAt
                ?.let {
                    Text(
                        text =
                            "요청 시각: $it",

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

@Composable
private fun ApprovedScheduleHeader(
    schedule:
        GuardianApprovedAiSchedule,
) {
    CareOutlinedCard(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier =
                Modifier.padding(
                    20.dp,
                ),

            verticalArrangement =
                Arrangement.spacedBy(
                    6.dp,
                ),
        ) {
            Text(
                text =
                    "${schedule.versionLabel} AI 케어 스케줄",

                style =
                    MaterialTheme
                        .typography
                        .titleLarge,

                fontWeight =
                    FontWeight.Bold,
            )

            Text(
                text =
                    "승인됨",

                color =
                    MaterialTheme
                        .colorScheme
                        .primary,

                fontWeight =
                    FontWeight.Bold,
            )

            Text(
                text =
                    "생성일: ${schedule.createdAt}",
            )

            schedule
                .approvedAt
                ?.let {
                    Text(
                        text =
                            "최종 승인일: $it",
                    )
                }
        }
    }
}

@Composable
private fun GuardianVipPlanContent(
    plan:
        GuardianVipPlan,
) {
    Column(
        modifier =
            Modifier.fillMaxWidth(),

        verticalArrangement =
            Arrangement.spacedBy(
                14.dp,
            ),
    ) {
        Text(
            text =
                plan.title,

            style =
                MaterialTheme
                    .typography
                    .headlineSmall,

            fontWeight =
                FontWeight.Bold,
        )

        Text(
            text =
                plan.subtitle,

            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )

        SimpleStringListCard(
            title =
                "케어 목적",

            values =
                plan.clinicalPurpose,
        )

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
                        12.dp,
                    ),
            ) {
                Text(
                    text =
                        "주요 위험 요소 및 예방 방법",

                    fontWeight =
                        FontWeight.Bold,
                )

                if (
                    plan
                        .detailedCareRisks
                        .isEmpty()
                ) {
                    Text(
                        "등록된 내용이 없습니다.",
                    )
                } else {
                    plan
                        .detailedCareRisks
                        .forEach {
                            risk ->

                            Column(
                                verticalArrangement =
                                    Arrangement.spacedBy(
                                        4.dp,
                                    ),
                            ) {
                                Text(
                                    text =
                                        risk.riskFactor,

                                    fontWeight =
                                        FontWeight.Bold,
                                )

                                Text(
                                    text =
                                        "발생 조건: ${risk.triggerCondition}",
                                )

                                Text(
                                    text =
                                        "예방 방법: ${risk.preventionGuide}",
                                )
                            }

                            HorizontalDivider()
                        }
                }
            }
        }

        SimpleStringListCard(
            title =
                "행동 대응 지침",

            values =
                plan
                    .behavioralInterventions,
        )

        SimpleStringListCard(
            title =
                "환경 안전 지침",

            values =
                plan
                    .environmentalSafetyGuides,
        )

        EmergencyProtocolCard(
            protocol =
                plan.emergencyProtocol,
        )
    }
}

@Composable
private fun SimpleStringListCard(
    title: String,
    values: List<String>,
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
                    8.dp,
                ),
        ) {
            Text(
                text =
                    title,

                fontWeight =
                    FontWeight.Bold,
            )

            if (
                values.isEmpty()
            ) {
                Text(
                    "등록된 내용이 없습니다.",
                )
            } else {
                values
                    .forEachIndexed {
                        index,
                        value ->

                        Text(
                            text =
                                "${index + 1}. $value",
                        )
                    }
            }
        }
    }
}

@Composable
private fun EmergencyProtocolCard(
    protocol:
        GuardianEmergencyProtocol,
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
                    8.dp,
                ),
        ) {
            Text(
                text =
                    "응급 대응 절차",

                fontWeight =
                    FontWeight.Bold,
            )

            Text(
                text =
                    "지정 병원: ${protocol.designatedHospital}",
            )

            Text(
                text =
                    "최초 대응: ${protocol.firstAction}",
            )

            Text(
                text =
                    "필수 확인 정보: ${protocol.crucialInfo}",
            )
        }
    }
}

@Composable
private fun GuardianWeeklyScheduleContent(
    schedule:
        GuardianApprovedAiSchedule,
) {
    if (
        schedule
            .weeklySchedule
            .isEmpty()
    ) {
        CareOutlinedCard(
            modifier =
                Modifier.fillMaxWidth(),
        ) {
            Text(
                text =
                    "등록된 주간 일정이 없습니다.",

                modifier =
                    Modifier.padding(
                        20.dp,
                    ),
            )
        }

        return
    }

    var selectedDayIndex by
        rememberSaveable(
            schedule.id,
        ) {
            mutableStateOf<Int?>(
                null,
            )
        }

    Column(
        modifier =
            Modifier.fillMaxWidth(),

        verticalArrangement =
            Arrangement.spacedBy(
                12.dp,
            ),
    ) {
        schedule
            .weeklySchedule
            .forEachIndexed {
                index,
                day ->

                GuardianDayScheduleCard(
                    day =
                        day,

                    onClick = {
                        selectedDayIndex =
                            index
                    },
                )
            }
    }

    selectedDayIndex
        ?.let {
            dayIndex ->

            schedule
                .weeklySchedule
                .getOrNull(
                    dayIndex,
                )
                ?.let {
                    day ->

                    GuardianDayScheduleDialog(
                        day =
                            day,

                        onDismiss = {
                            selectedDayIndex =
                                null
                        },
                    )
                }
        }
}

@Composable
private fun GuardianDayScheduleCard(
    day:
        GuardianDaySchedule,

    onClick:
        () -> Unit,
) {
    CareOutlinedCard(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        TextButton(
            onClick =
                onClick,

            modifier =
                Modifier.fillMaxWidth(),
        ) {
            Row(
                modifier =
                    Modifier.fillMaxWidth(),

                horizontalArrangement =
                    Arrangement.SpaceBetween,
            ) {
                Text(
                    text =
                        day.day,

                    fontWeight =
                        FontWeight.Bold,
                )

                Text(
                    text =
                        "일정 ${day.tasks.size}개 ›",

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
private fun GuardianDayScheduleDialog(
    day:
        GuardianDaySchedule,

    onDismiss:
        () -> Unit,
) {
    AlertDialog(
        onDismissRequest =
            onDismiss,

        containerColor =
            MaterialTheme
                .colorScheme
                .surface,

        tonalElevation =
            0.dp,

        title = {
            Column(
                verticalArrangement =
                    Arrangement.spacedBy(
                        4.dp,
                    ),
            ) {
                Text(
                    text =
                        "${day.day} 상세 일정",

                    fontWeight =
                        FontWeight.Bold,
                )

                Text(
                    text =
                        "총 ${day.tasks.size}개 일정",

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
        },

        text = {
            LazyColumn(
                modifier =
                    Modifier
                        .fillMaxWidth()
                        .heightIn(
                            max =
                                560.dp,
                        ),
            ) {
                if (
                    day.tasks
                        .isEmpty()
                ) {
                    item {
                        Text(
                            text =
                                "등록된 일정이 없습니다.",

                            modifier =
                                Modifier.padding(
                                    vertical =
                                        12.dp,
                                ),

                            color =
                                MaterialTheme
                                    .colorScheme
                                    .onSurfaceVariant,
                        )
                    }
                } else {
                    itemsIndexed(
                        items =
                            day.tasks,
                    ) {
                        index,
                        task ->

                        GuardianScheduleTaskCard(
                            task =
                                task,
                        )

                        if (
                            index !=
                            day.tasks
                                .lastIndex
                        ) {
                            HorizontalDivider()
                        }
                    }
                }
            }
        },

        confirmButton = {
            TextButton(
                onClick =
                    onDismiss,
            ) {
                Text(
                    "닫기",
                )
            }
        },

        dismissButton = {},
    )
}

@Composable
private fun GuardianScheduleTaskCard(
    task:
        GuardianScheduleTask,
) {
    Column(
        modifier =
            Modifier
                .fillMaxWidth()
                .padding(
                    16.dp,
                ),

        verticalArrangement =
            Arrangement.spacedBy(
                6.dp,
            ),
    ) {
        Text(
            text =
                task.time,

            fontWeight =
                FontWeight.Bold,
        )

        Text(
            text =
                "${task.category} · ${task.title}",

            fontWeight =
                FontWeight.SemiBold,
        )

        Text(
            text =
                task.detail,
        )

        Text(
            text =
                "선정 이유: ${task.reason}",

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
                "우선순위: ${task.priority}",

            style =
                MaterialTheme
                    .typography
                    .bodySmall,

            fontWeight =
                FontWeight.Bold,
        )
    }
}