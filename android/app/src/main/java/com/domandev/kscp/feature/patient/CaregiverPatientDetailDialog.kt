package com.domandev.kscp.feature.patient

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.repository.CaregiverAssignedPatient
import com.domandev.kscp.data.repository.CaregiverPatientRepository
import com.domandev.kscp.data.repository.CaregiverSurveySummary

@Composable
fun CaregiverPatientDetailDialog(
    patientId: String,
    patientRepository:
        CaregiverPatientRepository,
    onDismiss: () -> Unit,
    showSurveySummary:
        Boolean,
) {
    val patientViewModel:
        CaregiverPatientDetailViewModel =
        viewModel(
            key =
                "caregiver-patient-$patientId-$showSurveySummary",
            factory =
                CaregiverPatientDetailViewModel
                    .Factory(
                        patientId =
                            patientId,
                        patientRepository =
                            patientRepository,
                        showSurveySummary =
                            showSurveySummary,
                    ),
        )

    val uiState =
        patientViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    AlertDialog(
        onDismissRequest =
            onDismiss,
        title = {
            Text("담당 환자 정보")
        },
        text = {
            Column(
                modifier =
                    Modifier.verticalScroll(
                        rememberScrollState(),
                    ),
            ) {
                when {
                    uiState.isLoading &&
                        !uiState.hasLoaded -> {
                        Row(
                            modifier =
                                Modifier
                                    .fillMaxWidth()
                                    .padding(
                                        vertical =
                                            28.dp,
                                    ),
                            horizontalArrangement =
                                Arrangement.Center,
                            verticalAlignment =
                                Alignment.CenterVertically,
                        ) {
                            CircularProgressIndicator()

                            Text(
                                text =
                                    "환자 정보를 불러오는 중입니다.",
                                modifier =
                                    Modifier.padding(
                                        start = 12.dp,
                                    ),
                            )
                        }
                    }

                    uiState.errorMessage != null -> {
                        Text(
                            text =
                                uiState
                                    .errorMessage,
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .error,
                        )

                        Spacer(
                            modifier =
                                Modifier.height(
                                    14.dp,
                                ),
                        )

                        Button(
                            onClick =
                                patientViewModel::load,
                            modifier =
                                Modifier.fillMaxWidth(),
                        ) {
                            Text("다시 시도")
                        }
                    }

                    uiState.patient != null -> {
                        PatientContent(
                            patient =
                                uiState.patient,
                            surveySummary =
                                uiState
                                    .surveySummary,
                            surveyMessage =
                                uiState
                                    .surveyMessage,
                            showSurveySummary =
                                showSurveySummary,
                        )
                    }
                }
            }
        },
        confirmButton = {
            TextButton(
                onClick =
                    onDismiss,
            ) {
                Text("닫기")
            }
        },
    )
}

@Composable
private fun PatientContent(
    patient:
        CaregiverAssignedPatient,

    surveySummary:
        CaregiverSurveySummary?,

    surveyMessage:
        String?,

    showSurveySummary:
        Boolean,
) {
    Text(
        text =
            patient.patientName,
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
                14.dp,
            ),
    )

    DetailSection(
        title = "기본 정보",
    ) {
        DetailRow(
            "생년월일",
            patient.birthDate
                ?: "정보 없음",
        )

        DetailRow(
            "성별",
            patient.gender
                .toGenderLabel(),
        )

        DetailRow(
            "환자 연락처",
            patient.patientPhone
                ?: "정보 없음",
        )

        DetailRow(
            "주소",
            patient.address
                ?: "정보 없음",
        )
    }

    DetailSection(
        title = "건강·돌봄 정보",
    ) {
        DetailRow(
            "진단",
            patient.diagnosis
                ?: "정보 없음",
        )

        DetailRow(
            "인지 상태",
            patient.cognitiveStatus
                ?: "정보 없음",
        )

        DetailRow(
            "거동 상태",
            patient.mobilityStatus
                ?: "정보 없음",
        )

        DetailRow(
            "환자 메모",
            patient.patientMemo
                ?: "등록된 메모가 없습니다.",
        )
    }

    DetailSection(
        title = "보호자 정보",
    ) {
        DetailRow(
            "보호자",
            patient.guardianName
                ?: "정보 없음",
        )

        DetailRow(
            "보호자 연락처",
            patient.guardianPhone
                ?: "정보 없음",
        )

        DetailRow(
            "관계",
            patient.relation
                ?: "정보 없음",
        )
    }

    DetailSection(
        title = "배정 정보",
    ) {
        DetailRow(
            "상태",
            patient.assignmentStatus
                .toAssignmentStatusLabel(),
        )

        DetailRow(
            "기간",
            "${patient.assignmentStartDate} ~ " +
                patient.assignmentEndDate,
        )

        DetailRow(
            "시급",
            patient.hourlyRate
                ?.let {
                    "$it 원"
                }
                ?: "협의",
        )

        DetailRow(
            "요청 메모",
            patient.assignmentMemo
                ?: "등록된 메모가 없습니다.",
        )
    }

    if (
        showSurveySummary
    ) {
        HorizontalDivider(
            modifier =
                Modifier.padding(
                    vertical = 16.dp,
                ),
        )

        Text(
            text = "최신 설문 요약",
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
                    10.dp,
                ),
        )

        if (
            surveySummary ==
            null
        ) {
            Text(
                text =
                    surveyMessage
                        ?: "저장된 설문 정보가 없습니다.",

                color =
                    MaterialTheme
                        .colorScheme
                        .onSurfaceVariant,
            )
        } else {
            surveySummary.sections
                .forEach {
                    section ->

                    Surface(
                        modifier =
                            Modifier
                                .fillMaxWidth()
                                .padding(
                                    bottom =
                                        10.dp,
                                ),

                        color =
                            MaterialTheme
                                .colorScheme
                                .surfaceVariant,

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
                        ) {
                            Text(
                                text =
                                    section.title,

                                fontWeight =
                                    FontWeight.Bold,
                            )

                            Spacer(
                                modifier =
                                    Modifier.height(
                                        8.dp,
                                    ),
                            )

                            section.items
                                .forEach {
                                    item ->

                                    DetailRow(
                                        label =
                                            item.label,

                                        value =
                                            item.value,
                                    )
                                }
                        }
                    }
                }
        }
    }
}

@Composable
private fun DetailSection(
    title: String,
    content:
        @Composable () -> Unit,
) {
    Text(
        text = title,
        style =
            MaterialTheme
                .typography
                .titleMedium,
        color =
            MaterialTheme
                .colorScheme
                .primary,
        fontWeight =
            FontWeight.Bold,
    )

    Spacer(
        modifier =
            Modifier.height(
                8.dp,
            ),
    )

    content()

    HorizontalDivider(
        modifier =
            Modifier.padding(
                vertical = 14.dp,
            ),
    )
}

@Composable
private fun DetailRow(
    label: String,
    value: String,
) {
    Column(
        modifier =
            Modifier.padding(
                bottom = 9.dp,
            ),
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

        Spacer(
            modifier =
                Modifier.height(
                    2.dp,
                ),
        )

        Text(
            text = value,
        )
    }
}

private fun String?.toGenderLabel():
    String {
    return when (this) {
        "MALE",
        "남",
        "남자",
        -> "남성"

        "FEMALE",
        "여",
        "여자",
        -> "여성"

        "OTHER",
        "기타",
        -> "기타"

        else ->
            "정보 없음"
    }
}

private fun String.toAssignmentStatusLabel():
    String {
    return when (this) {
        "ACCEPTED" ->
            "수락 완료"

        "ACTIVE" ->
            "돌봄 진행"

        else ->
            this
    }
}