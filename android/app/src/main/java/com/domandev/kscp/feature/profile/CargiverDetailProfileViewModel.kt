package com.domandev.kscp.feature.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.CaregiverProfile
import com.domandev.kscp.data.repository.CaregiverRepository
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

class CaregiverDetailProfileViewModel(
    private val caregiverRepository:
        CaregiverRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            CaregiverDetailProfileUiState(),
        )

    val uiState:
        StateFlow<CaregiverDetailProfileUiState> =
        _uiState.asStateFlow()

    init {
        loadProfile()
    }

    fun loadProfile() {
        if (_uiState.value.isLoading) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading = true,
                    errorMessage = null,
                    successMessage = null,
                )
            }

            try {
                val profile =
                    caregiverRepository
                        .getMyProfile()

                _uiState.value =
                    profile.toUiState()

            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        errorMessage =
                            exception
                                .toUserMessage(),
                    )
                }
            }
        }
    }

    fun updateExperienceYears(
        value: String,
    ) {
        updateForm {
            copy(
                experienceYears =
                    value.filter(
                        Char::isDigit,
                    ),
            )
        }
    }

    fun updateIntroduction(
        value: String,
    ) {
        updateForm {
            copy(introduction = value)
        }
    }

    fun updateServices(
        value: String,
    ) {
        updateForm {
            copy(services = value)
        }
    }

    fun updateServiceRegions(
        value: String,
    ) {
        updateForm {
            copy(serviceRegions = value)
        }
    }

    fun updateLanguages(
        value: String,
    ) {
        updateForm {
            copy(languages = value)
        }
    }

    fun updateCertifications(
        value: String,
    ) {
        updateForm {
            copy(certifications = value)
        }
    }

    fun updatePreferredWorkTypes(
        value: String,
    ) {
        updateForm {
            copy(
                preferredWorkTypes = value,
            )
        }
    }

    fun updateBaseHourlyRate(
        value: String,
    ) {
        updateForm {
            copy(
                baseHourlyRate =
                    value.filter(
                        Char::isDigit,
                    ),
            )
        }
    }

    fun saveProfile() {
        val state =
            _uiState.value

        if (state.isSaving) {
            return
        }

        val experienceYears =
            state.experienceYears
                .toIntOrNull()

        val baseHourlyRate =
            state.baseHourlyRate
                .toIntOrNull()

        if (
            experienceYears == null ||
            experienceYears !in 0..80
        ) {
            showError(
                "경력은 0년 이상 80년 이하로 입력해 주세요.",
            )
            return
        }

        if (
            baseHourlyRate == null ||
            baseHourlyRate < 0
        ) {
            showError(
                "기본 시급을 올바르게 입력해 주세요.",
            )
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isSaving = true,
                    errorMessage = null,
                    successMessage = null,
                )
            }

            try {
                val updatedProfile =
                    caregiverRepository
                        .updateMyProfile(
                            experienceYears =
                                experienceYears,
                            introduction =
                                state.introduction
                                    .trim(),
                            services =
                                parseList(
                                    state.services,
                                ),
                            serviceRegions =
                                parseList(
                                    state.serviceRegions,
                                ),
                            languages =
                                parseList(
                                    state.languages,
                                ),
                            certifications =
                                parseList(
                                    state.certifications,
                                ),
                            preferredWorkTypes =
                                parseList(
                                    state
                                        .preferredWorkTypes,
                                ),
                            baseHourlyRate =
                                baseHourlyRate,
                        )

                _uiState.value =
                    updatedProfile
                        .toUiState()
                        .copy(
                            successMessage =
                                "간병인 정보가 저장되었습니다.",
                        )

            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isSaving = false,
                        errorMessage =
                            exception
                                .toUserMessage(),
                    )
                }
            }
        }
    }

    private fun updateForm(
        update:
            CaregiverDetailProfileUiState.() ->
                CaregiverDetailProfileUiState,
    ) {
        _uiState.update {
            it.update().copy(
                errorMessage = null,
                successMessage = null,
            )
        }
    }

    private fun showError(
        message: String,
    ) {
        _uiState.update {
            it.copy(
                isSaving = false,
                errorMessage = message,
                successMessage = null,
            )
        }
    }

    private fun parseList(
        value: String,
    ): List<String> {
        return value
            .split(",", "\n")
            .map(String::trim)
            .filter(String::isNotBlank)
            .distinct()
    }

    private fun Exception.toUserMessage():
        String {
        return when (this) {
            is HttpException -> {
                when (code()) {
                    400, 422 ->
                        "입력한 간병인 정보를 다시 확인해 주세요."

                    401, 403 ->
                        "로그인 정보가 만료되었습니다."

                    404 ->
                        "간병인 프로필을 찾을 수 없습니다."

                    else ->
                        "간병인 정보 요청에 실패했습니다."
                }
            }

            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            else ->
                "간병인 정보를 처리하는 중 오류가 발생했습니다."
        }
    }

    class Factory(
        private val caregiverRepository:
            CaregiverRepository,
    ) : ViewModelProvider.Factory {

        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(
            modelClass: Class<T>,
        ): T {
            if (
                modelClass.isAssignableFrom(
                    CaregiverDetailProfileViewModel::
                        class.java,
                )
            ) {
                return CaregiverDetailProfileViewModel(
                    caregiverRepository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}

private fun CaregiverProfile.toUiState():
    CaregiverDetailProfileUiState {
    return CaregiverDetailProfileUiState(
        experienceYears =
            experienceYears.toString(),
        introduction =
            introduction,
        services =
            services.joinToString(", "),
        serviceRegions =
            serviceRegions.joinToString(", "),
        languages =
            languages.joinToString(", "),
        certifications =
            certifications.joinToString(", "),
        preferredWorkTypes =
            preferredWorkTypes
                .joinToString(", "),
        baseHourlyRate =
            baseHourlyRate
                .substringBefore("."),
        rating = rating,
        reviewCount = reviewCount,
        status = status,
        isLoading = false,
        isSaving = false,
        hasLoaded = true,
    )
}