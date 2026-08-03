package com.domandev.kscp

import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import com.domandev.kscp.feature.auth.AuthUiState
import com.domandev.kscp.feature.auth.LoginScreen
import com.domandev.kscp.ui.theme.CareAdvisorTheme
import org.junit.Rule
import org.junit.Test

class AuthScreenTest {

    @get:Rule
    val composeRule =
        createComposeRule()

    @Test
    fun loginScreenShowsOnlyGuardianAndCaregiverDevLogin() {
        composeRule.setContent {
            CareAdvisorTheme {
                LoginScreen(
                    uiState = AuthUiState(),
                    showDevLogin = true,
                    onEmailChanged = {},
                    onPasswordChanged = {},
                    onLoginClick = {},
                    onDevLoginClick = {},
                    onRegisterClick = {},
                )
            }
        }

        composeRule
            .onNodeWithText(
                "보호자 테스트 로그인",
            )
            .assertIsDisplayed()

        composeRule
            .onNodeWithText(
                "간병인 테스트 로그인",
            )
            .assertIsDisplayed()

        composeRule
            .onAllNodesWithText(
                "관리자 테스트 로그인",
            )
            .assertCountEquals(0)

        composeRule
            .onNodeWithText(
                "계정이 없으신가요? 회원가입",
            )
            .assertIsDisplayed()
    }
}