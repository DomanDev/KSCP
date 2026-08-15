package com.domandev.kscp.feature.guardiansurvey

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.data.repository.GuardianPatientSurveyDetail
import com.domandev.kscp.data.repository.GuardianPatientUpdateInput
import com.domandev.kscp.data.repository.GuardianSurvey
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import com.domandev.kscp.data.repository.GuardianSurveyUpdateInput
import com.domandev.kscp.feature.guardianpatient.GuardianPatientRegistrationFormState
import com.domandev.kscp.feature.guardianpatient.guardianPatientRegistrationSteps
import com.domandev.kscp.feature.guardianpatient.toPatientCreateInput
import com.domandev.kscp.feature.guardianpatient.toRegistrationFormState
import com.domandev.kscp.feature.guardianpatient.toRegistrationJson
import com.domandev.kscp.feature.guardianpatient.toSurveyAnswers
import com.domandev.kscp.feature.guardianpatient.validateRegistrationStep
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject
import retrofit2.HttpException

class GuardianSurveyViewModel(
    private val patientId:
        String,

    private val patientRepository:
        GuardianPatientRepository,

    private val surveyRepository:
        GuardianSurveyRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            GuardianSurveyUiState(),
        )

    val uiState:
        StateFlow<GuardianSurveyUiState> =
        _uiState.asStateFlow()

    /*
     * 기존 설문 수정 시작 시 서버에 저장된 원본 Form을 보관한다.
     *
     * 수정 중에는 _uiState.form만 변경하고 서버에는 저장하지 않는다.
     * - 수정 확인: PATCH 성공 후 원본 제거
     * - 수정 취소: originalEditForm으로 즉시 복구
     */
    private var originalEditForm:
        GuardianPatientRegistrationFormState? =
        null

    fun loadSurvey() {
        if (
            _uiState.value
                .isSubmitting
        ) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading =
                        true,

                    validationStepIndex =
                        null,

                    errorMessage =
                        null,

                    successMessage =
                        null,
                )
            }

            try {
                val existing =
                    surveyRepository
                        .getPatientSurveyOrNull(
                            patientId,
                        )

                if (
                    existing !=
                    null
                ) {
                    val survey =
                        surveyRepository
                            .getSurveyOrNull(
                                existing
                                    .response
                                    .surveyId,
                            )

                    _uiState.update {
                        it.copy(
                            patient =
                                existing.patient,

                            survey =
                                survey,

                            existingDetail =
                                existing,

                            /*
                             * 환자 등록 당시 patient.profile에 저장했던
                             * 8단계 전체 Form을 그대로 복원한다.
                             *
                             * GuardianPatient.toRegistrationFormState()는
                             * profile + 현재 Patient 최상위 필드를 병합한다.
                             */
                            form =
                                existing
                                    .patient
                                    .toRegistrationFormState(),

                            isLoading =
                                false,

                            isEditingExistingSurvey =
                                false,

                            hasEditDraftChanges =
                                false,

                            isSubmitting =
                                false,

                            validationStepIndex =
                                null,

                            errorMessage =
                                null,
                        )
                    }

                    originalEditForm =
                        null

                    return@launch
                }

                /*
                 * 기존 survey_response가 없는 환자도
                 * 기존 "설문 작성" 기능을 유지한다.
                 */
                val patient =
                    surveyRepository
                        .getPatient(
                            patientId,
                        )

                val activeSurvey =
                    surveyRepository
                        .getActiveSurvey()

                _uiState.update {
                    it.copy(
                        patient =
                            patient,

                        survey =
                            activeSurvey,

                        existingDetail =
                            null,

                        form =
                            patient
                                .toRegistrationFormState(),

                        isLoading =
                            false,

                        isEditingExistingSurvey =
                            false,

                        hasEditDraftChanges =
                            false,

                        isSubmitting =
                            false,

                        validationStepIndex =
                            null,

                        errorMessage =
                            null,
                    )
                }

                originalEditForm =
                    null
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isLoading =
                            false,

                        errorMessage =
                            exception
                                .toLoadMessage(),
                    )
                }
            }
        }
    }

    /*
     * 환자 등록 팝업과 설문 상세 팝업이
     * 동일한 GuardianPatientRegistrationFormState를 사용한다.
     *
     * 기존 설문:
     * - 읽기 전용 상태에서는 변경 차단
     * - 수정 버튼을 누른 뒤에만 변경 허용
     *
     * 아직 설문이 없는 환자:
     * - 바로 작성 가능
     */
    fun updateForm(
        transform:
            (
                GuardianPatientRegistrationFormState,
            ) -> GuardianPatientRegistrationFormState,
    ) {
        val state =
            _uiState.value

        if (
            state.isSubmitting ||
            (
                state.hasExistingSurvey &&
                !state.isEditingExistingSurvey
            )
        ) {
            return
        }

        _uiState.update {
            it.copy(
                form =
                    transform(
                        it.form,
                    ),

                hasEditDraftChanges =
                    if (
                        it.isEditingExistingSurvey
                    ) {
                        true
                    } else {
                        it.hasEditDraftChanges
                    },

                /*
                 * 사용자가 값을 다시 입력하면 이전 validation 위치 요청은
                 * 더 이상 유효하지 않으므로 초기화한다.
                 */
                validationStepIndex =
                    null,

                errorMessage =
                    null,

                successMessage =
                    null,
            )
        }
    }

    fun startExistingSurveyEdit() {
        val state =
            _uiState.value

        if (
            state.isSubmitting ||
            state.isEditingExistingSurvey
        ) {
            return
        }

        val detail =
            state.existingDetail
                ?: return

        /*
         * 기존 설문 정의를 가져오지 못한 경우에는
         * 답변 PATCH 시 question key를 안전하게 검증할 수 없으므로
         * 조회만 허용하고 수정은 막는다.
         */
        if (
            state.survey ==
            null
        ) {
            _uiState.update {
                it.copy(
                    errorMessage =
                        "기존 설문 정의를 불러오지 못해 수정할 수 없습니다.",
                )
            }

            return
        }

        /*
         * 수정 가능 여부는 Android에서 임의 계산하지 않고
         * 백엔드가 내려주는 canEdit 값을 그대로 사용한다.
         */
        if (
            !detail.canEdit
        ) {
            _uiState.update {
                it.copy(
                    errorMessage =
                        detail.editBlockReason
                            ?: "현재 설문은 수정할 수 없습니다.",
                )
            }

            return
        }

        originalEditForm =
            state.form

        _uiState.update {
            it.copy(
                isEditingExistingSurvey =
                    true,

                hasEditDraftChanges =
                    false,

                validationStepIndex =
                    null,

                errorMessage =
                    null,

                successMessage =
                    null,
            )
        }
    }

    fun cancelExistingSurveyEdit() {
        val state =
            _uiState.value

        if (
            state.isSubmitting ||
            !state.isEditingExistingSurvey
        ) {
            return
        }

        _uiState.update {
            it.copy(
                form =
                    originalEditForm
                        ?: it.form,

                isEditingExistingSurvey =
                    false,

                hasEditDraftChanges =
                    false,

                validationStepIndex =
                    null,

                errorMessage =
                    null,

                successMessage =
                    null,
            )
        }

        originalEditForm =
            null
    }

    /*
     * Dialog가 validationStepIndex를 읽고 해당 단계로 이동한 뒤 호출한다.
     * 같은 단계에서 다시 검증 실패했을 때도 새 이동 요청을 받을 수 있도록
     * null로 소비한다.
     */
    fun consumeValidationStepRequest() {
        if (
            _uiState.value
                .validationStepIndex ==
            null
        ) {
            return
        }

        _uiState.update {
            it.copy(
                validationStepIndex =
                    null,
            )
        }
    }

    /*
     * 기존 survey_response가 없는 환자의 설문 작성.
     *
     * 환자 등록 Form과 완전히 동일한 Form을 사용하므로
     * 8단계 전체 validation을 거친 뒤:
     * 1) Patient 기본 필드 + 전체 profile 갱신
     * 2) cognitive/mobility top-level 갱신
     * 3) Survey answers 제출
     */
    fun submitSurvey() {
        val state =
            _uiState.value

        if (
            state.isSubmitting ||
            state.hasExistingSurvey
        ) {
            return
        }

        val survey =
            state.survey
                ?: return

        val patient =
            state.patient
                ?: return

        val validationFailure =
            state.form
                .firstRegistrationValidationFailure()

        if (
            validationFailure !=
            null
        ) {
            showValidationFailure(
                stepIndex =
                    validationFailure.first,

                errors =
                    validationFailure.second,
            )

            return
        }

        val patientInput =
            state.form
                .toPatientCreateInput()

        val birthDate =
            patientInput.birthDate

        if (
            birthDate ==
            null
        ) {
            showValidationFailure(
                stepIndex =
                    GuardianRegistrationStepIndex.BASIC,

                errors =
                    listOf(
                        "생년월일을 확인해 주세요.",
                    ),
            )

            return
        }

        val cognitiveStatus =
            patientInput
                .cognitiveStatus

        if (
            cognitiveStatus ==
            null
        ) {
            showValidationFailure(
                stepIndex =
                    GuardianRegistrationStepIndex.HEALTH,

                errors =
                    listOf(
                        "인지 상태를 확인해 주세요.",
                    ),
            )

            return
        }

        val mobilityStatus =
            patientInput
                .mobilityStatus

        if (
            mobilityStatus ==
            null
        ) {
            showValidationFailure(
                stepIndex =
                    GuardianRegistrationStepIndex.HEALTH,

                errors =
                    listOf(
                        "이동 유형을 확인해 주세요.",
                    ),
            )

            return
        }

        val profile =
            state.form
                .toRegistrationJson()

        val answers =
            state.form
                .toSurveyAnswersFor(
                    survey,
                )

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isSubmitting =
                        true,

                    validationStepIndex =
                        null,

                    errorMessage =
                        null,

                    successMessage =
                        null,
                )
            }

            var patientBasicSaved =
                false

            var patientSurveyProfileSaved =
                false

            try {
                /*
                 * 기존 Patient의 기본 필드도 현재 Form 값과 맞춰 준다.
                 *
                 * phone은 환자 등록 Form의 설문 영역에 없으므로
                 * 기존 patient.phone을 보존한다.
                 */
                patientRepository
                    .updatePatient(
                        patientId =
                            patient.id,

                        input =
                            GuardianPatientUpdateInput(
                                name =
                                    patientInput.name,

                                birthDate =
                                    birthDate,

                                gender =
                                    patientInput.gender,

                                relation =
                                    patientInput.relation,

                                phone =
                                    patient.phone,

                                diagnosis =
                                    patientInput.diagnosis,

                                address =
                                    patientInput.address,

                                memo =
                                    patientInput.memo,

                                currentProfile =
                                    profile,
                            ),
                    )

                patientBasicSaved =
                    true

                val updatedPatient =
                    surveyRepository
                        .updatePatientSurveyProfile(
                            patientId =
                                patient.id,

                            cognitiveStatus =
                                cognitiveStatus,

                            mobilityStatus =
                                mobilityStatus,

                            profile =
                                profile,
                        )

                patientSurveyProfileSaved =
                    true

                val submittedResponse =
                    surveyRepository
                        .submitSurvey(
                            surveyId =
                                survey.id,

                            patientId =
                                patient.id,

                            answers =
                                answers,
                        )

                val loadedDetail =
                    try {
                        surveyRepository
                            .getPatientSurveyOrNull(
                                patient.id,
                            )
                    } catch (
                        _: Exception
                    ) {
                        null
                    }

                val detail =
                    loadedDetail
                        ?: GuardianPatientSurveyDetail(
                            patient =
                                updatedPatient,

                            response =
                                submittedResponse,

                            canEdit =
                                true,

                            editBlockReason =
                                null,
                        )

                _uiState.update {
                    it.copy(
                        patient =
                            detail.patient,

                        existingDetail =
                            detail,

                        form =
                            detail
                                .patient
                                .toRegistrationFormState(),

                        isSubmitting =
                            false,

                        isEditingExistingSurvey =
                            false,

                        hasEditDraftChanges =
                            false,

                        validationStepIndex =
                            null,

                        errorMessage =
                            null,

                        successMessage =
                            "환자 정보와 설문을 저장했습니다.",
                    )
                }

                originalEditForm =
                    null
            } catch (
                exception: Exception
            ) {
                val message =
                    exception
                        .toSubmitMessage()

                val partialSaveMessage =
                    when {
                        patientSurveyProfileSaved ->
                            "환자 정보는 저장되었지만 $message"

                        patientBasicSaved ->
                            "환자 기본정보는 저장되었지만 $message"

                        else ->
                            message
                    }

                _uiState.update {
                    it.copy(
                        isSubmitting =
                            false,

                        errorMessage =
                            partialSaveMessage,
                    )
                }
            }
        }
    }

    /*
     * 기존 설문 수정 확인.
     *
     * 변경 중에는 서버를 건드리지 않고 ViewModel의 form만 수정한다.
     * 이 함수가 호출될 때만 실제 PATCH를 수행한다.
     */
    fun submitExistingSurveyUpdate() {
        val state =
            _uiState.value

        if (
            state.isSubmitting ||
            !state.isEditingExistingSurvey
        ) {
            return
        }

        val detail =
            state.existingDetail
                ?: return

        val survey =
            state.survey
                ?: run {
                    _uiState.update {
                        it.copy(
                            errorMessage =
                                "기존 설문 정의를 불러오지 못해 수정할 수 없습니다.",
                        )
                    }

                    return
                }

        /*
         * 수정 모드 진입 후 서버 상태가 바뀔 수 있으므로
         * 현재 로컬 detail에서도 한 번 확인한다.
         *
         * 실제 최종 판정은 백엔드 PATCH의 409가 담당한다.
         */
        if (
            !detail.canEdit
        ) {
            _uiState.update {
                it.copy(
                    form =
                        originalEditForm
                            ?: it.form,

                    isEditingExistingSurvey =
                        false,

                    hasEditDraftChanges =
                        false,

                    validationStepIndex =
                        null,

                    errorMessage =
                        detail.editBlockReason
                            ?: "현재 설문은 수정할 수 없습니다.",
                )
            }

            originalEditForm =
                null

            return
        }

        val validationFailure =
            state.form
                .firstRegistrationValidationFailure()

        if (
            validationFailure !=
            null
        ) {
            showValidationFailure(
                stepIndex =
                    validationFailure.first,

                errors =
                    validationFailure.second,
            )

            return
        }

        val patientInput =
            state.form
                .toPatientCreateInput()

        val birthDate =
            patientInput.birthDate

        if (
            birthDate ==
            null
        ) {
            showValidationFailure(
                stepIndex =
                    GuardianRegistrationStepIndex.BASIC,

                errors =
                    listOf(
                        "생년월일을 확인해 주세요.",
                    ),
            )

            return
        }

        val cognitiveStatus =
            patientInput
                .cognitiveStatus

        if (
            cognitiveStatus ==
            null
        ) {
            showValidationFailure(
                stepIndex =
                    GuardianRegistrationStepIndex.HEALTH,

                errors =
                    listOf(
                        "인지 상태를 확인해 주세요.",
                    ),
            )

            return
        }

        val mobilityStatus =
            patientInput
                .mobilityStatus

        if (
            mobilityStatus ==
            null
        ) {
            showValidationFailure(
                stepIndex =
                    GuardianRegistrationStepIndex.HEALTH,

                errors =
                    listOf(
                        "이동 유형을 확인해 주세요.",
                    ),
            )

            return
        }

        val input =
            GuardianSurveyUpdateInput(
                responseId =
                    detail.response.id,

                name =
                    patientInput.name,

                birthDate =
                    birthDate,

                gender =
                    patientInput
                        .gender
                        .orEmpty(),

                relation =
                    patientInput
                        .relation
                        .orEmpty(),

                diagnosis =
                    patientInput
                        .diagnosis,

                cognitiveStatus =
                    cognitiveStatus,

                mobilityStatus =
                    mobilityStatus,

                address =
                    patientInput
                        .address
                        .orEmpty(),

                memo =
                    patientInput
                        .memo,

                /*
                 * 환자 등록 당시와 동일한 8단계 전체 Form 저장 형식.
                 */
                profile =
                    state.form
                        .toRegistrationJson(),

                /*
                 * 현재 설문 버전에 실제 존재하는 question key만 전송한다.
                 * 백엔드의 unknown question key 검증을 피하기 위한 처리다.
                 */
                answers =
                    state.form
                        .toSurveyAnswersFor(
                            survey,
                        ),
            )

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isSubmitting =
                        true,

                    validationStepIndex =
                        null,

                    errorMessage =
                        null,

                    successMessage =
                        null,
                )
            }

            try {
                val updated =
                    surveyRepository
                        .updateSurvey(
                            input,
                        )

                _uiState.update {
                    it.copy(
                        patient =
                            updated.patient,

                        existingDetail =
                            updated,

                        form =
                            updated
                                .patient
                                .toRegistrationFormState(),

                        isEditingExistingSurvey =
                            false,

                        hasEditDraftChanges =
                            false,

                        isSubmitting =
                            false,

                        validationStepIndex =
                            null,

                        errorMessage =
                            null,

                        successMessage =
                            "환자 정보와 설문 응답을 수정했습니다.",
                    )
                }

                originalEditForm =
                    null
            } catch (
                exception: Exception
            ) {
                if (
                    exception is HttpException &&
                    exception.code() ==
                    409
                ) {
                    val refreshed =
                        try {
                            surveyRepository
                                .getPatientSurveyOrNull(
                                    patientId,
                                )
                        } catch (
                            _: Exception
                        ) {
                            null
                        }

                    _uiState.update {
                        current ->

                        current.copy(
                            patient =
                                refreshed
                                    ?.patient
                                    ?: current.patient,

                            existingDetail =
                                refreshed
                                    ?: current.existingDetail,

                            /*
                             * 서버가 수정 불가를 최종 판정했으므로
                             * 수정 중이던 로컬 값은 버리고 서버의 최신값으로 복귀한다.
                             */
                            form =
                                refreshed
                                    ?.patient
                                    ?.toRegistrationFormState()
                                    ?: originalEditForm
                                    ?: current.form,

                            isEditingExistingSurvey =
                                false,

                            hasEditDraftChanges =
                                false,

                            isSubmitting =
                                false,

                            validationStepIndex =
                                null,

                            errorMessage =
                                refreshed
                                    ?.editBlockReason
                                    ?: "AI 케어 스케줄 생성이 시작된 설문은 수정할 수 없습니다.",

                            successMessage =
                                null,
                        )
                    }

                    originalEditForm =
                        null

                    return@launch
                }

                /*
                 * 일반 네트워크/검증 오류는 수정 모드를 유지한다.
                 * 사용자는 값을 고쳐 다시 '수정 확인'하거나
                 * '수정 취소'로 원본을 복구할 수 있다.
                 */
                _uiState.update {
                    it.copy(
                        isSubmitting =
                            false,

                        errorMessage =
                            exception
                                .toUpdateMessage(),
                    )
                }
            }
        }
    }

    private fun showValidationFailure(
        stepIndex:
            Int,

        errors:
            List<String>,
    ) {
        _uiState.update {
            it.copy(
                validationStepIndex =
                    stepIndex,

                errorMessage =
                    errors
                        .joinToString(
                            separator =
                                "\n",
                        ),

                successMessage =
                    null,
            )
        }
    }

    class Factory(
        private val patientId:
            String,

        private val patientRepository:
            GuardianPatientRepository,

        private val surveyRepository:
            GuardianSurveyRepository,
    ) : ViewModelProvider.Factory {

        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel>
            create(
                modelClass:
                    Class<T>,
            ): T {

            if (
                modelClass
                    .isAssignableFrom(
                        GuardianSurveyViewModel::
                            class.java,
                    )
            ) {
                return GuardianSurveyViewModel(
                    patientId =
                        patientId,

                    patientRepository =
                        patientRepository,

                    surveyRepository =
                        surveyRepository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}

/*
 * 환자 등록에서 사용하는 단계별 validation을
 * 설문 수정에서도 그대로 재사용한다.
 */
private fun GuardianPatientRegistrationFormState
    .firstRegistrationValidationFailure():
    Pair<
        Int,
        List<String>
    >? {

    guardianPatientRegistrationSteps
        .forEachIndexed {
            index,
            step ->

            val errors =
                validateRegistrationStep(
                    step,
                )

            if (
                errors.isNotEmpty()
            ) {
                return index to
                    errors
            }
        }

    return null
}

/*
 * GuardianPatientRegistrationFormState.toSurveyAnswers()는
 * 등록 Form에서 Survey API로 보내는 전체 후보 answer map을 만든다.
 *
 * 기존 설문이 과거 버전일 수 있으므로 현재 응답이 속한
 * Survey에 실제 존재하는 question key만 남겨 전송한다.
 */
private fun GuardianPatientRegistrationFormState
    .toSurveyAnswersFor(
        survey:
            GuardianSurvey,
    ): JsonObject {

    val allAnswers =
        toSurveyAnswers()

    val allowedKeys =
        survey.questions
            .mapTo(
                mutableSetOf(),
            ) {
                it.key
            }

    return JsonObject(
        allAnswers
            .filterKeys {
                it in
                    allowedKeys
            },
    )
}

/*
 * guardianPatientRegistrationSteps의 현재 고정 순서:
 * 0 BASIC
 * 1 CONTACT
 * 2 HOME
 * 3 HEALTH
 * 4 MEDICATION
 * 5 ROUTINE
 * 6 COGNITIVE
 * 7 WORK
 *
 * 숫자를 코드 곳곳에 직접 흩뿌리지 않기 위한 최소 상수다.
 */
private object GuardianRegistrationStepIndex {
    const val BASIC =
        0

    const val HEALTH =
        3
}

private fun Exception.toLoadMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "설문 정보를 불러올 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                401, 403 ->
                    "설문 정보를 조회할 권한이 없거나 로그인 정보가 만료되었습니다."

                404 ->
                    "환자 또는 현재 사용할 수 있는 설문 정보를 찾을 수 없습니다."

                else ->
                    "설문 정보를 불러오지 못했습니다."
            }

        else ->
            "설문 정보를 불러오는 중 오류가 발생했습니다."
    }
}

private fun Exception.toSubmitMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "설문을 저장할 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                400 ->
                    "필수 문항 또는 입력 형식을 다시 확인해 주세요."

                401, 403 ->
                    "환자 정보 또는 설문을 저장할 권한이 없거나 로그인 정보가 만료되었습니다."

                404 ->
                    "환자 또는 활성 설문 정보를 찾을 수 없습니다."

                422 ->
                    "환자 필수정보 또는 설문 데이터 형식을 확인해 주세요."

                else ->
                    "설문 저장에 실패했습니다."
            }

        else ->
            "설문을 저장하는 중 오류가 발생했습니다."
    }
}

private fun Exception.toUpdateMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "설문을 수정할 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                400 ->
                    "필수 문항 또는 설문 입력값을 다시 확인해 주세요."

                401, 403 ->
                    "설문을 수정할 권한이 없거나 로그인 정보가 만료되었습니다."

                404 ->
                    "수정할 환자 또는 설문 정보를 찾을 수 없습니다."

                409 ->
                    "AI 케어 스케줄 생성이 시작된 설문은 수정할 수 없습니다."

                422 ->
                    "환자 필수정보 또는 설문 데이터 형식을 확인해 주세요."

                else ->
                    "설문 수정에 실패했습니다."
            }

        else ->
            "설문을 수정하는 중 오류가 발생했습니다."
    }
}
