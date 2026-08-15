package com.domandev.kscp.feature.patient

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.repository.CaregiverAssignment
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverPatientRepository
import com.domandev.kscp.ui.components.CareOutlinedCard
import java.time.LocalDate
import java.time.ZoneId

private data class PendingPatientAction(
    val assignmentId: String,
    val patientName: String,
    val action: CaregiverPatientAction,
)

@Composable
fun CaregiverPatientsScreen(
    patientRepository:
        CaregiverPatientRepository,

    assignmentRepository:
        CaregiverAssignmentRepository,

    onOpenRecords:
        (String) -> Unit,

    modifier:
        Modifier = Modifier,
) {
    val patientsViewModel:
        CaregiverPatientsViewModel =
        viewModel(
            factory =
                CaregiverPatientsViewModel
                    .Factory(
                        patientRepository =
                            patientRepository,

                        assignmentRepository =
                            assignmentRepository,
                    ),
        )

    val uiState =
        patientsViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    var selectedPatientId
        by rememberSaveable {
            mutableStateOf<String?>(
                null,
            )
        }

    var selectedSurveyPatientId
        by rememberSaveable {
            mutableStateOf<String?>(
                null,
            )
        }

    var pendingAction
        by remember {
            mutableStateOf<
                PendingPatientAction?
            >(
                null,
            )
        }

    val todayKey =
        remember {
            LocalDate.now(
                ZoneId.of(
                    "Asia/Seoul",
                ),
            ).toString()
        }

    LaunchedEffect(Unit) {
        patientsViewModel
            .loadPatients()
    }

    when {
        uiState.isLoading &&
            !uiState.hasLoaded -> {

            Column(
                modifier =
                    modifier
                        .fillMaxSize(),

                horizontalAlignment =
                    Alignment.CenterHorizontally,

                verticalArrangement =
                    Arrangement.Center,
            ) {
                CircularProgressIndicator()

                Spacer(
                    modifier =
                        Modifier.height(
                            12.dp,
                        ),
                )

                Text(
                    "담당 환자를 불러오는 중입니다.",
                )
            }
        }

        uiState.errorMessage !=
            null &&
            uiState.patients
                .isEmpty() -> {

            Column(
                modifier =
                    modifier
                        .fillMaxSize()
                        .padding(
                            24.dp,
                        ),

                horizontalAlignment =
                    Alignment.CenterHorizontally,

                verticalArrangement =
                    Arrangement.Center,
            ) {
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
                            16.dp,
                        ),
                )

                OutlinedButton(
                    onClick =
                        patientsViewModel::
                            loadPatients,
                ) {
                    Text("다시 시도")
                }
            }
        }

        else -> {
            LazyColumn(
                modifier =
                    modifier
                        .fillMaxSize()
                        .padding(
                            horizontal =
                                16.dp,
                        ),

                verticalArrangement =
                    Arrangement.spacedBy(
                        12.dp,
                    ),
            ) {
                item {
                    Spacer(
                        modifier =
                            Modifier.height(
                                4.dp,
                            ),
                    )

                    Text(
                        text =
                            "현재 담당 환자 ${uiState.patients.size}명",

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
                                4.dp,
                            ),
                    )

                    Text(
                        text =
                            "간병인은 환자를 등록하거나 수정하지 않고, 현재 담당 환자의 정보 조회와 돌봄 업무만 수행할 수 있습니다.",

                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,

                        style =
                            MaterialTheme
                                .typography
                                .bodySmall,
                    )

                    uiState
                        .successMessage
                        ?.let {
                            message ->

                            Spacer(
                                modifier =
                                    Modifier.height(
                                        10.dp,
                                    ),
                            )

                            Text(
                                text =
                                    message,

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .primary,

                                fontWeight =
                                    FontWeight.SemiBold,
                            )
                        }

                    uiState
                        .errorMessage
                        ?.let {
                            message ->

                            Spacer(
                                modifier =
                                    Modifier.height(
                                        10.dp,
                                    ),
                            )

                            Text(
                                text =
                                    message,

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .error,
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
                                        24.dp,
                                    ),

                                horizontalAlignment =
                                    Alignment.CenterHorizontally,
                            ) {
                                Text(
                                    text =
                                        "현재 담당 중인 환자가 없습니다.",

                                    fontWeight =
                                        FontWeight.SemiBold,
                                )

                                Spacer(
                                    modifier =
                                        Modifier.height(
                                            6.dp,
                                        ),
                                )

                                Text(
                                    text =
                                        "수락한 배정이 생기면 이곳에서 환자를 관리할 수 있습니다.",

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
                } else {
                    items(
                        items =
                            uiState.patients,

                        key = {
                            it.assignment.id
                        },
                    ) {
                        row ->

                        CaregiverManagedPatientCard(
                            row =
                                row,

                            todayKey =
                                todayKey,

                            isProcessing =
                                uiState
                                    .processingAssignmentId ==
                                    row.assignment.id,

                            onDetail = {
                                selectedPatientId =
                                    row.patient
                                        .patientId
                            },

                            onStart = {
                                pendingAction =
                                    PendingPatientAction(
                                        assignmentId =
                                            row.assignment.id,

                                        patientName =
                                            row.patient
                                                .patientName,

                                        action =
                                            CaregiverPatientAction
                                                .START,
                                    )
                            },

                            onOpenSurvey = {
                                selectedSurveyPatientId =
                                    row.patient
                                        .patientId
                            },

                            onOpenRecords = {
                                onOpenRecords(
                                    row.assignment.id,
                                )
                            },

                            onRequestCompletion = {
                                pendingAction =
                                    PendingPatientAction(
                                        assignmentId =
                                            row.assignment.id,

                                        patientName =
                                            row.patient
                                                .patientName,

                                        action =
                                            CaregiverPatientAction
                                                .REQUEST_COMPLETION,
                                    )
                            },
                        )
                    }
                }

                item {
                    Spacer(
                        modifier =
                            Modifier.height(
                                24.dp,
                            ),
                    )
                }
            }
        }
    }

    selectedPatientId
        ?.let {
            patientId ->

            val selectedRow =
                uiState.patients
                    .firstOrNull {
                        it.patient.patientId ==
                            patientId
                    }

            if (
                selectedRow !=
                null
            ) {
                CaregiverPatientDetailDialog(
                    patientId =
                        patientId,

                    patientRepository =
                        patientRepository,

                    onDismiss = {
                        selectedPatientId =
                            null
                    },
                )
            }
        }

    selectedSurveyPatientId
        ?.let {
            patientId ->
            CaregiverPatientSurveySummaryDialog(
                patientId =
                    patientId,
                patientRepository =
                    patientRepository,
                onDismiss = {
                    selectedSurveyPatientId =
                        null
                },
            )
        }

    pendingAction
        ?.let {
            pending ->

            PatientActionConfirmDialog(
                pending =
                    pending,

                onConfirm = {
                    pendingAction =
                        null

                    patientsViewModel
                        .performAction(
                            assignmentId =
                                pending
                                    .assignmentId,

                            action =
                                pending.action,
                        )
                },

                onDismiss = {
                    pendingAction =
                        null
                },
            )
        }
}

@Composable
private fun CaregiverManagedPatientCard(
    row:
        CaregiverManagedPatient,
    todayKey:
        String,
    isProcessing:
        Boolean,
    onDetail:
        () -> Unit,
    onStart:
        () -> Unit,
    onOpenSurvey:
        () -> Unit,
    onOpenRecords:
        () -> Unit,
    onRequestCompletion:
        () -> Unit,
) {
    val patient =
        row.patient

    val assignment =
        row.assignment

    val canStartToday =
        assignment.status ==
            CaregiverAssignment
                .STATUS_ACCEPTED &&
            assignment.startDate <=
            todayKey &&
            todayKey <=
            assignment.endDate

    val canRequestCompletion =
        assignment.status ==
            CaregiverAssignment
                .STATUS_ACTIVE &&
            !assignment
                .isCompletionRequested &&
            todayKey >=
            assignment.endDate

    CareOutlinedCard(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier =
                Modifier.padding(
                    18.dp,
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
                                4.dp,
                            ),
                    )

                    Text(
                        text =
                            listOf(
                                patient.birthDate
                                    .toAgeLabel(),

                                patient.gender
                                    .toCaregiverGenderLabel(),

                                patient.diagnosis
                                    ?.takeIf {
                                        it.isNotBlank()
                                    }
                                    ?: "진단 정보 없음",
                            ).joinToString(
                                " · ",
                            ),

                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,

                        style =
                            MaterialTheme
                                .typography
                                .bodySmall,
                    )
                }

                CaregiverPatientStatusBadge(
                    assignment =
                        assignment,
                )
            }

            Spacer(
                modifier =
                    Modifier.height(
                        12.dp,
                    ),
            )

            val careTags =
                listOfNotNull(
                    patient
                        .cognitiveStatus
                        ?.takeIf {
                            it.isNotBlank()
                        },

                    patient
                        .mobilityStatus
                        ?.takeIf {
                            it.isNotBlank()
                        },
                )

            if (
                careTags.isNotEmpty()
            ) {
                Spacer(
                    modifier =
                        Modifier.height(
                            4.dp,
                        ),
                )

                Text(
                    text =
                        careTags.joinToString(
                            " · ",
                        ),

                    style =
                        MaterialTheme
                            .typography
                            .bodySmall,

                    color =
                        MaterialTheme
                            .colorScheme
                            .primary,
                )
            }

            HorizontalDivider(
                modifier =
                    Modifier.padding(
                        vertical =
                            14.dp,
                    ),
            )

            PatientInfoRow(
                label =
                    "주소",

                value =
                    patient.address
                        ?.takeIf {
                            it.isNotBlank()
                        }
                        ?: "주소 정보 없음",
            )

            PatientInfoRow(
                label =
                    "보호자",

                value =
                    listOfNotNull(
                        patient.guardianName,
                        patient.guardianPhone,
                    )
                        .filter {
                            it.isNotBlank()
                        }
                        .joinToString(
                            " · ",
                        )
                        .ifBlank {
                            "정보 없음"
                        },
            )

            PatientInfoRow(
                label =
                    "배정 기간",

                value =
                    "${assignment.startDate} ~ ${assignment.endDate}",
            )

            Spacer(
                modifier =
                    Modifier.height(
                        14.dp,
                    ),
            )

            OutlinedButton(
                onClick =
                    onDetail,

                modifier =
                    Modifier.fillMaxWidth(),

                enabled =
                    !isProcessing,
            ) {
                Text("상세 보기")
            }

            when (
                assignment.status
            ) {
                CaregiverAssignment
                    .STATUS_ACCEPTED -> {

                    Spacer(
                        modifier =
                            Modifier.height(
                                8.dp,
                            ),
                    )

                    Button(
                        onClick =
                            onStart,

                        modifier =
                            Modifier.fillMaxWidth(),

                        enabled =
                            canStartToday &&
                            !isProcessing,
                    ) {
                        Text(
                            if (
                                isProcessing
                            ) {
                                "처리 중..."
                            } else {
                                "돌봄 시작"
                            },
                        )
                    }

                    if (
                        !canStartToday
                    ) {
                        Spacer(
                            modifier =
                                Modifier.height(
                                    6.dp,
                                ),
                        )

                        Text(
                            text =
                                "배정 기간에만 돌봄을 시작할 수 있습니다.",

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

                CaregiverAssignment
                    .STATUS_ACTIVE -> {

                        Spacer(
                            modifier =
                                Modifier.height(
                                    8.dp,
                                ),
                        )

                        OutlinedButton(
                            onClick =
                                onOpenSurvey,
                            modifier =
                                Modifier.fillMaxWidth(),
                            enabled =
                                !isProcessing &&
                                !assignment
                                    .isCompletionRequested,
                        ) {
                            Text("설문 요약")
                        }

                        Spacer(
                            modifier =
                                Modifier.height(
                                    8.dp,
                                ),
                        )

                        OutlinedButton(
                            onClick =
                                onOpenRecords,
                            modifier =
                                Modifier.fillMaxWidth(),
                            enabled =
                                !isProcessing &&
                                !assignment
                                    .isCompletionRequested,
                        ) {
                            Text("돌봄 기록")
                        }

                        if (
                            assignment
                                .isCompletionRequested
                        ) {
                            Spacer(
                                modifier =
                                    Modifier.height(
                                        8.dp,
                                    ),
                            )

                            OutlinedButton(
                                onClick = {},
                                modifier =
                                    Modifier.fillMaxWidth(),
                                enabled =
                                    false,
                            ) {
                                Text(
                                    "보호자 확인 대기",
                                )
                            }
                        } else if (
                            canRequestCompletion
                        ) {
                            Spacer(
                                modifier =
                                    Modifier.height(
                                        8.dp,
                                    ),
                            )

                            Button(
                                onClick =
                                    onRequestCompletion,

                                modifier =
                                    Modifier.fillMaxWidth(),

                                enabled =
                                    !isProcessing,
                            ) {
                                Text(
                                    if (
                                        isProcessing
                                    ) {
                                        "처리 중..."
                                    } else {
                                        "돌봄 완료"
                                    },
                                )
                            }
                        }
                    
                }
            }
        }
    }
}

@Composable
private fun PatientInfoRow(
    label:
        String,

    value:
        String,
) {
    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                .padding(
                    vertical =
                        4.dp,
                ),

        horizontalArrangement =
            Arrangement.SpaceBetween,
    ) {
        Text(
            text =
                label,

            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,

            modifier =
                Modifier.weight(
                    0.3f,
                ),
        )

        Text(
            text =
                value,

            modifier =
                Modifier.weight(
                    0.7f,
                ),

            fontWeight =
                FontWeight.Medium,
        )
    }
}

@Composable
private fun CaregiverPatientStatusBadge(
    assignment:
        CaregiverAssignment,
) {
    val isCompletionPending =
        assignment.status ==
            CaregiverAssignment
                .STATUS_ACTIVE &&
            assignment
                .isCompletionRequested

    val label =
        when {
            isCompletionPending ->
                "완료 확인 대기"

            assignment.status ==
                CaregiverAssignment
                    .STATUS_ACCEPTED ->
                "수락됨"

            assignment.status ==
                CaregiverAssignment
                    .STATUS_ACTIVE ->
                "진행중"

            else ->
                assignment.status
        }

    val containerColor =
        when {
            isCompletionPending ->
                Color(
                    0xFFFFFBEB,
                )

            assignment.status ==
                CaregiverAssignment
                    .STATUS_ACCEPTED ->
                Color(
                    0xFFF0FDF4,
                )

            else ->
                Color(
                    0xFFEFF6FF,
                )
        }

    val contentColor =
        when {
            isCompletionPending ->
                Color(
                    0xFFB45309,
                )

            assignment.status ==
                CaregiverAssignment
                    .STATUS_ACCEPTED ->
                Color(
                    0xFF15803D,
                )

            else ->
                Color(
                    0xFF2563EB,
                )
        }

    Surface(
        color =
            containerColor,

        contentColor =
            contentColor,

        shape =
            RoundedCornerShape(
                8.dp,
            ),

        border =
            BorderStroke(
                1.dp,
                contentColor.copy(
                    alpha =
                        0.25f,
                ),
            ),
    ) {
        Text(
            text =
                label,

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

            fontWeight =
                FontWeight.SemiBold,
        )
    }
}

@Composable
private fun PatientActionConfirmDialog(
    pending:
        PendingPatientAction,

    onConfirm:
        () -> Unit,

    onDismiss:
        () -> Unit,
) {
    val title =
        when (
            pending.action
        ) {
            CaregiverPatientAction.START ->
                "돌봄을 시작하시겠습니까?"

            CaregiverPatientAction
                .REQUEST_COMPLETION ->
                "돌봄 완료를 요청하시겠습니까?"
        }

    val message =
        when (
            pending.action
        ) {
            CaregiverPatientAction.START ->
                "${pending.patientName} 환자의 돌봄을 시작하면 상태가 '돌봄 진행 중'으로 변경됩니다."

            CaregiverPatientAction
                .REQUEST_COMPLETION ->
                "${pending.patientName} 환자의 돌봄 완료 확인을 보호자에게 요청합니다. 완료 요청 후에는 기록을 수정할 수 없습니다."
        }

    AlertDialog(
        onDismissRequest =
            onDismiss,

        title = {
            Text(title)
        },

        text = {
            Text(message)
        },

        confirmButton = {
            TextButton(
                onClick =
                    onConfirm,
            ) {
                Text("확인")
            }
        },

        dismissButton = {
            TextButton(
                onClick =
                    onDismiss,
            ) {
                Text("취소")
            }
        },
    )
}

private fun String?.toAgeLabel():
    String {

    val birthDate =
        this
            ?.trim()
            .orEmpty()

    if (
        birthDate.isBlank()
    ) {
        return "나이 미등록"
    }

    return runCatching {
        val birth =
            java.time.LocalDate
                .parse(
                    birthDate,
                )

        val today =
            java.time.LocalDate
                .now(
                    java.time.ZoneId.of(
                        "Asia/Seoul",
                    ),
                )

        val years =
            java.time.Period
                .between(
                    birth,
                    today,
                )
                .years
                .coerceAtLeast(0)

        "${years}세"
    }.getOrElse {
        "나이 미등록"
    }
}

private fun String?.toCaregiverGenderLabel():
    String {

    return when (
        this
            ?.trim()
            ?.uppercase()
    ) {
        "MALE",
        "M",
        "남",
        "남자",
        "남성" ->
            "남성"

        "FEMALE",
        "F",
        "여",
        "여자",
        "여성" ->
            "여성"

        "OTHER",
        "기타" ->
            "기타"

        else ->
            "성별 미등록"
    }
}