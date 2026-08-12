package com.domandev.kscp

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.feature.auth.AuthViewModel
import com.domandev.kscp.navigation.CareAdvisorApp
import com.domandev.kscp.ui.theme.CareAdvisorTheme

class MainActivity : ComponentActivity() {

    override fun onCreate(
        savedInstanceState: Bundle?,
    ) {
        super.onCreate(savedInstanceState)

        enableEdgeToEdge()

        val application =
            application as
                CareAdvisorApplication

        val authRepository =
            application
                .container
                .authRepository

        val caregiverRepository =
            application
                .container
                .caregiverRepository
        
        val assignmentRepository =
            application
                .container
                .caregiverAssignmentRepository

        val careRecordRepository =
            application
                .container
                .caregiverCareRecordRepository

        val patientRepository =
            application
                .container
                .caregiverPatientRepository
        
        val guardianSurveyRepository =
            application
                .container
                .guardianSurveyRepository

        val guardianPatientRepository =
            application
                .container
                .guardianPatientRepository

        val guardianCaregiverRepository =
            application
                .container
                .guardianCaregiverRepository

        val notificationRepository =
            application
                .container
                .notificationRepository

        setContent {
            val authViewModel:
                AuthViewModel =
                viewModel(
                    factory =
                        AuthViewModel.Factory(
                            authRepository,
                        ),
                )

            CareAdvisorTheme {
                CareAdvisorApp(
                    authViewModel =
                        authViewModel,
                    authRepository =
                        authRepository,
                    caregiverRepository =
                        caregiverRepository,
                    assignmentRepository =
                        assignmentRepository,
                    careRecordRepository =
                        careRecordRepository,
                    patientRepository =
                        patientRepository,
                    guardianPatientRepository =
                        guardianPatientRepository,
                    guardianSurveyRepository =
                        guardianSurveyRepository,
                    guardianCaregiverRepository =
                        guardianCaregiverRepository,
                    notificationRepository =
                        notificationRepository,
                )
            }
        }
    }
}