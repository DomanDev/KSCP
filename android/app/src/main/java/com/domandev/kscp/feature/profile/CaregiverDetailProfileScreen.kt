package com.domandev.kscp.feature.profile

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.repository.CaregiverRepository

@Composable
fun CaregiverDetailProfileScreen(
    caregiverRepository:
        CaregiverRepository,
    modifier: Modifier = Modifier,
) {
    val profileViewModel:
        CaregiverDetailProfileViewModel =
        viewModel(
            factory =
                CaregiverDetailProfileViewModel
                    .Factory(
                        caregiverRepository,
                    ),
        )

    val uiState =
        profileViewModel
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

    Column(
        modifier = modifier
            .fillMaxSize()
            .imePadding()
            .verticalScroll(
                rememberScrollState(),
            )
            .padding(24.dp),
    ) {
        Text(
            text = "간병인 상세 정보",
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
                "배정 시 보호자가 확인하는 경력과 서비스 정보를 관리합니다.",
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )

        Spacer(
            modifier =
                Modifier.height(20.dp),
        )

        Row(
            modifier =
                Modifier.fillMaxWidth(),
            horizontalArrangement =
                Arrangement.spacedBy(16.dp),
        ) {
            Text(
                text =
                    "상태: ${uiState.status.ifBlank { "-" }}",
            )

            Text(
                text =
                    "평점: ${uiState.rating ?: "-"}",
            )

            Text(
                text =
                    "리뷰: ${uiState.reviewCount}개",
            )
        }

        Spacer(
            modifier =
                Modifier.height(24.dp),
        )

        OutlinedTextField(
            value =
                uiState.experienceYears,
            onValueChange =
                profileViewModel::
                    updateExperienceYears,
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text("경력 연수")
            },
            suffix = {
                Text("년")
            },
            keyboardOptions =
                KeyboardOptions(
                    keyboardType =
                        KeyboardType.Number,
                ),
            enabled =
                !uiState.isSaving,
            singleLine = true,
        )

        Spacer(
            modifier =
                Modifier.height(14.dp),
        )

        OutlinedTextField(
            value =
                uiState.introduction,
            onValueChange =
                profileViewModel::
                    updateIntroduction,
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text("자기소개")
            },
            enabled =
                !uiState.isSaving,
            minLines = 4,
            maxLines = 8,
        )

        Spacer(
            modifier =
                Modifier.height(14.dp),
        )

        ListTextField(
            label = "제공 서비스",
            value = uiState.services,
            placeholder =
                "신체, 이동, 복약, 인지, 정서",
            enabled = !uiState.isSaving,
            onValueChange =
                profileViewModel::
                    updateServices,
        )

        Spacer(
            modifier =
                Modifier.height(14.dp),
        )

        ListTextField(
            label = "활동 지역",
            value =
                uiState.serviceRegions,
            placeholder =
                "서울, 경기",
            enabled = !uiState.isSaving,
            onValueChange =
                profileViewModel::
                    updateServiceRegions,
        )

        Spacer(
            modifier =
                Modifier.height(14.dp),
        )

        ListTextField(
            label = "사용 언어",
            value = uiState.languages,
            placeholder =
                "한국어, 영어",
            enabled = !uiState.isSaving,
            onValueChange =
                profileViewModel::
                    updateLanguages,
        )

        Spacer(
            modifier =
                Modifier.height(14.dp),
        )

        ListTextField(
            label = "자격증",
            value =
                uiState.certifications,
            placeholder =
                "요양보호사, 간호조무사",
            enabled = !uiState.isSaving,
            onValueChange =
                profileViewModel::
                    updateCertifications,
        )

        Spacer(
            modifier =
                Modifier.height(14.dp),
        )

        ListTextField(
            label = "선호 근무 유형",
            value =
                uiState.preferredWorkTypes,
            placeholder =
                "방문형, 주간",
            enabled = !uiState.isSaving,
            onValueChange =
                profileViewModel::
                    updatePreferredWorkTypes,
        )

        Spacer(
            modifier =
                Modifier.height(14.dp),
        )

        OutlinedTextField(
            value =
                uiState.baseHourlyRate,
            onValueChange =
                profileViewModel::
                    updateBaseHourlyRate,
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text("기본 시급")
            },
            suffix = {
                Text("원")
            },
            keyboardOptions =
                KeyboardOptions(
                    keyboardType =
                        KeyboardType.Number,
                ),
            enabled =
                !uiState.isSaving,
            singleLine = true,
        )

        uiState.errorMessage?.let {
            Spacer(
                modifier =
                    Modifier.height(14.dp),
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
                    Modifier.height(14.dp),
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
                profileViewModel::saveProfile,
            modifier =
                Modifier
                    .fillMaxWidth()
                    .height(52.dp),
            enabled =
                !uiState.isSaving,
        ) {
            if (uiState.isSaving) {
                CircularProgressIndicator()
            } else {
                Text("간병인 정보 저장")
            }
        }

        Spacer(
            modifier =
                Modifier.height(24.dp),
        )
    }
}

@Composable
private fun ListTextField(
    label: String,
    value: String,
    placeholder: String,
    enabled: Boolean,
    onValueChange: (String) -> Unit,
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        modifier =
            Modifier.fillMaxWidth(),
        label = {
            Text(label)
        },
        placeholder = {
            Text(placeholder)
        },
        supportingText = {
            Text(
                "여러 항목은 쉼표로 구분해 주세요.",
            )
        },
        enabled = enabled,
        minLines = 2,
        maxLines = 3,
    )
}