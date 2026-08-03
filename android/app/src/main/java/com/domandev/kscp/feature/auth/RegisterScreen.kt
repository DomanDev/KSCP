package com.domandev.kscp.feature.auth

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.domandev.kscp.data.repository.AndroidUserRole

@Composable
fun RegisterScreen(
    uiState: AuthUiState,
    onNameChanged: (String) -> Unit,
    onEmailChanged: (String) -> Unit,
    onPasswordChanged: (String) -> Unit,
    onPasswordConfirmationChanged:
        (String) -> Unit,
    onRoleChanged:
        (AndroidUserRole) -> Unit,
    onTermsAgreementChanged:
        (Boolean) -> Unit,
    onPrivacyAgreementChanged:
        (Boolean) -> Unit,
    onRegisterClick: () -> Unit,
    onBackClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .systemBarsPadding()
            .imePadding()
            .verticalScroll(
                rememberScrollState(),
            )
            .padding(24.dp),
    ) {
        TextButton(
            onClick = onBackClick,
            enabled =
                !uiState.isLoading,
        ) {
            Text("← 로그인으로")
        }

        Spacer(
            modifier =
                Modifier.height(12.dp),
        )

        Text(
            text = "CareAdvisor",
            style =
                MaterialTheme
                    .typography
                    .headlineSmall,
            color =
                MaterialTheme
                    .colorScheme
                    .primary,
            fontWeight = FontWeight.Bold,
        )

        Spacer(
            modifier =
                Modifier.height(8.dp),
        )

        Text(
            text = "회원가입",
            style =
                MaterialTheme
                    .typography
                    .headlineLarge,
            fontWeight = FontWeight.Bold,
        )

        Spacer(
            modifier =
                Modifier.height(8.dp),
        )

        Text(
            text =
                "보호자 또는 간병인 역할을 선택해 계정을 만듭니다.",
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )

        Spacer(
            modifier =
                Modifier.height(24.dp),
        )

        Text(
            text = "역할",
            style =
                MaterialTheme
                    .typography
                    .labelLarge,
            fontWeight = FontWeight.SemiBold,
        )

        Spacer(
            modifier =
                Modifier.height(8.dp),
        )

        Row(
            modifier =
                Modifier.fillMaxWidth(),
            horizontalArrangement =
                Arrangement.spacedBy(12.dp),
        ) {
            FilterChip(
                selected =
                    uiState.registerRole ==
                        AndroidUserRole
                            .GUARDIAN,
                onClick = {
                    onRoleChanged(
                        AndroidUserRole
                            .GUARDIAN,
                    )
                },
                label = {
                    Text("보호자")
                },
                modifier = Modifier
                    .weight(1f)
                    .testTag(
                        "guardian_role",
                    ),
                enabled =
                    !uiState.isLoading,
            )

            FilterChip(
                selected =
                    uiState.registerRole ==
                        AndroidUserRole
                            .CAREGIVER,
                onClick = {
                    onRoleChanged(
                        AndroidUserRole
                            .CAREGIVER,
                    )
                },
                label = {
                    Text("간병인")
                },
                modifier = Modifier
                    .weight(1f)
                    .testTag(
                        "caregiver_role",
                    ),
                enabled =
                    !uiState.isLoading,
            )
        }

        Spacer(
            modifier =
                Modifier.height(20.dp),
        )

        OutlinedTextField(
            value =
                uiState.registerName,
            onValueChange =
                onNameChanged,
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text("이름")
            },
            enabled =
                !uiState.isLoading,
            singleLine = true,
        )

        Spacer(
            modifier =
                Modifier.height(14.dp),
        )

        OutlinedTextField(
            value =
                uiState.registerEmail,
            onValueChange =
                onEmailChanged,
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text("이메일")
            },
            placeholder = {
                Text("example@email.com")
            },
            keyboardOptions =
                KeyboardOptions(
                    keyboardType =
                        KeyboardType.Email,
                ),
            enabled =
                !uiState.isLoading,
            singleLine = true,
        )

        Spacer(
            modifier =
                Modifier.height(14.dp),
        )

        OutlinedTextField(
            value =
                uiState.registerPassword,
            onValueChange =
                onPasswordChanged,
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text("비밀번호")
            },
            supportingText = {
                Text(
                    "8자 이상, 영문과 숫자 포함",
                )
            },
            visualTransformation =
                PasswordVisualTransformation(),
            keyboardOptions =
                KeyboardOptions(
                    keyboardType =
                        KeyboardType.Password,
                ),
            enabled =
                !uiState.isLoading,
            singleLine = true,
        )

        Spacer(
            modifier =
                Modifier.height(14.dp),
        )

        OutlinedTextField(
            value =
                uiState
                    .registerPasswordConfirmation,
            onValueChange =
                onPasswordConfirmationChanged,
            modifier =
                Modifier.fillMaxWidth(),
            label = {
                Text("비밀번호 확인")
            },
            visualTransformation =
                PasswordVisualTransformation(),
            keyboardOptions =
                KeyboardOptions(
                    keyboardType =
                        KeyboardType.Password,
                ),
            enabled =
                !uiState.isLoading,
            singleLine = true,
        )

        Spacer(
            modifier =
                Modifier.height(20.dp),
        )

        AgreementRow(
            checked =
                uiState.agreedToTerms,
            label =
                "[필수] 이용약관에 동의합니다.",
            enabled =
                !uiState.isLoading,
            onCheckedChange =
                onTermsAgreementChanged,
        )

        AgreementRow(
            checked =
                uiState.agreedToPrivacy,
            label =
                "[필수] 개인정보 수집 및 이용에 동의합니다.",
            enabled =
                !uiState.isLoading,
            onCheckedChange =
                onPrivacyAgreementChanged,
        )

        uiState.errorMessage?.let {
            Spacer(
                modifier =
                    Modifier.height(12.dp),
            )

            Text(
                text = it,
                modifier =
                    Modifier.fillMaxWidth(),
                color =
                    MaterialTheme
                        .colorScheme
                        .error,
            )
        }

        Spacer(
            modifier =
                Modifier.height(24.dp),
        )

        Button(
            onClick = onRegisterClick,
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
                .testTag(
                    "register_button",
                ),
            enabled =
                !uiState.isLoading,
        ) {
            if (uiState.isLoading) {
                CircularProgressIndicator(
                    modifier =
                        Modifier.size(22.dp),
                    strokeWidth = 2.dp,
                )
            } else {
                Text(
                    "회원가입하고 시작하기",
                )
            }
        }

        Spacer(
            modifier =
                Modifier.height(24.dp),
        )
    }
}

@Composable
private fun AgreementRow(
    checked: Boolean,
    label: String,
    enabled: Boolean,
    onCheckedChange:
        (Boolean) -> Unit,
) {
    Row(
        modifier =
            Modifier.fillMaxWidth(),
        verticalAlignment =
            androidx.compose.ui
                .Alignment
                .CenterVertically,
    ) {
        Checkbox(
            checked = checked,
            onCheckedChange =
                onCheckedChange,
            enabled = enabled,
        )

        Text(
            text = label,
            modifier =
                Modifier.weight(1f),
            style =
                MaterialTheme
                    .typography
                    .bodyMedium,
        )
    }
}