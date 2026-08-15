package com.domandev.kscp.feature.guardianpatient

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.domandev.kscp.data.repository.GuardianCaregiverAssignment

private val careProgressSteps =
    listOf(
        "등록",
        "요청",
        "수락",
        "진행",
        "기록",
    )

fun findCurrentGuardianAssignment(
    assignments:
        List<GuardianCaregiverAssignment>,

    patientId:
        String,
): GuardianCaregiverAssignment? {

    return assignments
        .filter {
            it.patientId ==
                patientId &&
                it.status in
                setOf(
                    "REQUESTED",
                    "ACCEPTED",
                    "ACTIVE",
                )
        }
        .maxByOrNull {
            when (
                it.status
            ) {
                "ACTIVE" ->
                    3

                "ACCEPTED" ->
                    2

                "REQUESTED" ->
                    1

                else ->
                    0
            }
        }
}

fun resolveGuardianCareStatus(
    assignments:
        List<GuardianCaregiverAssignment>,

    patientId:
        String,

    fallbackStatus:
        String,
): String {

    val patientAssignments =
        assignments.filter {
            it.patientId ==
                patientId
        }

    findCurrentGuardianAssignment(
        assignments =
            assignments,

        patientId =
            patientId,
    )
        ?.let {
            return it.status
        }

    if (
        patientAssignments.any {
            it.status ==
                "COMPLETED"
        }
    ) {
        return "COMPLETED"
    }

    return when (
        fallbackStatus
            .trim()
            .uppercase()
    ) {
        "REQUESTED",
        "ACCEPTED",
        "ASSIGNED",
        "ACTIVE",
        "COMPLETED" ->
            fallbackStatus
                .trim()
                .uppercase()

        else ->
            "REGISTERED"
    }
}

fun String.toGuardianCareStatusLabel():
    String {

    return when (
        trim()
            .uppercase()
    ) {
        "REGISTERED" ->
            "환자 등록"

        "REQUESTED" ->
            "간병인 수락 대기"

        "ACCEPTED",
        "ASSIGNED" ->
            "간병인 수락 완료"

        "ACTIVE" ->
            "돌봄 진행 중"

        "COMPLETED",
        "DISCHARGED" ->
            "돌봄 완료"

        "REJECTED" ->
            "배정 요청 거절"

        "CANCELLED" ->
            "배정 요청 취소"

        else ->
            this
    }
}

private fun careStageIndex(
    status:
        String,
): Int {

    return when (
        status
            .trim()
            .uppercase()
    ) {
        "REQUESTED" ->
            1

        "ACCEPTED",
        "ASSIGNED" ->
            2

        "ACTIVE" ->
            3

        "COMPLETED",
        "DISCHARGED" ->
            4

        else ->
            0
    }
}

@Composable
fun GuardianCareProgress(
    status:
        String,

    modifier:
        Modifier = Modifier,

    showTitle:
        Boolean = true,
) {
    val currentStageIndex =
        careStageIndex(
            status,
        )

    val progressPercent =
        (
            currentStageIndex +
                1
            ) *
            20

    val progressFraction =
        progressPercent /
            100f

    Column(
        modifier =
            modifier
                .fillMaxWidth()
                .background(
                    color =
                        MaterialTheme
                            .colorScheme
                            .surface,

                    shape =
                        RoundedCornerShape(
                            18.dp,
                        ),
                )
                .border(
                    width =
                        1.dp,

                    color =
                        MaterialTheme
                            .colorScheme
                            .outline
                            .copy(
                                alpha =
                                    0.45f,
                            ),

                    shape =
                        RoundedCornerShape(
                            18.dp,
                        ),
                )
                .padding(
                    14.dp,
                ),

        verticalArrangement =
            Arrangement.spacedBy(
                10.dp,
            ),
    ) {
        if (
            showTitle
        ) {
            Row(
                modifier =
                    Modifier.fillMaxWidth(),

                horizontalArrangement =
                    Arrangement.SpaceBetween,
            ) {
                Text(
                    text =
                        "케어 진행 상태",

                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,
                )

                Text(
                    text =
                        "${progressPercent}%",

                    color =
                        MaterialTheme
                            .colorScheme
                            .primary,

                    fontWeight =
                        FontWeight.Bold,
                )
            }
        }

        Box(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .height(
                        8.dp,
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
                            progressFraction,
                        )
                        .fillMaxHeight()
                        .background(
                            MaterialTheme
                                .colorScheme
                                .primary,
                        ),
            )
        }

        Row(
            modifier =
                Modifier.fillMaxWidth(),

            horizontalArrangement =
                Arrangement.SpaceBetween,
        ) {
            careProgressSteps
                .forEachIndexed {
                    index,
                    step ->

                    val isCurrent =
                        index ==
                            currentStageIndex

                    val isCompleted =
                        index <
                            currentStageIndex

                    Text(
                        text =
                            step,

                        style =
                            MaterialTheme
                                .typography
                                .labelMedium,

                        fontWeight =
                            if (
                                isCurrent ||
                                isCompleted
                            ) {
                                FontWeight.Bold
                            } else {
                                FontWeight.Normal
                            },

                        color =
                            when {
                                isCurrent ->
                                    MaterialTheme
                                        .colorScheme
                                        .tertiary

                                isCompleted ->
                                    MaterialTheme
                                        .colorScheme
                                        .primary

                                else ->
                                    MaterialTheme
                                        .colorScheme
                                        .onSurfaceVariant
                                        .copy(
                                            alpha =
                                                0.55f,
                                        )
                            },
                    )
                }
        }
    }
}