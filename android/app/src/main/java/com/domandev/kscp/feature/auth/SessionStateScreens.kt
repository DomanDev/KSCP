package com.domandev.kscp.feature.auth

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp

@Composable
fun SessionLoadingScreen(
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .fillMaxSize()
            .systemBarsPadding(),
        contentAlignment =
            Alignment.Center,
    ) {
        Column(
            horizontalAlignment =
                Alignment.CenterHorizontally,
        ) {
            CircularProgressIndicator()

            Spacer(
                modifier =
                    Modifier.height(20.dp),
            )

            Text(
                text =
                    "로그인 상태를 확인하고 있습니다.",
                style =
                    MaterialTheme
                        .typography
                        .bodyLarge,
            )
        }
    }
}

@Composable
fun SessionRestoreErrorScreen(
    message: String,
    onRetry: () -> Unit,
    onContinueWithoutSession: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .systemBarsPadding()
            .padding(24.dp),
        verticalArrangement =
            Arrangement.Center,
        horizontalAlignment =
            Alignment.CenterHorizontally,
    ) {
        Text(
            text =
                "로그인 상태 확인 실패",
            style =
                MaterialTheme
                    .typography
                    .headlineSmall,
            fontWeight =
                FontWeight.Bold,
        )

        Spacer(
            modifier =
                Modifier.height(12.dp),
        )

        Text(
            text = message,
            modifier =
                Modifier.fillMaxWidth(),
            textAlign =
                TextAlign.Center,
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )

        Spacer(
            modifier =
                Modifier.height(28.dp),
        )

        Button(
            onClick = onRetry,
            modifier =
                Modifier.fillMaxWidth(),
        ) {
            Text("다시 시도")
        }

        Spacer(
            modifier =
                Modifier.height(12.dp),
        )

        OutlinedButton(
            onClick =
                onContinueWithoutSession,
            modifier =
                Modifier.fillMaxWidth(),
        ) {
            Text("로그인 화면으로")
        }
    }
}