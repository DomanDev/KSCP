package com.domandev.kscp.feature.patient

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.heightIn
import androidx.compose.material3.OutlinedButton
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.ExpandLess
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material3.AlertDialogDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.text.font.FontWeight
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.repository.CaregiverPatientRepository
import com.domandev.kscp.data.repository.CaregiverSurveySummarySection
import androidx.compose.ui.unit.dp

@Composable
fun CaregiverPatientSurveySummaryDialog(
    patientId: String,
    patientRepository:
        CaregiverPatientRepository,
    onDismiss: () -> Unit,
) {
    val surveyViewModel:
        CaregiverPatientSurveySummaryViewModel =
        viewModel(
            key =
                "caregiver-patient-survey-$patientId",
            factory =
                CaregiverPatientSurveySummaryViewModel
                    .Factory(
                        patientId =
                            patientId,
                        patientRepository =
                            patientRepository,
                    ),
        )

    val uiState =
        surveyViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    LaunchedEffect(
        patientId,
    ) {
        surveyViewModel
            .load()
    }

    Dialog(
        onDismissRequest =
            onDismiss,
    ) {
        Surface(
            shape =
                RoundedCornerShape(24.dp),
            tonalElevation =
                AlertDialogDefaults.TonalElevation,
            modifier =
                Modifier.fillMaxWidth(),
        ) {
            Column {
                Row(
                    modifier =
                        Modifier
                            .fillMaxWidth()
                            .padding(
                                horizontal = 24.dp,
                                vertical = 20.dp,
                            ),
                    horizontalArrangement =
                        Arrangement.SpaceBetween,
                    verticalAlignment =
                        Alignment.Top,
                ) {
                    Column(
                        modifier =
                            Modifier.weight(1f),
                    ) {
                        Text(
                            text =
                                "${uiState.surveySummary?.patientName ?: "환자"} 설문 정보",
                            style =
                                MaterialTheme
                                    .typography
                                    .headlineSmall,
                        )

                        Spacer(
                            modifier =
                                Modifier.height(6.dp),
                        )

                        Text(
                            text =
                                "보호자가 등록한 설문 내용을 돌봄에 필요한 항목별로 정리했습니다.",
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

                    IconButton(
                        onClick =
                            onDismiss,
                    ) {
                        Icon(
                            imageVector =
                                Icons.Outlined.Close,
                            contentDescription =
                                "닫기",
                        )
                    }
                }

                HorizontalDivider()

                when {
                    uiState.isLoading &&
                        !uiState.hasLoaded -> {

                        Column(
                            modifier =
                                Modifier
                                    .fillMaxWidth()
                                    .padding(
                                        24.dp,
                                    ),

                            horizontalAlignment =
                                Alignment.CenterHorizontally,
                        ) {
                            CircularProgressIndicator()

                            Spacer(
                                modifier =
                                    Modifier.height(
                                        12.dp,
                                    ),
                            )

                            Text(
                                "설문 정보를 불러오는 중입니다.",
                            )
                        }
                    }

                    uiState.errorMessage !=
                        null -> {

                        Column(
                            modifier =
                                Modifier
                                    .fillMaxWidth()
                                    .padding(
                                        24.dp,
                                    ),

                            horizontalAlignment =
                                Alignment.CenterHorizontally,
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
                                        14.dp,
                                    ),
                            )

                            OutlinedButton(
                                onClick =
                                    surveyViewModel::load,
                            ) {
                                Text(
                                    "다시 시도",
                                )
                            }
                        }
                    }

                    uiState.surveySummary ==
                        null ||
                        uiState
                            .surveySummary
                            .sections
                            .isEmpty() -> {

                        Column(
                            modifier =
                                Modifier
                                    .fillMaxWidth()
                                    .padding(
                                        horizontal =
                                            24.dp,

                                        vertical =
                                            40.dp,
                                    ),

                            horizontalAlignment =
                                Alignment.CenterHorizontally,
                        ) {
                            Text(
                                text =
                                    "표시할 설문 정보가 없습니다.",

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .onSurfaceVariant,
                            )
                        }
                    }

                    else -> {
                        LazyColumn(
                            modifier =
                                Modifier
                                    .fillMaxWidth()
                                    .heightIn(
                                        max =
                                            480.dp,
                                    )
                                    .padding(
                                        horizontal =
                                            20.dp,

                                        vertical =
                                            18.dp,
                                    ),

                            verticalArrangement =
                                Arrangement.spacedBy(
                                    14.dp,
                                ),
                        ) {
                            items(
                                items =
                                    uiState
                                        .surveySummary
                                        .sections,

                                key = {
                                    it.title
                                },
                            ) {
                                section ->

                                SurveySectionCard(
                                    section =
                                        section,

                                    expanded =
                                        uiState
                                            .expandedSectionTitles
                                            .contains(
                                                section.title,
                                            ),

                                    onToggle = {
                                        surveyViewModel
                                            .toggleSection(
                                                section.title,
                                            )
                                    },
                                )
                            }
                        }
                    }
                }

                HorizontalDivider()

                Row(
                    modifier =
                        Modifier
                            .fillMaxWidth()
                            .padding(
                                horizontal =
                                    20.dp,

                                vertical =
                                    12.dp,
                            ),

                    horizontalArrangement =
                        Arrangement.End,
                ) {
                    TextButton(
                        onClick =
                            onDismiss,
                    ) {
                        Text(
                            "닫기",
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun SurveySectionCard(
    section:
        CaregiverSurveySummarySection,
    expanded:
        Boolean,
    onToggle: () -> Unit,
) {
    Surface(
        modifier =
            Modifier.fillMaxWidth(),

        shape =
            RoundedCornerShape(
                18.dp,
            ),

        color =
            MaterialTheme
                .colorScheme
                .surface,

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
        Column(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .clickable(
                        onClick =
                            onToggle,
                    )
                    .padding(20.dp),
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
                        section.title,
                    style =
                        MaterialTheme
                            .typography
                            .titleMedium,
                )

                Icon(
                    imageVector =
                        if (expanded) {
                            Icons.Outlined.ExpandLess
                        } else {
                            Icons.Outlined.ExpandMore
                        },
                    contentDescription =
                        null,
                )
            }

            if (expanded) {
                Spacer(
                    modifier =
                        Modifier.height(12.dp),
                )

                Column {
                    section.items
                        .forEachIndexed {
                            index,
                            item ->

                            if (
                                index >
                                0
                            ) {
                                HorizontalDivider(
                                    color =
                                        MaterialTheme
                                            .colorScheme
                                            .outlineVariant,
                                )
                            }

                            Row(
                                modifier =
                                    Modifier
                                        .fillMaxWidth()
                                        .padding(
                                            vertical =
                                                12.dp,
                                        ),

                                horizontalArrangement =
                                    Arrangement.spacedBy(
                                        12.dp,
                                    ),

                                verticalAlignment =
                                    Alignment.Top,
                            ) {
                                Text(
                                    text =
                                        item.label,

                                    modifier =
                                        Modifier.weight(
                                            0.38f,
                                        ),

                                    style =
                                        MaterialTheme
                                            .typography
                                            .bodySmall,

                                    fontWeight =
                                        FontWeight.SemiBold,

                                    color =
                                        MaterialTheme
                                            .colorScheme
                                            .onSurfaceVariant,
                                )

                                Text(
                                    text =
                                        item.value,

                                    modifier =
                                        Modifier.weight(
                                            0.62f,
                                        ),

                                    style =
                                        MaterialTheme
                                            .typography
                                            .bodyMedium,
                                )
                            }
                        }
                }
            }
        }
    }
}