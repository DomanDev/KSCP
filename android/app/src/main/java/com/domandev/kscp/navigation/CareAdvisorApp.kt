package com.domandev.kscp.navigation

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.domandev.kscp.BuildConfig
import com.domandev.kscp.data.repository.AndroidUserRole
import com.domandev.kscp.feature.auth.AuthViewModel
import com.domandev.kscp.feature.auth.LoginScreen
import com.domandev.kscp.feature.home.CaregiverHomeScreen
import com.domandev.kscp.feature.home.GuardianHomeScreen

@Composable
fun CareAdvisorApp(
    authViewModel: AuthViewModel,
) {
    val navController =
        rememberNavController()

    val uiState =
        authViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    LaunchedEffect(
        uiState.authenticatedRole,
    ) {
        val destination =
            when (
                uiState.authenticatedRole
            ) {
                AndroidUserRole.GUARDIAN ->
                    AppDestination
                        .GUARDIAN_HOME

                AndroidUserRole.CAREGIVER ->
                    AppDestination
                        .CAREGIVER_HOME

                null -> null
            }

        if (destination != null) {
            navController.navigate(
                destination,
            ) {
                popUpTo(
                    AppDestination.LOGIN,
                ) {
                    inclusive = true
                }

                launchSingleTop = true
            }
        }
    }

    NavHost(
        navController = navController,
        startDestination =
            AppDestination.LOGIN,
    ) {
        composable(
            AppDestination.LOGIN,
        ) {
            LoginScreen(
                uiState = uiState,
                showDevLogin =
                    BuildConfig.DEBUG,
                onEmailChanged =
                    authViewModel::updateEmail,
                onPasswordChanged =
                    authViewModel::updatePassword,
                onLoginClick =
                    authViewModel::login,
                onDevLoginClick =
                    authViewModel::devLogin,
            )
        }

        composable(
            AppDestination
                .GUARDIAN_HOME,
        ) {
            GuardianHomeScreen(
                user =
                    uiState.currentUser,
                onLogout = {
                    authViewModel.logout()

                    navController.navigate(
                        AppDestination.LOGIN,
                    ) {
                        popUpTo(
                            AppDestination
                                .GUARDIAN_HOME,
                        ) {
                            inclusive = true
                        }

                        launchSingleTop =
                            true
                    }
                },
            )
        }

        composable(
            AppDestination
                .CAREGIVER_HOME,
        ) {
            CaregiverHomeScreen(
                user =
                    uiState.currentUser,
                onLogout = {
                    authViewModel.logout()

                    navController.navigate(
                        AppDestination.LOGIN,
                    ) {
                        popUpTo(
                            AppDestination
                                .CAREGIVER_HOME,
                        ) {
                            inclusive = true
                        }

                        launchSingleTop =
                            true
                    }
                },
            )
        }
    }
}