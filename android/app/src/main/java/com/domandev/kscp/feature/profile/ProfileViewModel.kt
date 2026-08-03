package com.domandev.kscp.feature.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.remote.dto.UserDto
import com.domandev.kscp.data.repository.AuthRepository
import java.io.IOException
import java.time.LocalDate
import java.time.format.DateTimeParseException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

class ProfileViewModel(
    private val authRepository: AuthRepository,
    initialUser: UserDto,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            initialUser.toProfileUiState(),
        )

    val uiState: StateFlow<ProfileUiState> =
        _uiState.asStateFlow()

    fun updateName(value: String) {
        updateForm {
            copy(name = value)
        }
    }

    fun updatePhone(value: String) {
        updateForm {
            copy(phone = value)
        }
    }

    fun updateBirthDate(value: String) {
        updateForm {
            copy(birthDate = value)
        }
    }

    fun updateGender(value: String) {
        updateForm {
            copy(gender = value)
        }
    }

    fun updateAddress(value: String) {
        updateForm {
            copy(address = value)
        }
    }

    fun saveProfile() {
        val currentState =
            _uiState.value

        if (currentState.isSaving) {
            return
        }

        val name =
            currentState.name.trim()

        val phone =
            currentState.phone.trim()

        val birthDate =
            currentState.birthDate.trim()

        val address =
            currentState.address.trim()

        if (name.length !in 1..50) {
            showError(
                "이름은 1자 이상 50자 이하로 입력해 주세요.",
            )
            return
        }

        if (phone.length > 30) {
            showError(
                "전화번호는 30자 이하로 입력해 주세요.",
            )
            return
        }

        if (address.length > 255) {
            showError(
                "주소는 255자 이하로 입력해 주세요.",
            )
            return
        }

        if (
            birthDate.isNotBlank() &&
            !isValidDate(birthDate)
        ) {
            showError(
                "생년월일을 YYYY-MM-DD 형식으로 입력해 주세요.",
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
                val updatedUser =
                    authRepository.updateProfile(
                        name = name,
                        phone =
                            phone.ifBlank {
                                null
                            },
                        birthDate =
                            birthDate.ifBlank {
                                null
                            },
                        gender =
                            currentState.gender
                                .ifBlank {
                                    null
                                },
                        address =
                            address.ifBlank {
                                null
                            },
                    )

                _uiState.update {
                    updatedUser
                        .toProfileUiState()
                        .copy(
                            successMessage =
                                "프로필이 저장되었습니다.",
                            updatedUser =
                                updatedUser,
                        )
                }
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

    fun consumeUpdatedUser() {
        _uiState.update {
            it.copy(
                updatedUser = null,
            )
        }
    }

    private fun updateForm(
        update:
            ProfileUiState.() ->
                ProfileUiState,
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

    private fun isValidDate(
        value: String,
    ): Boolean {
        return try {
            LocalDate.parse(value)
            true
        } catch (
            _: DateTimeParseException
        ) {
            false
        }
    }

    private fun Exception.toUserMessage():
        String {
        return when (this) {
            is HttpException -> {
                when (code()) {
                    400, 422 ->
                        "입력한 프로필 정보를 다시 확인해 주세요."

                    401, 403 ->
                        "로그인 정보가 만료되었습니다. 다시 로그인해 주세요."

                    404 ->
                        "사용자 프로필을 찾을 수 없습니다."

                    else ->
                        "프로필 저장에 실패했습니다."
                }
            }

            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            else ->
                "프로필 저장 중 오류가 발생했습니다."
        }
    }

    class Factory(
        private val authRepository:
            AuthRepository,
        private val initialUser:
            UserDto,
    ) : ViewModelProvider.Factory {

        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(
            modelClass: Class<T>,
        ): T {
            if (
                modelClass.isAssignableFrom(
                    ProfileViewModel::class.java,
                )
            ) {
                return ProfileViewModel(
                    authRepository =
                        authRepository,
                    initialUser =
                        initialUser,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}

private fun UserDto.toProfileUiState():
    ProfileUiState {
    return ProfileUiState(
        userId = id,
        email = email,
        role = role,
        name = name.orEmpty(),
        phone = phone.orEmpty(),
        birthDate = birthDate.orEmpty(),
        gender = gender.orEmpty(),
        address = address.orEmpty(),
    )
}