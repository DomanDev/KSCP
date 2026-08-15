package com.domandev.kscp.feature.guardianpatient

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

@Composable
internal fun GuardianAssignmentSummaryCard(
    caregiverName:
        String?,

    periodText:
        String?,

    emptyMessage:
        String = "현재 배정된 간병인이 없습니다.",

    supportingText:
        String? = null,

    action:
        @Composable () -> Unit,

    modifier:
        Modifier = Modifier,
) {
    Surface(
        modifier =
            modifier.fillMaxWidth(),

        color =
            MaterialTheme
                .colorScheme
                .surface,

        shape =
            RoundedCornerShape(
                14.dp,
            ),

        border =
            BorderStroke(
                width =
                    1.dp,

                color =
                    MaterialTheme
                        .colorScheme
                        .outlineVariant,
            ),
    ) {
        Row(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .padding(
                        horizontal =
                            12.dp,

                        vertical =
                            11.dp,
                    ),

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
                        4.dp,
                    ),
            ) {
                Text(
                    text =
                        "간병인 배정",

                    style =
                        MaterialTheme
                            .typography
                            .labelMedium,

                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,

                    fontWeight =
                        FontWeight.SemiBold,
                )

                if (
                    caregiverName !=
                    null
                ) {
                    Text(
                        text =
                            caregiverName,

                        fontWeight =
                            FontWeight.Bold,
                    )

                    periodText
                        ?.let {
                            period ->

                            Text(
                                text =
                                    period,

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
                } else {
                    Text(
                        text =
                            emptyMessage,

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

                supportingText
                    ?.let {
                        message ->

                        Text(
                            text =
                                message,

                            style =
                                MaterialTheme
                                    .typography
                                    .bodySmall,

                            color =
                                MaterialTheme
                                    .colorScheme
                                    .tertiary,

                            fontWeight =
                                FontWeight.SemiBold,
                        )
                    }
            }

            androidx.compose.foundation.layout.Spacer(
                modifier =
                    Modifier.width(
                        12.dp,
                    ),
            )

            /*
             * 버튼을 특정 Text 행에 맞추지 않고
             * 왼쪽 정보 Column 전체 높이의 중앙에 둔다.
             */
            Box(
                contentAlignment =
                    Alignment.Center,
            ) {
                action()
            }
        }
    }
}