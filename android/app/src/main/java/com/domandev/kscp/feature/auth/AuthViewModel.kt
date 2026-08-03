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
import kotlinx.coroutines.Job
import retrofit2.HttpException

class AuthViewModel(
    private val authRepository: AuthRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(AuthUiState())

    val uiState: StateFlow<AuthUiState> =
        _uiState.asStateFlow()

    private var sessionRestoreJob:
        Job? = null

    init {
        restoreSession()
    }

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

    fun updateRegisterName(name: String) {
        _uiState.update {
            it.copy(
                registerName = name,
                errorMessage = null,
            )
        }
    }

    fun updateRegisterEmail(email: String) {
        _uiState.update {
            it.copy(
                registerEmail = email,
                errorMessage = null,
            )
        }
    }

    fun updateRegisterPassword(
        password: String,
    ) {
        _uiState.update {
            it.copy(
                registerPassword = password,
                errorMessage = null,
            )
        }
    }

    fun updateRegisterPasswordConfirmation(
        passwordConfirmation: String,
    ) {
        _uiState.update {
            it.copy(
                registerPasswordConfirmation =
                    passwordConfirmation,
                errorMessage = null,
            )
        }
    }

    fun updateRegisterRole(
        role: AndroidUserRole,
    ) {
        _uiState.update {
            it.copy(
                registerRole = role,
                errorMessage = null,
            )
        }
    }

    fun updateTermsAgreement(
        agreed: Boolean,
    ) {
        _uiState.update {
            it.copy(
                agreedToTerms = agreed,
                errorMessage = null,
            )
        }
    }

    fun updatePrivacyAgreement(
        agreed: Boolean,
    ) {
        _uiState.update {
            it.copy(
                agreedToPrivacy = agreed,
                errorMessage = null,
            )
        }
    }

    fun prepareRegistration() {
        _uiState.update {
            it.copy(
                registerName = "",
                registerEmail = "",
                registerPassword = "",
                registerPasswordConfirmation = "",
                registerRole =
                    AndroidUserRole.GUARDIAN,
                agreedToTerms = false,
                agreedToPrivacy = false,
                errorMessage = null,
            )
        }
    }

    fun clearError() {
        _uiState.update {
            it.copy(
                errorMessage = null,
            )
        }
    }

    fun restoreSession() {
        if (
            sessionRestoreJob
                ?.isActive == true
        ) {
            return
        }

        sessionRestoreJob =
            viewModelScope.launch {
                _uiState.update {
                    it.copy(
                        isSessionRestoring =
                            true,
                        sessionRestoreFailed =
                            false,
                        sessionErrorMessage =
                            null,
                        errorMessage = null,
                    )
                }

                try {
                    val user =
                        authRepository
                            .restoreSession()

                    if (user == null) {
                        _uiState.update {
                            it.copy(
                                isSessionRestoring =
                                    false,
                                sessionRestoreFailed =
                                    false,
                                sessionErrorMessage =
                                    null,
                                currentUser = null,
                                authenticatedRole =
                                    null,
                            )
                        }
                    } else {
                        completeAuthentication(
                            user,
                        )
                    }
                } catch (
                    exception: Exception
                ) {
                    _uiState.update {
                        it.copy(
                            isSessionRestoring =
                                false,
                            sessionRestoreFailed =
                                true,
                            sessionErrorMessage =
                                exception
                                    .toSessionRestoreMessage(),
                            currentUser = null,
                            authenticatedRole =
                                null,
                        )
                    }
                }
            }
    }

    fun continueWithoutStoredSession() {
        authRepository.logout()

        _uiState.value =
            AuthUiState(
                isSessionRestoring = false,
            )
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

        if (!isValidEmail(email)) {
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

    fun register() {
        val currentState =
            _uiState.value

        val name =
            currentState.registerName.trim()

        val email =
            currentState.registerEmail.trim()

        val password =
            currentState.registerPassword

        val passwordConfirmation =
            currentState
                .registerPasswordConfirmation

        if (name.length !in 2..50) {
            showError(
                "이름은 2자 이상 50자 이하로 입력해 주세요.",
            )
            return
        }

        if (!isValidEmail(email)) {
            showError(
                "올바른 이메일 주소를 입력해 주세요.",
            )
            return
        }

        if (password.length !in 8..128) {
            showError(
                "비밀번호는 8자 이상으로 입력해 주세요.",
            )
            return
        }

        if (!password.any { it.isLetter() }) {
            showError(
                "비밀번호에 영문을 포함해 주세요.",
            )
            return
        }

        if (!password.any { it.isDigit() }) {
            showError(
                "비밀번호에 숫자를 포함해 주세요.",
            )
            return
        }

        if (
            password !=
            passwordConfirmation
        ) {
            showError(
                "비밀번호 확인이 일치하지 않습니다.",
            )
            return
        }

        if (
            !currentState.agreedToTerms ||
            !currentState.agreedToPrivacy
        ) {
            showError(
                "필수 약관에 동의해 주세요.",
            )
            return
        }

        if (currentState.isLoading) {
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
                authRepository.register(
                    name = name,
                    email = email,
                    password = password,
                    role =
                        currentState
                            .registerRole,
                )

                val user =
                    try {
                        authRepository.login(
                            email = email,
                            password = password,
                        )
                    } catch (
                        exception: Exception
                    ) {
                        authRepository.logout()

                        _uiState.update {
                            it.copy(
                                email = email,
                                password = "",
                                isLoading = false,
                                errorMessage =
                                    "회원가입은 완료되었지만 자동 로그인에 실패했습니다. 로그인 화면에서 다시 로그인해 주세요.",
                            )
                        }

                        return@launch
                    }

                completeAuthentication(user)

            } catch (
                exception: Exception
            ) {
                authRepository.logout()

                _uiState.update {
                    it.copy(
                        isLoading = false,
                        errorMessage =
                            exception
                                .toRegisterUserMessage(),
                    )
                }
            }
        }
    }

    fun devLogin(
        role: AndroidUserRole,
    ) {
        executeAuthentication {
            authRepository.devLogin(role)
        }
    }

    fun updateCurrentUser(
        user: UserDto,
    ) {
        val role =
            AndroidUserRole.entries
                .firstOrNull {
                    it.apiValue == user.role
                }

        if (role == null) {
            return
        }

        _uiState.update {
            it.copy(
                currentUser = user,
                authenticatedRole = role,
            )
        }
    }

    fun logout() {
        authRepository.logout()

        _uiState.value =
            AuthUiState(
                isSessionRestoring = false,
            )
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

                completeAuthentication(user)

            } catch (
                exception: Exception
            ) {
                authRepository.logout()

                _uiState.update {
                    it.copy(
                        isLoading = false,
                        errorMessage =
                            exception
                                .toLoginUserMessage(),
                    )
                }
            }
        }
    }

    private fun completeAuthentication(
        user: UserDto,
    ) {
        val role =
            AndroidUserRole.entries
                .firstOrNull {
                    it.apiValue == user.role
                }

        if (role == null) {
            authRepository.logout()

            showError(
                "보호자 또는 간병인 계정만 앱에서 이용할 수 있습니다.",
            )
            return
        }

        _uiState.update {
            it.copy(
                isLoading = false,
                isSessionRestoring = false,
                sessionRestoreFailed = false,
                sessionErrorMessage = null,
                currentUser = user,
                authenticatedRole = role,
                password = "",
                registerPassword = "",
                registerPasswordConfirmation =
                    "",
                errorMessage = null,
            )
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

    private fun isValidEmail(
        email: String,
    ): Boolean {
        val emailPattern =
            Regex(
                "^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+$",
            )

        return emailPattern.matches(email)
    }

    private fun Exception.toLoginUserMessage():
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

    private fun Exception.toRegisterUserMessage():
        String {
        return when (this) {
            is HttpException -> {
                when (code()) {
                    400 ->
                        "회원가입 정보를 다시 확인해 주세요."

                    409 ->
                        "이미 사용 중인 이메일입니다."

                    422 ->
                        "이름, 이메일, 비밀번호 조건을 확인해 주세요."

                    429 ->
                        "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."

                    else ->
                        "회원가입 요청에 실패했습니다. 잠시 후 다시 시도해 주세요."
                }
            }

            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결과 백엔드 주소를 확인해 주세요."

            else ->
                "회원가입 처리 중 오류가 발생했습니다."
        }
    }

    private fun Exception
        .toSessionRestoreMessage():
        String {
        return when (this) {
            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요."

            is HttpException ->
                "로그인 상태를 확인하지 못했습니다. 서버 상태를 확인한 뒤 다시 시도해 주세요."

            else ->
                "로그인 상태를 불러오는 중 오류가 발생했습니다."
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