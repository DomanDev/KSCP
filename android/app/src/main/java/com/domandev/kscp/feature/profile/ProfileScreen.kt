package com.domandev.kscp.feature.profile

import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.remote.dto.UserDto
import com.domandev.kscp.data.repository.AuthRepository

@Composable
fun ProfileScreen(
    user: UserDto,
    roleLabel: String,
    authRepository: AuthRepository,
    onUserUpdated: (UserDto) -> Unit,
    onLogout: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val profileViewModel:
        ProfileViewModel =
        viewModel(
            key = "profile-${user.id}",
            factory =
                ProfileViewModel.Factory(
                    authRepository =
                        authRepository,
                    initialUser = user,
                ),
        )

    val uiState =
        profileViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    LaunchedEffect(
        uiState.updatedUser,
    ) {
        val updatedUser =
            uiState.updatedUser
                ?: return@LaunchedEffect

        onUserUpdated(updatedUser)
        profileViewModel
            .consumeUpdatedUser()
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
            text = "내 정보",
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
            text = "$roleLabel 계정",
            color =
                MaterialTheme
                    .colorScheme
                    .primary,
            fontWeight =
                FontWeight.SemiBold,
        )

        Spacer(
            modifier =
                Modifier.height(24.dp),
        )

        OutlinedTextField(
            value = uiState.email,
            onValueChange = {},
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text("이메일")
            },
            readOnly = true,
            enabled = false,
            singleLine = true,
        )

        Spacer(
            modifier =
                Modifier.height(14.dp),
        )

        OutlinedTextField(
            value = uiState.name,
            onValueChange =
                profileViewModel::updateName,
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text("이름")
            },
            enabled =
                !uiState.isSaving,
            singleLine = true,
        )

        Spacer(
            modifier =
                Modifier.height(14.dp),
        )

        OutlinedTextField(
            value = uiState.phone,
            onValueChange =
                profileViewModel::updatePhone,
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text("전화번호")
            },
            placeholder = {
                Text("010-0000-0000")
            },
            keyboardOptions =
                KeyboardOptions(
                    keyboardType =
                        KeyboardType.Phone,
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
            value = uiState.birthDate,
            onValueChange =
                profileViewModel::
                    updateBirthDate,
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text("생년월일")
            },
            placeholder = {
                Text("YYYY-MM-DD")
            },
            supportingText = {
                Text("예: 1990-01-01")
            },
            enabled =
                !uiState.isSaving,
            singleLine = true,
        )

        Spacer(
            modifier =
                Modifier.height(18.dp),
        )

        Text(
            text = "성별",
            style =
                MaterialTheme
                    .typography
                    .labelLarge,
            fontWeight =
                FontWeight.SemiBold,
        )

        Spacer(
            modifier =
                Modifier.height(8.dp),
        )

        Row(
            modifier =
                Modifier.fillMaxWidth(),
            horizontalArrangement =
                Arrangement.spacedBy(10.dp),
        ) {
            FilterChip(
                selected =
                    uiState.gender ==
                        "MALE",
                onClick = {
                    profileViewModel
                        .updateGender("MALE")
                },
                label = {
                    Text("남성")
                },
                enabled =
                    !uiState.isSaving,
            )

            FilterChip(
                selected =
                    uiState.gender ==
                        "FEMALE",
                onClick = {
                    profileViewModel
                        .updateGender("FEMALE")
                },
                label = {
                    Text("여성")
                },
                enabled =
                    !uiState.isSaving,
            )

            FilterChip(
                selected =
                    uiState.gender
                        .isBlank(),
                onClick = {
                    profileViewModel
                        .updateGender("")
                },
                label = {
                    Text("선택 안 함")
                },
                enabled =
                    !uiState.isSaving,
            )
        }

        Spacer(
            modifier =
                Modifier.height(14.dp),
        )

        OutlinedTextField(
            value = uiState.address,
            onValueChange =
                profileViewModel::
                    updateAddress,
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text("주소")
            },
            enabled =
                !uiState.isSaving,
            minLines = 2,
            maxLines = 3,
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
                profileViewModel::
                    saveProfile,
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
                .testTag(
                    "save_profile_button",
                ),
            enabled =
                !uiState.isSaving,
        ) {
            if (uiState.isSaving) {
                CircularProgressIndicator()
            } else {
                Text("프로필 저장")
            }
        }

        Spacer(
            modifier =
                Modifier.height(32.dp),
        )

        HorizontalDivider()

        Spacer(
            modifier =
                Modifier.height(20.dp),
        )

        OutlinedButton(
            onClick = onLogout,
            modifier =
                Modifier.fillMaxWidth(),
            enabled =
                !uiState.isSaving,
        ) {
            Text("로그아웃")
        }

        Spacer(
            modifier =
                Modifier.height(24.dp),
        )
    }
}