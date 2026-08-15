package com.domandev.kscp.feature.record

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverCareRecordRepository
import com.domandev.kscp.data.repository.CaregiverPatientRepository

private enum class RecordMode(
    val label: String,
) {
    CHECKLIST("오늘 체크리스트"),
    DAILY_RECORD("일일 돌봄 기록"),
}

@Composable
fun CaregiverRecordHubScreen(
    assignmentRepository:
        CaregiverAssignmentRepository,
    patientRepository:
        CaregiverPatientRepository,
    careRecordRepository:
        CaregiverCareRecordRepository,
    preselectedAssignmentId:
        String? = null,
    preselectedChecklistAssignmentId:
        String? = null,
    modifier:
        Modifier = Modifier,
) {
    var selectedMode by
        rememberSaveable {
            mutableStateOf(
                RecordMode.CHECKLIST,
            )
        }

    LaunchedEffect(
        preselectedAssignmentId,
        preselectedChecklistAssignmentId,
    ) {
        selectedMode =
            when {
                /*
                * 환자 관리 → 돌봄 기록
                */
                preselectedAssignmentId !=
                    null ->
                    RecordMode.DAILY_RECORD

                /*
                * 홈 오늘 체크리스트
                * → 환자 카드 클릭
                */
                preselectedChecklistAssignmentId !=
                    null ->
                    RecordMode.CHECKLIST

                /*
                * 일반 기록 메뉴
                */
                else ->
                    RecordMode.CHECKLIST
            }
    }

    Column(
        modifier =
            modifier.fillMaxSize(),
    ) {
        Row(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .padding(
                        horizontal = 18.dp,
                        vertical = 10.dp,
                    ),
            horizontalArrangement =
                Arrangement.spacedBy(
                    10.dp,
                ),
        ) {
            RecordMode.entries
                .forEach {
                    mode ->

                    FilterChip(
                        selected =
                            selectedMode ==
                                mode,
                        onClick = {
                            selectedMode =
                                mode
                        },
                        label = {
                            Text(
                                mode.label,
                            )
                        },
                    )
                }
        }

        HorizontalDivider(
            color =
                MaterialTheme
                    .colorScheme
                    .outlineVariant,
        )

        Box(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .weight(1f),
        ) {
            when (selectedMode) {
                RecordMode.CHECKLIST ->
                    CaregiverChecklistScreen(
                        assignmentRepository =
                            assignmentRepository,

                        patientRepository =
                            patientRepository,

                        careRecordRepository =
                            careRecordRepository,

                        preselectedAssignmentId =
                            preselectedChecklistAssignmentId,

                        modifier =
                            Modifier.fillMaxSize(),
                    )

                RecordMode.DAILY_RECORD ->
                    CaregiverDailyRecordScreen(
                        assignmentRepository =
                            assignmentRepository,

                        careRecordRepository =
                            careRecordRepository,

                        preselectedAssignmentId =
                            preselectedAssignmentId,

                        modifier =
                            Modifier.fillMaxSize(),
                    )
            }
        }
    }
}