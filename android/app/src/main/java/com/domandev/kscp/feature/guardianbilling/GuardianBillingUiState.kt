package com.domandev.kscp.feature.guardianbilling

import com.domandev.kscp.data.repository.GuardianBillingCostPreview
import com.domandev.kscp.data.repository.GuardianBillingSummary
import kotlin.math.round

enum class GuardianBillingFilter {
    ALL,
    IN_PROGRESS,
    COMPLETED,
    WAITING,
}

data class GuardianBillingCalculation(
    val baseHours:
        Double = 0.0,

    val baseAmount:
        Long = 0L,

    val nightAmount:
        Long = 0L,

    val holidayAmount:
        Long = 0L,

    val subtotal:
        Long = 0L,

    val platformFeeAmount:
        Long = 0L,

    val total:
        Long = 0L,
)

data class GuardianBillingUiState(
    val rows:
        List<GuardianBillingCostPreview> =
        emptyList(),

    val summary:
        GuardianBillingSummary =
        GuardianBillingSummary(),

    val selectedFilter:
        GuardianBillingFilter =
        GuardianBillingFilter.ALL,

    val selectedDetailId:
        String? = null,

    val selectedCalculationId:
        String? = null,

    val selectedPaymentId:
        String? = null,

    val dailyHours:
        String = "4",

    val careDays:
        String = "0",

    val nightHours:
        String = "0",

    val holidayHours:
        String = "0",

    val platformFeeRate:
        String = "0",

    val isLoading:
        Boolean = false,

    val hasLoaded:
        Boolean = false,

    val errorMessage:
        String? = null,
) {
    val visibleRows:
        List<GuardianBillingCostPreview>
        get() =
            when (
                selectedFilter
            ) {
                GuardianBillingFilter.ALL ->
                    rows

                GuardianBillingFilter.IN_PROGRESS ->
                    rows.filter {
                        it.status ==
                            "ACTIVE" ||
                            it.status ==
                            "ACCEPTED"
                    }

                GuardianBillingFilter.COMPLETED ->
                    rows.filter {
                        it.status ==
                            "COMPLETED"
                    }

                GuardianBillingFilter.WAITING ->
                    rows.filter {
                        it.status in
                            setOf(
                                "REQUESTED",
                                "REJECTED",
                                "CANCELLED",
                            )
                    }
            }

    val detailTarget:
        GuardianBillingCostPreview?
        get() =
            rows.firstOrNull {
                it.id ==
                    selectedDetailId
            }

    val calculationTarget:
        GuardianBillingCostPreview?
        get() =
            rows.firstOrNull {
                it.id ==
                    selectedCalculationId
            }

    val paymentTarget:
        GuardianBillingCostPreview?
        get() =
            rows.firstOrNull {
                it.id ==
                    selectedPaymentId
            }

    val calculation:
        GuardianBillingCalculation?
        get() {
            val row =
                calculationTarget
                    ?: return null

            val rate =
                row.hourlyRate
                    ?.takeIf {
                        it >
                            0.0
                    }
                    ?: 0.0

            val normalizedDailyHours =
                dailyHours
                    .toNonNegativeDouble()

            val normalizedCareDays =
                careDays
                    .toNonNegativeDouble()

            val normalizedNightHours =
                nightHours
                    .toNonNegativeDouble()

            val normalizedHolidayHours =
                holidayHours
                    .toNonNegativeDouble()

            val normalizedPlatformFeeRate =
                platformFeeRate
                    .toNonNegativeDouble()

            val baseHours =
                row.scheduledMinutes
                    ?.let {
                        it /
                            60.0
                    }
                    ?: (
                        normalizedDailyHours *
                            normalizedCareDays
                        )

            val baseAmount =
                round(
                    baseHours *
                        rate,
                )
                    .toLong()

            val nightAmount =
                round(
                    normalizedNightHours *
                        rate *
                        0.5,
                )
                    .toLong()

            val holidayAmount =
                round(
                    normalizedHolidayHours *
                        rate *
                        0.5,
                )
                    .toLong()

            val subtotal =
                baseAmount +
                    nightAmount +
                    holidayAmount

            val platformFeeAmount =
                round(
                    subtotal *
                        normalizedPlatformFeeRate /
                        100.0,
                )
                    .toLong()

            return GuardianBillingCalculation(
                baseHours =
                    baseHours,

                baseAmount =
                    baseAmount,

                nightAmount =
                    nightAmount,

                holidayAmount =
                    holidayAmount,

                subtotal =
                    subtotal,

                platformFeeAmount =
                    platformFeeAmount,

                total =
                    subtotal +
                        platformFeeAmount,
            )
        }
}

private fun String.toNonNegativeDouble():
    Double {

    return replace(
        ",",
        ".",
    )
        .toDoubleOrNull()
        ?.takeIf {
            it >=
                0.0
        }
        ?: 0.0
}