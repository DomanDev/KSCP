package com.domandev.kscp.feature.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.remote.dto.UserDto
import com.domandev.kscp.data.repository.AndroidUserRole
import com.domandev.kscp.data.repository.AuthRepository
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

class AuthViewModel(
    private val authRepository: AuthRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(AuthUiState())

    val uiState: StateFlow<AuthUiState> =
        _uiState.asStateFlow()

    fun updateEmail(email: String) {
        _uiState.update {
            it.copy(
                email = email,
                errorMessage = null,
            )
        }
    }

    fun updatePassword(password: String) {
        _uiState.update {
            it.copy(
                password = password,
                errorMessage = null,
            )
        }
    }

    fun login() {
        val email =
            _uiState.value.email.trim()

        val password =
            _uiState.value.password

        if (
            email.isBlank() ||
            password.isBlank()
        ) {
            showError(
                "이메일과 비밀번호를 모두 입력해 주세요.",
            )
            return
        }

        if (!email.contains("@")) {
            showError(
                "올바른 이메일 주소를 입력해 주세요.",
            )
            return
        }

        executeAuthentication {
            authRepository.login(
                email = email,
                password = password,
            )
        }
    }

    fun devLogin(
        role: AndroidUserRole,
    ) {
        executeAuthentication {
            authRepository.devLogin(role)
        }
    }

    fun logout() {
        authRepository.logout()

        _uiState.value =
            AuthUiState()
    }

    private fun executeAuthentication(
        request: suspend () -> UserDto,
    ) {
        if (_uiState.value.isLoading) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading = true,
                    errorMessage = null,
                )
            }

            try {
                val user = request()

                val role =
                    AndroidUserRole.entries
                        .firstOrNull {
                            it.apiValue ==
                                user.role
                        }

                if (role == null) {
                    authRepository.logout()

                    showError(
                        "보호자 또는 간병인 계정만 앱에서 이용할 수 있습니다.",
                    )
                    return@launch
                }

                _uiState.update {
                    it.copy(
                        isLoading = false,
                        currentUser = user,
                        authenticatedRole = role,
                        password = "",
                    )
                }
            } catch (exception: Exception) {
                authRepository.logout()

                _uiState.update {
                    it.copy(
                        isLoading = false,
                        errorMessage =
                            exception.toUserMessage(),
                    )
                }
            }
        }
    }

    private fun showError(
        message: String,
    ) {
        _uiState.update {
            it.copy(
                isLoading = false,
                errorMessage = message,
            )
        }
    }

    private fun Exception.toUserMessage():
        String {
        return when (this) {
            is HttpException -> {
                when (code()) {
                    401 ->
                        "이메일 또는 비밀번호를 확인해 주세요."

                    403 ->
                        "현재 사용할 수 없는 계정이거나 테스트 로그인이 비활성화되어 있습니다."

                    404 ->
                        "요청한 사용자 정보를 찾지 못했습니다."

                    429 ->
                        "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."

                    else ->
                        "서버 요청에 실패했습니다. 잠시 후 다시 시도해 주세요."
                }
            }

            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결과 백엔드 주소를 확인해 주세요."

            else ->
                "로그인 처리 중 오류가 발생했습니다."
        }
    }

    class Factory(
        private val authRepository:
            AuthRepository,
    ) : ViewModelProvider.Factory {

        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(
            modelClass: Class<T>,
        ): T {
            if (
                modelClass.isAssignableFrom(
                    AuthViewModel::class.java,
                )
            ) {
                return AuthViewModel(
                    authRepository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}