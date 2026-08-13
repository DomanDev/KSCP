package com.domandev.kscp.feature.guardianbilling

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.repository.GuardianBillingCostPreview
import com.domandev.kscp.data.repository.GuardianCaregiverRepository
import java.text.NumberFormat
import java.util.Locale

@Composable
fun GuardianBillingScreen(
    repository:
        GuardianCaregiverRepository,

    modifier:
        Modifier = Modifier,
) {
    val billingViewModel:
        GuardianBillingViewModel =
        viewModel(
            factory =
                GuardianBillingViewModel
                    .Factory(
                        repository =
                            repository,
                    ),
        )

    val uiState =
        billingViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    LazyColumn(
        modifier =
            modifier
                .fillMaxSize()
                .padding(
                    horizontal =
                        16.dp,

                    vertical =
                        14.dp,
                ),

        verticalArrangement =
            Arrangement.spacedBy(
                12.dp,
            ),
    ) {
        item {
            Text(
                text =
                    "배정별 돌봄 비용을 확인하고 예상 청구 금액을 계산할 수 있습니다.",

                color =
                    MaterialTheme
                        .colorScheme
                        .onSurfaceVariant,
            )
        }

        item {
            BillingSummaryRow(
                firstTitle =
                    "배정 건수",

                firstValue =
                    "${uiState.summary.assignmentCount}건",

                secondTitle =
                    "돌봄 기록",

                secondValue =
                    "${uiState.summary.careRecordCount}건",
            )
        }

        item {
            BillingSummaryRow(
                firstTitle =
                    "시급 설정",

                firstValue =
                    "${uiState.summary.hourlyRateSetCount}건",

                secondTitle =
                    "완료 배정",

                secondValue =
                    "${uiState.summary.completedCount}건",
            )
        }

        item {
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
                GuardianBillingFilter
                    .entries
                    .forEach {
                        filter ->

                        FilterChip(
                            selected =
                                uiState
                                    .selectedFilter ==
                                    filter,

                            onClick = {
                                billingViewModel
                                    .selectFilter(
                                        filter,
                                    )
                            },

                            label = {
                                Text(
                                    filter.label(),
                                )
                            },
                        )
                    }
            }
        }

        if (
            uiState.isLoading
        ) {
            item {
                CircularProgressIndicator()

                Text(
                    "청구 정보를 불러오는 중입니다.",
                )
            }
        }

        uiState.errorMessage
            ?.let {
                message ->

                item {
                    Card(
                        modifier =
                            Modifier.fillMaxWidth(),
                    ) {
                        Column(
                            modifier =
                                Modifier.padding(
                                    16.dp,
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
                                    billingViewModel::
                                        load,
                            ) {
                                Text(
                                    "다시 불러오기",
                                )
                            }
                        }
                    }
                }
            }

        if (
            !uiState.isLoading &&
            uiState.errorMessage ==
                null &&
            uiState.visibleRows
                .isEmpty()
        ) {
            item {
                Text(
                    text =
                        "조건에 맞는 청구 대상 배정이 없습니다.",

                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,
                )
            }
        }

        items(
            items =
                uiState.visibleRows,

            key = {
                it.id
            },
        ) {
            row ->

            BillingAssignmentCard(
                row =
                    row,

                onDetail = {
                    billingViewModel
                        .openDetail(
                            row.id,
                        )
                },

                onCalculate = {
                    billingViewModel
                        .openCalculation(
                            row.id,
                        )
                },

                onPayment = {
                    billingViewModel
                        .openPayment(
                            row.id,
                        )
                },
            )
        }
    }

    uiState.detailTarget
        ?.let {
            row ->

            BillingDetailDialog(
                row =
                    row,

                onDismiss =
                    billingViewModel::
                        closeDetail,
            )
        }

    uiState.calculationTarget
        ?.let {
            row ->

            BillingCalculationDialog(
                row =
                    row,

                uiState =
                    uiState,

                onDailyHoursChange =
                    billingViewModel::
                        updateDailyHours,

                onCareDaysChange =
                    billingViewModel::
                        updateCareDays,

                onNightHoursChange =
                    billingViewModel::
                        updateNightHours,

                onHolidayHoursChange =
                    billingViewModel::
                        updateHolidayHours,

                onPlatformFeeRateChange =
                    billingViewModel::
                        updatePlatformFeeRate,

                onDismiss =
                    billingViewModel::
                        closeCalculation,
            )
        }

    uiState.paymentTarget
        ?.let {
            row ->

            BillingPaymentDialog(
                row =
                    row,

                onDismiss =
                    billingViewModel::
                        closePayment,
            )
        }
}

@Composable
private fun BillingSummaryRow(
    firstTitle:
        String,

    firstValue:
        String,

    secondTitle:
        String,

    secondValue:
        String,
) {
    Row(
        modifier =
            Modifier.fillMaxWidth(),

        horizontalArrangement =
            Arrangement.spacedBy(
                10.dp,
            ),
    ) {
        BillingSummaryCard(
            title =
                firstTitle,

            value =
                firstValue,

            modifier =
                Modifier.weight(
                    1f,
                ),
        )

        BillingSummaryCard(
            title =
                secondTitle,

            value =
                secondValue,

            modifier =
                Modifier.weight(
                    1f,
                ),
        )
    }
}

@Composable
private fun BillingSummaryCard(
    title:
        String,

    value:
        String,

    modifier:
        Modifier = Modifier,
) {
    Card(
        modifier =
            modifier,

        shape =
            RoundedCornerShape(
                20.dp,
            ),

        colors =
            CardDefaults.cardColors(
                containerColor =
                    Color.White,
            ),

        elevation =
            CardDefaults.cardElevation(
                defaultElevation =
                    1.dp,
            ),

        border =
            BorderStroke(
                1.dp,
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
                    6.dp,
                ),
        ) {
            Text(
                text =
                    title,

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
                    value,

                style =
                    MaterialTheme
                        .typography
                        .titleLarge,

                fontWeight =
                    FontWeight.Bold,
            )
        }
    }
}

@Composable
private fun BillingAssignmentCard(
    row:
        GuardianBillingCostPreview,

    onDetail:
        () -> Unit,

    onCalculate:
        () -> Unit,

    onPayment:
        () -> Unit,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),

        shape =
            RoundedCornerShape(
                22.dp,
            ),

        colors =
            CardDefaults.cardColors(
                containerColor =
                    Color.White,
            ),

        elevation =
            CardDefaults.cardElevation(
                defaultElevation =
                    1.dp,
            ),

        border =
            BorderStroke(
                1.dp,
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
                    8.dp,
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
                        row.patientName,

                    fontWeight =
                        FontWeight.Bold,
                )

                Text(
                    text =
                        row.status
                            .billingStatusLabel(),

                    color =
                        MaterialTheme
                            .colorScheme
                            .primary,

                    fontWeight =
                        FontWeight.SemiBold,
                )
            }

            Text(
                text =
                    "간병인: ${row.caregiverName}",
            )

            Text(
                text =
                    "${row.startDate} ~ ${row.endDate}",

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
                    "돌봄 기록 ${row.careRecordCount}건 · 시급 ${row.hourlyRate.toRateText()}",
            )

            Text(
                text =
                    if (
                        row.scheduledMinutes !=
                        null
                    ) {
                        "예정 근무시간 ${row.scheduledMinutes.toHourText()}"
                    } else {
                        "근무시간 자동 산정 불가 · 비용 계산에서 직접 입력 필요"
                    },

                style =
                    MaterialTheme
                        .typography
                        .bodySmall,

                color =
                    MaterialTheme
                        .colorScheme
                        .onSurfaceVariant,
            )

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
                        onDetail,

                    modifier =
                        Modifier.weight(
                            1f,
                        ),
                ) {
                    Text(
                        "상세",
                    )
                }

                Button(
                    onClick =
                        onCalculate,

                    modifier =
                        Modifier.weight(
                            1f,
                        ),
                ) {
                    Text(
                        "비용 계산",
                    )
                }
            }

            OutlinedButton(
                onClick =
                    onPayment,

                modifier =
                    Modifier.fillMaxWidth(),
            ) {
                Text(
                    "결제 안내",
                )
            }
        }
    }
}

@Composable
private fun BillingDetailDialog(
    row:
        GuardianBillingCostPreview,

    onDismiss:
        () -> Unit,
) {
    AlertDialog(
        onDismissRequest =
            onDismiss,

        title = {
            Text(
                "청구 상세",
                fontWeight =
                    FontWeight.Bold,
            )
        },

        text = {
            Column(
                verticalArrangement =
                    Arrangement.spacedBy(
                        8.dp,
                    ),
            ) {
                Text(
                    "환자: ${row.patientName}",
                )

                Text(
                    "간병인: ${row.caregiverName}",
                )

                Text(
                    "배정 기간: ${row.startDate} ~ ${row.endDate}",
                )

                Text(
                    "상태: ${row.status.billingStatusLabel()}",
                )

                Text(
                    "시급: ${row.hourlyRate.toRateText()}",
                )

                Text(
                    "돌봄 기록: ${row.careRecordCount}건",
                )

                Text(
                    text =
                        if (
                            row.scheduledMinutes !=
                            null
                        ) {
                            "예정 근무시간: ${row.scheduledMinutes.toHourText()}"
                        } else {
                            "예정 근무시간: 수동 입력 필요"
                        },
                )

                row.memo
                    ?.let {
                        Text(
                            "배정 메모: ${it}",
                        )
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
    )
}

@Composable
private fun BillingCalculationDialog(
    row:
        GuardianBillingCostPreview,

    uiState:
        GuardianBillingUiState,

    onDailyHoursChange:
        (String) -> Unit,

    onCareDaysChange:
        (String) -> Unit,

    onNightHoursChange:
        (String) -> Unit,

    onHolidayHoursChange:
        (String) -> Unit,

    onPlatformFeeRateChange:
        (String) -> Unit,

    onDismiss:
        () -> Unit,
) {
    val calculation =
        uiState.calculation
            ?: return

    AlertDialog(
        onDismissRequest =
            onDismiss,

        title = {
            Text(
                "예상 비용 계산",
                fontWeight =
                    FontWeight.Bold,
            )
        },

        text = {
            LazyColumn(
                modifier =
                    Modifier.heightIn(
                        max =
                            520.dp,
                    ),

                verticalArrangement =
                    Arrangement.spacedBy(
                        10.dp,
                    ),
            ) {
                item {
                    Text(
                        "${row.patientName} · ${row.caregiverName}",
                    )
                }

                item {
                    Text(
                        "시급 ${row.hourlyRate.toRateText()}",
                        fontWeight =
                            FontWeight.SemiBold,
                    )
                }

                if (
                    row.scheduledMinutes ==
                    null
                ) {
                    item {
                        BillingNumberField(
                            value =
                                uiState.dailyHours,

                            onValueChange =
                                onDailyHoursChange,

                            label =
                                "일일 돌봄 시간",
                        )
                    }

                    item {
                        BillingNumberField(
                            value =
                                uiState.careDays,

                            onValueChange =
                                onCareDaysChange,

                            label =
                                "돌봄 일수",
                        )
                    }
                } else {
                    item {
                        Text(
                            text =
                                "승인된 배정 정보 기준 근무시간 ${row.scheduledMinutes.toHourText()}을 자동 적용합니다.",

                            color =
                                MaterialTheme
                                    .colorScheme
                                    .onSurfaceVariant,
                        )
                    }
                }

                item {
                    BillingNumberField(
                        value =
                            uiState.nightHours,

                        onValueChange =
                            onNightHoursChange,

                        label =
                            "야간 가산 시간",
                    )
                }

                item {
                    BillingNumberField(
                        value =
                            uiState.holidayHours,

                        onValueChange =
                            onHolidayHoursChange,

                        label =
                            "휴일 가산 시간",
                    )
                }

                item {
                    BillingNumberField(
                        value =
                            uiState.platformFeeRate,

                        onValueChange =
                            onPlatformFeeRateChange,

                        label =
                            "플랫폼 수수료율 (%)",
                    )
                }

                item {
                    Text(
                        "기본 시간: ${calculation.baseHours.toDisplayNumber()}시간",
                    )

                    Text(
                        "기본 돌봄 비용: ${calculation.baseAmount.toWonText()}",
                    )

                    Text(
                        "야간 가산: ${calculation.nightAmount.toWonText()}",
                    )

                    Text(
                        "휴일 가산: ${calculation.holidayAmount.toWonText()}",
                    )

                    Text(
                        "플랫폼 수수료: ${calculation.platformFeeAmount.toWonText()}",
                    )

                    Text(
                        text =
                            "예상 합계: ${calculation.total.toWonText()}",

                        style =
                            MaterialTheme
                                .typography
                                .titleMedium,

                        fontWeight =
                            FontWeight.Bold,

                        color =
                            MaterialTheme
                                .colorScheme
                                .primary,
                    )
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
    )
}

@Composable
private fun BillingNumberField(
    value:
        String,

    onValueChange:
        (String) -> Unit,

    label:
        String,
) {
    OutlinedTextField(
        value =
            value,

        onValueChange =
            onValueChange,

        modifier =
            Modifier.fillMaxWidth(),

        label = {
            Text(
                label,
            )
        },

        singleLine =
            true,
    )
}

@Composable
private fun BillingPaymentDialog(
    row:
        GuardianBillingCostPreview,

    onDismiss:
        () -> Unit,
) {
    AlertDialog(
        onDismissRequest =
            onDismiss,

        title = {
            Text(
                "결제 안내",
                fontWeight =
                    FontWeight.Bold,
            )
        },

        text = {
            Text(
                "${row.patientName} 환자의 청구 금액 계산은 가능하지만 현재 실제 결제 완료 저장 API는 연결되어 있지 않습니다. 결제 기능은 후속 단계에서 연동합니다.",
            )
        },

        confirmButton = {
            TextButton(
                onClick =
                    onDismiss,
            ) {
                Text(
                    "확인",
                )
            }
        },
    )
}

private fun GuardianBillingFilter.label():
    String {

    return when (
        this
    ) {
        GuardianBillingFilter.ALL ->
            "전체"

        GuardianBillingFilter.IN_PROGRESS ->
            "진행중"

        GuardianBillingFilter.COMPLETED ->
            "완료"

        GuardianBillingFilter.WAITING ->
            "요청/대기"
    }
}

private fun String.billingStatusLabel():
    String {

    return when (
        this
    ) {
        "REQUESTED" ->
            "요청"

        "ACCEPTED" ->
            "수락"

        "ACTIVE" ->
            "진행"

        "COMPLETED" ->
            "완료"

        "REJECTED" ->
            "거절"

        "CANCELLED" ->
            "취소"

        else ->
            this
    }
}

private fun Double?.toRateText():
    String {

    val value =
        this
            ?.takeIf {
                it >
                    0.0
            }
            ?: return "미설정"

    return "${NumberFormat.getNumberInstance(Locale.KOREA).format(value)}원"
}

private fun Int.toHourText():
    String {

    val hours =
        this /
            60.0

    return "${hours.toDisplayNumber()}시간"
}

private fun Double.toDisplayNumber():
    String {

    return if (
        this %
        1.0 ==
        0.0
    ) {
        toInt()
            .toString()
    } else {
        String.format(
            Locale.KOREA,
            "%.1f",
            this,
        )
    }
}

private fun Long.toWonText():
    String {

    return "${NumberFormat.getNumberInstance(Locale.KOREA).format(this)}원"
}