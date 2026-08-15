package com.domandev.kscp.feature.record

import android.app.DatePickerDialog
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.repository.CaregiverAssignment
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverCareRecordRepository
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

private val dailyRecordDateFormatter =
    DateTimeFormatter.ofPattern(
        "yyyy년 M월 d일 EEEE",
        Locale.KOREAN,
    )

@Composable
fun CaregiverDailyRecordScreen(
    assignmentRepository:
        CaregiverAssignmentRepository,

    careRecordRepository:
        CaregiverCareRecordRepository,

    preselectedAssignmentId:
        String? = null,

    modifier:
        Modifier = Modifier,
) {
    val dailyRecordViewModel:
        CaregiverDailyRecordViewModel =
        viewModel(
            factory =
                CaregiverDailyRecordViewModel
                    .Factory(
                        assignmentRepository =
                            assignmentRepository,
                        careRecordRepository =
                            careRecordRepository,
                    ),
        )

    val uiState =
        dailyRecordViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    LaunchedEffect(
        preselectedAssignmentId,
        uiState.isLoadingAssignments,
        uiState.assignments,
    ) {
        val assignmentId =
            preselectedAssignmentId
                ?: return@LaunchedEffect

        if (
            !uiState.isLoadingAssignments &&
            uiState.assignments.any {
                it.id ==
                    assignmentId
            } &&
            uiState.selectedAssignmentId !=
            assignmentId
        ) {
            dailyRecordViewModel
                .selectAssignment(
                    assignmentId,
                )
        }
    }

    val isRecordEditable =
        uiState.canEditSelectedRecord

    var selectedSection by
        rememberSaveable {
            mutableStateOf(
                CareRecordSection
                    .CHECKLIST,
            )
        }

    LazyColumn(
        modifier =
            modifier.fillMaxSize(),
        contentPadding =
            PaddingValues(
                start = 18.dp,
                top = 18.dp,
                end = 18.dp,
                bottom = 32.dp,
            ),
        verticalArrangement =
            Arrangement.spacedBy(
                12.dp,
            ),
    ) {
        item {
            Text(
                text =
                    "비의료 돌봄 기록 작성",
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
                    "진행 중인 환자의 돌봄 수행 내용과 관찰 사항을 기록합니다.",
                color =
                    MaterialTheme
                        .colorScheme
                        .onSurfaceVariant,
            )
        }

        if (
            uiState
                .isLoadingAssignments
        ) {
            item {
                LoadingRecordCard(
                    message =
                        "진행 중인 배정을 불러오는 중입니다.",
                )
            }
        } else if (
            uiState.assignments
                .isEmpty()
        ) {
            item {
                RecordMessageCard(
                    message =
                        uiState.noticeMessage
                            ?: "현재 기록할 수 있는 진행 중 배정이 없습니다.",
                )
            }
        } else {
            item {
                RecordTargetCard(
                    assignments =
                        uiState.assignments,
                    selectedAssignment =
                        uiState
                            .selectedAssignment,
                    careDate =
                        uiState.careDate,
                    onSelectAssignment =
                        dailyRecordViewModel::
                            selectAssignment,
                    onSelectDate =
                        dailyRecordViewModel::
                            selectCareDate,
                )
            }

            if (
                uiState.isCompletionLocked
            ) {
                item {
                    Surface(
                        modifier =
                            Modifier.fillMaxWidth(),

                        color =
                            MaterialTheme
                                .colorScheme
                                .secondaryContainer,

                        shape =
                            MaterialTheme
                                .shapes
                                .medium,
                    ) {
                        Column(
                            modifier =
                                Modifier.padding(
                                    14.dp,
                                ),

                            verticalArrangement =
                                Arrangement.spacedBy(
                                    6.dp,
                                ),
                        ) {
                            Text(
                                text =
                                    "돌봄 완료 확인 대기",

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .onSecondaryContainer,

                                fontWeight =
                                    FontWeight.Bold,
                            )

                            Text(
                                text =
                                    "보호자에게 돌봄 완료를 요청했습니다. 기존 기록은 확인할 수 있지만 새로 작성하거나 수정할 수 없습니다.",

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .onSecondaryContainer,
                            )
                        }
                    }
                }
            }

            uiState.noticeMessage
                ?.let {
                    message ->

                    item {
                        RecordMessageCard(
                            message =
                                message,
                        )
                    }
                }

            uiState.errorMessage
                ?.let {
                    message ->

                    item {
                        RecordErrorCard(
                            message =
                                message,
                        )
                    }
                }

            uiState.successMessage
                ?.let {
                    message ->

                    item {
                        Surface(
                            modifier =
                                Modifier.fillMaxWidth(),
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

            if (
                uiState.isLoadingRecord
            ) {
                item {
                    LoadingRecordCard(
                        message =
                            "선택한 날짜의 기록을 불러오는 중입니다.",
                    )
                }
            } else if (
                uiState.isRecordReady
            ) {
                item {
                    RecordSectionSelector(
                        selectedSection =
                            selectedSection,
                        onSelect = {
                            selectedSection =
                                it
                        },
                    )
                }

                item {
                    when (selectedSection) {
                        CareRecordSection
                            .CHECKLIST ->
                            CareCategorySection(
                                form =
                                    uiState.form,

                                enabled =
                                    isRecordEditable,

                                onToggle =
                                    dailyRecordViewModel::
                                        toggleChecklistCategory,

                                onNoteChanged =
                                    dailyRecordViewModel::
                                        updateChecklistNote,
                            )

                        CareRecordSection
                            .OBSERVATION ->
                            ObservationSection(
                                form =
                                    uiState.form,
                                enabled =
                                    isRecordEditable,
                                onChanged =
                                    dailyRecordViewModel::
                                        updateObservation,
                            )

                        CareRecordSection
                            .MEALS ->
                            MealsSection(
                                form =
                                    uiState.form,
                                enabled =
                                    isRecordEditable,
                                onChanged =
                                    dailyRecordViewModel::
                                        updateMeal,
                            )

                        CareRecordSection
                            .BOWEL_SLEEP ->
                            BowelSleepSection(
                                form =
                                    uiState.form,
                                enabled =
                                    isRecordEditable,
                                onChanged =
                                    dailyRecordViewModel::
                                        updateBowelSleep,
                                onIssueChanged =
                                    dailyRecordViewModel::
                                        updateBowelIssue,
                            )

                        CareRecordSection
                            .HANDOVER ->
                            HandoverSection(
                                form =
                                    uiState.form,
                                enabled =
                                    isRecordEditable,
                                onChanged =
                                    dailyRecordViewModel::
                                        updateHandover,
                            )
                    }
                }

                item {
                    Button(
                        onClick =
                            dailyRecordViewModel::
                                saveRecord,
                        modifier =
                            Modifier.fillMaxWidth(),
                        enabled =
                            uiState.canSave,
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
                                        start = 10.dp,
                                    ),
                            )
                        } else {
                            Text(
                                text =
                                    if (
                                        uiState.loadedRecordId !=
                                        null
                                    ) {
                                        "돌봄 기록 수정"
                                    } else {
                                        "돌봄 기록 저장"
                                    },
                            )
                        }
                    }

                    if (
                        uiState.hasUnsavedChanges && isRecordEditable
                    ) {
                        Text(
                            text =
                                "저장하지 않은 변경사항이 있습니다.",
                            modifier =
                                Modifier
                                    .fillMaxWidth()
                                    .padding(
                                        top = 8.dp,
                                    ),
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .error,
                            style =
                                MaterialTheme
                                    .typography
                                    .bodySmall,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun RecordTargetCard(
    assignments:
        List<CaregiverAssignment>,
    selectedAssignment:
        CaregiverAssignment?,
    careDate: LocalDate?,
    onSelectAssignment:
        (String) -> Unit,
    onSelectDate:
        (LocalDate) -> Unit,
) {
    val context =
        LocalContext.current

    var isPatientMenuOpen by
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
                text = "기록 대상",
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
                        isPatientMenuOpen =
                            true
                    },
                    modifier =
                        Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text =
                            selectedAssignment
                                ?.patientName
                                ?: "환자를 선택해 주세요.",
                    )
                }

                DropdownMenu(
                    expanded =
                        isPatientMenuOpen,
                    onDismissRequest = {
                        isPatientMenuOpen =
                            false
                    },
                ) {
                    assignments.forEach {
                        assignment ->

                        DropdownMenuItem(
                            text = {
                                Text(
                                    text =
                                        assignment
                                            .patientName,
                                )
                            },
                            onClick = {
                                isPatientMenuOpen =
                                    false

                                onSelectAssignment(
                                    assignment.id,
                                )
                            },
                        )
                    }
                }
            }

            Spacer(
                modifier =
                    Modifier.height(
                        10.dp,
                    ),
            )

            OutlinedButton(
                onClick = {
                    if (
                        selectedAssignment ==
                        null ||
                        careDate ==
                        null
                    ) {
                        return@OutlinedButton
                    }

                    val minDate =
                        LocalDate.parse(
                            selectedAssignment
                                .startDate,
                        )

                    val assignmentEnd =
                        LocalDate.parse(
                            selectedAssignment
                                .endDate,
                        )

                    val today =
                        LocalDate.now(
                            ZoneId.of(
                                "Asia/Seoul",
                            ),
                        )

                    val maxDate =
                        if (
                            assignmentEnd
                                .isBefore(today)
                        ) {
                            assignmentEnd
                        } else {
                            today
                        }

                    DatePickerDialog(
                        context,
                        {
                                _,
                                year,
                                month,
                                day,
                            ->

                            onSelectDate(
                                LocalDate.of(
                                    year,
                                    month + 1,
                                    day,
                                ),
                            )
                        },
                        careDate.year,
                        careDate.monthValue - 1,
                        careDate.dayOfMonth,
                    ).apply {
                        datePicker.minDate =
                            minDate
                                .atStartOfDay(
                                    ZoneId.of(
                                        "Asia/Seoul",
                                    ),
                                )
                                .toInstant()
                                .toEpochMilli()

                        datePicker.maxDate =
                            maxDate
                                .atStartOfDay(
                                    ZoneId.of(
                                        "Asia/Seoul",
                                    ),
                                )
                                .toInstant()
                                .toEpochMilli()
                    }.show()
                },
                modifier =
                    Modifier.fillMaxWidth(),
                enabled =
                    selectedAssignment !=
                        null &&
                        careDate !=
                        null,
            ) {
                Text(
                    text =
                        careDate
                            ?.format(
                                dailyRecordDateFormatter,
                            )
                            ?: "날짜를 선택해 주세요.",
                )
            }
        }
    }
}

@Composable
private fun RecordSectionSelector(
    selectedSection:
        CareRecordSection,
    onSelect:
        (CareRecordSection) -> Unit,
) {
    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                .horizontalScroll(
                    rememberScrollState(),
                ),
        horizontalArrangement =
            Arrangement.spacedBy(
                8.dp,
            ),
    ) {
        CareRecordSection.entries
            .forEach {
                section ->

                FilterChip(
                    selected =
                        selectedSection ==
                            section,
                    onClick = {
                        onSelect(section)
                    },
                    label = {
                        Text(
                            section.label,
                        )
                    },
                )
            }
    }
}

@Composable
private fun CareCategorySection(
    form:
        CaregiverDailyRecordForm,

    enabled:
        Boolean,

    onToggle:
        (String) -> Unit,

    onNoteChanged:
        (String, String) -> Unit,
) {
    Column(
        verticalArrangement =
            Arrangement.spacedBy(
                10.dp,
            ),
    ) {
        careRecordCategories.forEach {
            category ->

            val entry =
                form.checklist[
                    category.id
                ] ?: return@forEach

            RecordFormCard {
                Row(
                    verticalAlignment =
                        Alignment.Top,
                ) {
                    Checkbox(
                        checked =
                            entry.checked,

                        onCheckedChange = {
                            onToggle(
                                category.id,
                            )
                        },

                        enabled =
                            enabled,
                    )

                    Column(
                        modifier =
                            Modifier
                                .padding(
                                    start = 6.dp,
                                ),
                    ) {
                        Text(
                            text =
                                category.title,
                            fontWeight =
                                FontWeight.Bold,
                        )

                        Text(
                            text =
                                category.description,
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

                Spacer(
                    modifier =
                        Modifier.height(
                            8.dp,
                        ),
                )

                OutlinedTextField(
                    value =
                        entry.note,
                    onValueChange = {
                        onNoteChanged(
                            category.id,
                            it,
                        )
                    },
                    modifier =
                        Modifier.fillMaxWidth(),
                    label = {
                        Text("수행 메모")
                    },
                    enabled =
                        enabled,
                    minLines = 2,
                )
            }
        }
    }
}

@Composable
private fun ObservationSection(
    form:
        CaregiverDailyRecordForm,
    enabled:
        Boolean,
    onChanged:
        (
            ObservationField,
            String,
        ) -> Unit,
) {
    RecordFormCard {
        QualitySelector(
            label = "활력",
            value =
                form.observation
                    .energy,
            enabled =
                enabled,
            onSelected = {
                onChanged(
                    ObservationField
                        .ENERGY,
                    it,
                )
            },
        )

        QualitySelector(
            label = "식욕",
            value =
                form.observation
                    .appetite,
            enabled =
                enabled,
            onSelected = {
                onChanged(
                    ObservationField
                        .APPETITE,
                    it,
                )
            },
        )

        QualitySelector(
            label = "기분",
            value =
                form.observation
                    .mood,
            enabled =
                enabled,
            onSelected = {
                onChanged(
                    ObservationField
                        .MOOD,
                    it,
                )
            },
        )

        QualitySelector(
            label = "의사소통",
            value =
                form.observation
                    .communication,
            enabled =
                enabled,
            onSelected = {
                onChanged(
                    ObservationField
                        .COMMUNICATION,
                    it,
                )
            },
        )

        OutlinedTextField(
            value =
                form.observation
                    .bodyTemperature,
            onValueChange = {
                onChanged(
                    ObservationField
                        .BODY_TEMPERATURE,
                    it,
                )
            },
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text(
                    "체온 또는 신체 상태 메모",
                )
            },
            enabled =
                enabled,
        )
    }
}

@Composable
private fun MealsSection(
    form:
        CaregiverDailyRecordForm,
    enabled:
        Boolean,
    onChanged:
        (
            String,
            MealField,
            String,
        ) -> Unit,
) {
    Column(
        verticalArrangement =
            Arrangement.spacedBy(
                10.dp,
            ),
    ) {
        careRecordMealNames.forEach {
            mealName ->

            val meal =
                form.meals[
                    mealName
                ] ?: return@forEach

            RecordFormCard {
                Text(
                    text =
                        mealName,
                    style =
                        MaterialTheme
                            .typography
                            .titleMedium,
                    fontWeight =
                        FontWeight.Bold,
                )

                IntakeSelector(
                    value =
                        meal.intake,
                    enabled =
                        enabled,
                    onSelected = {
                        onChanged(
                            mealName,
                            MealField
                                .INTAKE,
                            it,
                        )
                    },
                )

                OutlinedTextField(
                    value =
                        meal.water,
                    enabled =
                        enabled,
                    onValueChange = {
                        onChanged(
                            mealName,
                            MealField
                                .WATER,
                            it,
                        )
                    },
                    modifier =
                        Modifier.fillMaxWidth(),
                    label = {
                        Text(
                            "수분 섭취량",
                        )
                    },
                )

                OutlinedTextField(
                    value =
                        meal.memo,
                    enabled =
                        enabled,
                    onValueChange = {
                        onChanged(
                            mealName,
                            MealField
                                .MEMO,
                            it,
                        )
                    },
                    modifier =
                        Modifier.fillMaxWidth(),
                    label = {
                        Text("식사 메모")
                    },
                    minLines = 2,
                )
            }
        }
    }
}

@Composable
private fun BowelSleepSection(
    form:
        CaregiverDailyRecordForm,
    enabled:
        Boolean,
    onChanged:
        (
            BowelSleepField,
            String,
        ) -> Unit,
    onIssueChanged:
        (Boolean) -> Unit,
) {
    RecordFormCard {
        OutlinedTextField(
            value =
                form.bowelSleep
                    .bowelCount,
            enabled =
                enabled,
            onValueChange = {
                onChanged(
                    BowelSleepField
                        .BOWEL_COUNT,
                    it,
                )
            },
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text("배변 횟수")
            },
        )

        OutlinedTextField(
            value =
                form.bowelSleep
                    .bowelType,
            enabled =
                enabled,
            onValueChange = {
                onChanged(
                    BowelSleepField
                        .BOWEL_TYPE,
                    it,
                )
            },
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text(
                    "배변 상태 또는 형태",
                )
            },
        )

        Row(
            verticalAlignment =
                Alignment.CenterVertically,
        ) {
            Checkbox(
                checked =
                    form.bowelSleep
                        .bowelIssue,
                onCheckedChange =
                    onIssueChanged,
                enabled =
                    enabled,
            )

            Text(
                text =
                    "배변 이상 또는 특이사항 있음",
            )
        }

        OutlinedTextField(
            value =
                form.bowelSleep
                    .sleepHours,
            enabled =
                enabled,
            onValueChange = {
                onChanged(
                    BowelSleepField
                        .SLEEP_HOURS,
                    it,
                )
            },
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text("수면 시간")
            },
        )

        OutlinedTextField(
            value =
                form.bowelSleep
                    .nightWake,
            enabled =
                enabled,
            onValueChange = {
                onChanged(
                    BowelSleepField
                        .NIGHT_WAKE,
                    it,
                )
            },
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text(
                    "야간 각성 횟수",
                )
            },
        )

        QualitySelector(
            label = "수면 상태",
            enabled =
                enabled,
            value =
                form.bowelSleep
                    .sleepQuality,
            onSelected = {
                onChanged(
                    BowelSleepField
                        .SLEEP_QUALITY,
                    it,
                )
            },
        )
    }
}

@Composable
private fun HandoverSection(
    form:
        CaregiverDailyRecordForm,
    enabled:
        Boolean,
    onChanged:
        (
            HandoverField,
            String,
        ) -> Unit,
) {
    RecordFormCard {
        OutlinedTextField(
            value =
                form.handover
                    .observationMemo,
            enabled =
                enabled,
            onValueChange = {
                onChanged(
                    HandoverField
                        .OBSERVATION_MEMO,
                    it,
                )
            },
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text(
                    "오늘의 관찰 메모",
                )
            },
            minLines = 4,
        )

        OutlinedTextField(
            value =
                form.handover
                    .nextCareMemo,
            enabled =
                enabled,
            onValueChange = {
                onChanged(
                    HandoverField
                        .NEXT_CARE_MEMO,
                    it,
                )
            },
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text(
                    "다음 돌봄 인수인계",
                )
            },
            minLines = 4,
        )
    }
}

@Composable
private fun QualitySelector(
    label: String,
    value: String,
    enabled: Boolean,
    onSelected:
        (String) -> Unit,
) {
    Text(
        text = label,
        fontWeight =
            FontWeight.SemiBold,
    )

    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                .horizontalScroll(
                    rememberScrollState(),
                ),
        horizontalArrangement =
            Arrangement.spacedBy(
                8.dp,
            ),
    ) {
        careRecordQualityOptions
            .forEach {
                option ->

                FilterChip(
                    selected =
                        value ==
                            option,
                    enabled =
                        enabled,
                    onClick = {
                        onSelected(option)
                    },
                    label = {
                        Text(option)
                    },
                )
            }
    }
}

@Composable
private fun IntakeSelector(
    value: String,
    enabled: Boolean,
    onSelected:
        (String) -> Unit,
) {
    Text(
        text = "식사 섭취량",
        fontWeight =
            FontWeight.SemiBold,
    )

    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                .horizontalScroll(
                    rememberScrollState(),
                ),
        horizontalArrangement =
            Arrangement.spacedBy(
                8.dp,
            ),
    ) {
        careRecordIntakeOptions
            .forEach {
                option ->

                FilterChip(
                    selected =
                        value ==
                            option,
                    enabled =
                        enabled,
                    onClick = {
                        onSelected(option)
                    },
                    label = {
                        Text(option)
                    },
                )
            }
    }
}

@Composable
private fun RecordFormCard(
    content:
        @Composable ColumnScope.() -> Unit,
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
            verticalArrangement =
                Arrangement.spacedBy(
                    10.dp,
                ),
            content =
                content,
        )
    }
}

@Composable
private fun LoadingRecordCard(
    message: String,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Row(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .padding(
                        24.dp,
                    ),
            horizontalArrangement =
                Arrangement.Center,
            verticalAlignment =
                Alignment.CenterVertically,
        ) {
            CircularProgressIndicator()

            Text(
                text =
                    message,
                modifier =
                    Modifier.padding(
                        start = 12.dp,
                    ),
            )
        }
    }
}

@Composable
private fun RecordMessageCard(
    message: String,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Text(
            text =
                message,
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

@Composable
private fun RecordErrorCard(
    message: String,
) {
    Surface(
        modifier =
            Modifier.fillMaxWidth(),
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