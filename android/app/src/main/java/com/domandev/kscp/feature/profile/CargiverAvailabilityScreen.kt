package com.domandev.kscp.feature.profile

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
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
import com.domandev.kscp.data.repository.CaregiverRepository

private val selectableHours =
    (0..23).toList()

@Composable
fun CaregiverAvailabilityScreen(
    caregiverRepository:
        CaregiverRepository,
    modifier: Modifier = Modifier,
) {
    val availabilityViewModel:
        CaregiverAvailabilityViewModel =
        viewModel(
            factory =
                CaregiverAvailabilityViewModel
                    .Factory(
                        caregiverRepository,
                    ),
        )

    val uiState =
        availabilityViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    if (
        uiState.isLoading &&
        !uiState.hasLoaded
    ) {
        Box(
            modifier =
                modifier.fillMaxSize(),
            contentAlignment =
                Alignment.Center,
        ) {
            CircularProgressIndicator()
        }

        return
    }

    if (
        !uiState.hasLoaded &&
        uiState.errorMessage != null
    ) {
        AvailabilityLoadError(
            message =
                uiState.errorMessage,
            onRetry =
                availabilityViewModel::
                    loadAvailability,
            modifier = modifier,
        )

        return
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(
                rememberScrollState(),
            )
            .padding(24.dp),
    ) {
        Text(
            text = "근무 가능시간",
            style =
                MaterialTheme
                    .typography
                    .headlineLarge,
            fontWeight =
                FontWeight.Bold,
        )

        Spacer(
            modifier =
                Modifier.height(8.dp),
        )

        Text(
            text =
                "근무 가능한 요일과 시간대를 선택해 주세요. 선택한 한 칸은 해당 시각부터 한 시간 동안을 의미합니다.",
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )

        Spacer(
            modifier =
                Modifier.height(20.dp),
        )

        OutlinedButton(
            onClick =
                availabilityViewModel::
                    selectWeekdaysStandard,
            modifier =
                Modifier.fillMaxWidth(),
            enabled =
                !uiState.isSaving,
        ) {
            Text(
                "평일 09시~17시 일괄 선택",
            )
        }

        Spacer(
            modifier =
                Modifier.height(8.dp),
        )

        OutlinedButton(
            onClick =
                availabilityViewModel::
                    clearAll,
            modifier =
                Modifier.fillMaxWidth(),
            enabled =
                !uiState.isSaving,
        ) {
            Text("전체 선택 해제")
        }

        Spacer(
            modifier =
                Modifier.height(20.dp),
        )

        CaregiverAvailabilityViewModel
            .weekDays
            .forEachIndexed {
                    index,
                    day,
                ->

                DayAvailabilitySection(
                    day = day,
                    selectedHours =
                        uiState
                            .availability[day]
                            .orEmpty(),
                    enabled =
                        !uiState.isSaving,
                    onHourClick = { hour ->
                        availabilityViewModel
                            .toggleHour(
                                day = day,
                                hour = hour,
                            )
                    },
                    onStandardHoursClick = {
                        availabilityViewModel
                            .selectStandardHours(
                                day,
                            )
                    },
                    onClearClick = {
                        availabilityViewModel
                            .clearDay(day)
                    },
                )

                if (
                    index <
                    CaregiverAvailabilityViewModel
                        .weekDays
                        .lastIndex
                ) {
                    HorizontalDivider()
                }
            }

        uiState.errorMessage?.let {
            Spacer(
                modifier =
                    Modifier.height(16.dp),
            )

            Text(
                text = it,
                color =
                    MaterialTheme
                        .colorScheme
                        .error,
            )
        }

        uiState.successMessage?.let {
            Spacer(
                modifier =
                    Modifier.height(16.dp),
            )

            Text(
                text = it,
                color =
                    MaterialTheme
                        .colorScheme
                        .primary,
            )
        }

        Spacer(
            modifier =
                Modifier.height(24.dp),
        )

        Button(
            onClick =
                availabilityViewModel::
                    saveAvailability,
            modifier =
                Modifier
                    .fillMaxWidth()
                    .height(52.dp),
            enabled =
                !uiState.isSaving,
        ) {
            if (uiState.isSaving) {
                CircularProgressIndicator(
                    modifier =
                        Modifier.size(22.dp),
                    strokeWidth = 2.dp,
                )
            } else {
                Text("근무 가능시간 저장")
            }
        }

        Spacer(
            modifier =
                Modifier.height(24.dp),
        )
    }
}

@Composable
private fun DayAvailabilitySection(
    day: String,
    selectedHours: Set<Int>,
    enabled: Boolean,
    onHourClick: (Int) -> Unit,
    onStandardHoursClick: () -> Unit,
    onClearClick: () -> Unit,
) {
    Column(
        modifier =
            Modifier
                .fillMaxWidth()
                .padding(
                    vertical = 16.dp,
                ),
    ) {
        Text(
            text =
                "${day}요일 · ${selectedHours.size}시간 선택",
            style =
                MaterialTheme
                    .typography
                    .titleMedium,
            fontWeight =
                FontWeight.SemiBold,
        )

        Row(
            horizontalArrangement =
                Arrangement.spacedBy(4.dp),
        ) {
            TextButton(
                onClick =
                    onStandardHoursClick,
                enabled = enabled,
            ) {
                Text("09~17 선택")
            }

            TextButton(
                onClick =
                    onClearClick,
                enabled =
                    enabled &&
                    selectedHours.isNotEmpty(),
            ) {
                Text("초기화")
            }
        }

        Row(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .horizontalScroll(
                        rememberScrollState(),
                    ),
            horizontalArrangement =
                Arrangement.spacedBy(8.dp),
        ) {
            selectableHours.forEach {
                    hour,
                ->

                FilterChip(
                    selected =
                        hour in
                            selectedHours,
                    onClick = {
                        onHourClick(hour)
                    },
                    label = {
                        Text(
                            "%02d시".format(
                                hour,
                            ),
                        )
                    },
                    enabled = enabled,
                )
            }
        }
    }
}

@Composable
private fun AvailabilityLoadError(
    message: String,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement =
            Arrangement.Center,
        horizontalAlignment =
            Alignment.CenterHorizontally,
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
                Modifier.height(20.dp),
        )

        Button(
            onClick = onRetry,
        ) {
            Text("다시 시도")
        }
    }
}