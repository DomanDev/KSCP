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
import com.domandev.kscp.feature.auth.RegisterScreen
import com.domandev.kscp.feature.auth.SessionLoadingScreen
import com.domandev.kscp.feature.auth.SessionRestoreErrorScreen
import com.domandev.kscp.data.repository.AuthRepository
import com.domandev.kscp.feature.home.CaregiverAppShell
import com.domandev.kscp.feature.home.GuardianAppShell
import com.domandev.kscp.data.repository.CaregiverRepository
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverPatientRepository
import com.domandev.kscp.data.repository.CaregiverCareRecordRepository
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import com.domandev.kscp.data.repository.GuardianCaregiverRepository
import com.domandev.kscp.data.repository.NotificationRepository

@Composable
fun CareAdvisorApp(
    authViewModel: AuthViewModel,
    authRepository: AuthRepository,
    caregiverRepository: CaregiverRepository,
    assignmentRepository: CaregiverAssignmentRepository,
    patientRepository: CaregiverPatientRepository,
    careRecordRepository: CaregiverCareRecordRepository,
    guardianPatientRepository: GuardianPatientRepository,
    guardianSurveyRepository: GuardianSurveyRepository,
    guardianCaregiverRepository: GuardianCaregiverRepository,
    notificationRepository: NotificationRepository,
) {
    val navController =
        rememberNavController()

    val uiState =
        authViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    if (uiState.isSessionRestoring) {
        SessionLoadingScreen()
        return
    }

    if (uiState.sessionRestoreFailed) {
        SessionRestoreErrorScreen(
            message =
                uiState.sessionErrorMessage
                    ?: "로그인 상태를 확인하지 못했습니다.",
            onRetry =
                authViewModel::restoreSession,
            onContinueWithoutSession =
                authViewModel::
                    continueWithoutStoredSession,
        )
        return
    }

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
                onRegisterClick = {
                    authViewModel
                        .prepareRegistration()

                    navController.navigate(
                        AppDestination
                            .REGISTER,
                    )
                },
            )
        }

        composable(
            AppDestination.REGISTER,
        ) {
            RegisterScreen(
                uiState = uiState,
                onNameChanged =
                    authViewModel::
                        updateRegisterName,
                onEmailChanged =
                    authViewModel::
                        updateRegisterEmail,
                onPasswordChanged =
                    authViewModel::
                        updateRegisterPassword,
                onPasswordConfirmationChanged =
                    authViewModel::
                        updateRegisterPasswordConfirmation,
                onRoleChanged =
                    authViewModel::
                        updateRegisterRole,
                onTermsAgreementChanged =
                    authViewModel::
                        updateTermsAgreement,
                onPrivacyAgreementChanged =
                    authViewModel::
                        updatePrivacyAgreement,
                onRegisterClick =
                    authViewModel::register,
                onBackClick = {
                    authViewModel.clearError()

                    navController
                        .popBackStack()
                },
            )
        }

        composable(
            AppDestination.GUARDIAN_HOME,
        ) {
            val user =
                uiState.currentUser

            if (user == null) {
                SessionLoadingScreen()
            } else {
                GuardianAppShell(
                    user = user,
                    authRepository =
                        authRepository,
                    guardianPatientRepository =
                        guardianPatientRepository,
                    guardianSurveyRepository =
                        guardianSurveyRepository,
                    guardianCaregiverRepository =
                        guardianCaregiverRepository,
                    notificationRepository =
                        notificationRepository,
                    onUserUpdated =
                        authViewModel::
                            updateCurrentUser,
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

                            launchSingleTop = true
                        }
                    },
                )
            }
        }

        composable(
            AppDestination.CAREGIVER_HOME,
        ) {
            val user =
                uiState.currentUser

            if (user == null) {
                SessionLoadingScreen()
            } else {
                CaregiverAppShell(
                    user = user,
                    authRepository =
                        authRepository,
                    caregiverRepository =
                        caregiverRepository,
                    assignmentRepository =
                        assignmentRepository,
                    patientRepository =
                        patientRepository,
                    careRecordRepository =
                        careRecordRepository,
                    notificationRepository =
                        notificationRepository,
                    onUserUpdated =
                        authViewModel::
                            updateCurrentUser,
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

                            launchSingleTop = true
                        }
                    },
                )
            }
        }
    }
}