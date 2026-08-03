package com.domandev.kscp

import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import com.domandev.kscp.feature.auth.AuthUiState
import com.domandev.kscp.feature.auth.RegisterScreen
import com.domandev.kscp.ui.theme.CareAdvisorTheme
import org.junit.Rule
import org.junit.Test

class RegisterScreenTest {

    @get:Rule
    val composeRule =
        createComposeRule()

    @Test
    fun registerScreenShowsGuardianAndCaregiverRoles() {
        composeRule.setContent {
            CareAdvisorTheme {
                RegisterScreen(
                    uiState =
                        AuthUiState(),
                    onNameChanged = {},
                    onEmailChanged = {},
                    onPasswordChanged = {},
                    onPasswordConfirmationChanged = {},
                    onRoleChanged = {},
                    onTermsAgreementChanged = {},
                    onPrivacyAgreementChanged = {},
                    onRegisterClick = {},
                    onBackClick = {},
                )
            }
        }

        composeRule
            .onNodeWithText("보호자")
            .assertIsDisplayed()

        composeRule
            .onNodeWithText("간병인")
            .assertIsDisplayed()

        composeRule
            .onNodeWithText(
                "회원가입하고 시작하기",
            )
            .assertIsDisplayed()

        composeRule
            .onAllNodesWithText("관리자")
            .assertCountEquals(0)
    }
}