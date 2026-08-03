package com.domandev.kscp.feature.auth

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.material3.TextButton
import com.domandev.kscp.data.repository.AndroidUserRole

@Composable
fun LoginScreen(
    uiState: AuthUiState,
    showDevLogin: Boolean,
    onEmailChanged: (String) -> Unit,
    onPasswordChanged: (String) -> Unit,
    onLoginClick: () -> Unit,
    onDevLoginClick: (
        AndroidUserRole,
    ) -> Unit,
    onRegisterClick: () -> Unit,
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
        verticalArrangement =
            Arrangement.Center,
    ) {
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
            text = "로그인",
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
                "보호자 또는 간병인 계정으로 로그인해 주세요.",
            style =
                MaterialTheme
                    .typography
                    .bodyMedium,
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )

        Spacer(
            modifier =
                Modifier.height(28.dp),
        )

        OutlinedTextField(
            value = uiState.email,
            onValueChange =
                onEmailChanged,
            modifier =
                Modifier.fillMaxWidth(),
            enabled =
                !uiState.isLoading,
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
            singleLine = true,
        )

        Spacer(
            modifier =
                Modifier.height(16.dp),
        )

        OutlinedTextField(
            value = uiState.password,
            onValueChange =
                onPasswordChanged,
            modifier =
                Modifier.fillMaxWidth(),
            enabled =
                !uiState.isLoading,
            label = {
                Text("비밀번호")
            },
            visualTransformation =
                PasswordVisualTransformation(),
            keyboardOptions =
                KeyboardOptions(
                    keyboardType =
                        KeyboardType.Password,
                ),
            singleLine = true,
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
                style =
                    MaterialTheme
                        .typography
                        .bodyMedium,
            )
        }

        Spacer(
            modifier =
                Modifier.height(20.dp),
        )

        Button(
            onClick = onLoginClick,
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
                .testTag("login_button"),
            enabled =
                !uiState.isLoading,
        ) {
            if (uiState.isLoading) {
                CircularProgressIndicator()
            } else {
                Text("로그인")
            }
        }

        Spacer(
            modifier =
                Modifier.height(12.dp),
        )

        TextButton(
            onClick = onRegisterClick,
            modifier =
                Modifier.fillMaxWidth(),
            enabled =
                !uiState.isLoading,
        ) {
            Text("계정이 없으신가요? 회원가입")
        }
        
        if (showDevLogin) {
            Spacer(
                modifier =
                    Modifier.height(28.dp),
            )

            HorizontalDivider()

            Spacer(
                modifier =
                    Modifier.height(20.dp),
            )

            Text(
                text =
                    "개발용 테스트 로그인",
                modifier =
                    Modifier.fillMaxWidth(),
                textAlign =
                    TextAlign.Center,
                style =
                    MaterialTheme
                        .typography
                        .labelLarge,
            )

            Spacer(
                modifier =
                    Modifier.height(12.dp),
            )

            OutlinedButton(
                onClick = {
                    onDevLoginClick(
                        AndroidUserRole
                            .GUARDIAN,
                    )
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp)
                    .testTag(
                        "guardian_dev_login",
                    ),
                enabled =
                    !uiState.isLoading,
            ) {
                Text(
                    "보호자 테스트 로그인",
                )
            }

            Spacer(
                modifier =
                    Modifier.height(10.dp),
            )

            OutlinedButton(
                onClick = {
                    onDevLoginClick(
                        AndroidUserRole
                            .CAREGIVER,
                    )
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp)
                    .testTag(
                        "caregiver_dev_login",
                    ),
                enabled =
                    !uiState.isLoading,
            ) {
                Text(
                    "간병인 테스트 로그인",
                )
            }
        }
    }
}