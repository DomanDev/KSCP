package com.domandev.kscp.feature.guardianpatient

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.focusable
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp

private data class RegistrationFieldNavigation(
    val focusRequester:
        FocusRequester,

    val bringIntoViewRequester:
        BringIntoViewRequester,
)

private class RegistrationValidationUi(
    private val navigation:
        Map<
            GuardianPatientRegistrationField,
            RegistrationFieldNavigation,
        >,

    private val invalidFields:
        Set<GuardianPatientRegistrationField>,
) {
    fun modifier(
        field:
            GuardianPatientRegistrationField,
    ): Modifier {

        val target =
            checkNotNull(
                navigation[
                    field
                ],
            )

        return Modifier
            .bringIntoViewRequester(
                target.bringIntoViewRequester,
            )
            .focusRequester(
                target.focusRequester,
            )
    }

    fun isError(
        field:
            GuardianPatientRegistrationField,
    ): Boolean {

        return field in
            invalidFields
    }
}

private val LocalRegistrationEditable =
    staticCompositionLocalOf {
        true
    }

@Composable
fun GuardianPatientRegistrationDialog(
    form:
        GuardianPatientRegistrationFormState,

    currentStep:
        Int,

    stepErrors:
        List<String>,

    isSaving:
        Boolean,

    errorMessage:
        String?,

    isDraftLoading:
        Boolean,

    isDraftSaving:
        Boolean,

    isDraftDeleting:
        Boolean,

    hasDraft:
        Boolean,

    draftStatusMessage:
        String?,

    onFormChange:
        (
            (
                GuardianPatientRegistrationFormState,
            ) -> GuardianPatientRegistrationFormState,
        ) -> Unit,

    onPrevious:
        () -> Unit,

    onNext:
        () -> Unit,

    onSaveDraft:
        () -> Unit,

    onDeleteDraft:
        () -> Unit,

    onDismiss:
        () -> Unit,
) {
    val normalizedStep =
        currentStep.coerceIn(
            0,
            guardianPatientRegistrationSteps
                .lastIndex,
        )

    val step =
        guardianPatientRegistrationSteps[
            normalizedStep
        ]

    val isBusy =
        isSaving ||
            isDraftLoading ||
            isDraftSaving ||
            isDraftDeleting

    val listState =
        rememberLazyListState()

    val focusManager =
        LocalFocusManager.current

    val fieldNavigation =
        remember {
            GuardianPatientRegistrationField
                .entries
                .associateWith {
                    RegistrationFieldNavigation(
                        focusRequester =
                            FocusRequester(),

                        bringIntoViewRequester =
                            BringIntoViewRequester(),
                    )
                }
        }

    val currentValidationIssues =
        if (
            stepErrors.isNotEmpty()
        ) {
            form.registrationValidationIssues(
                step,
            )
        } else {
            emptyList()
        }

    val invalidFields =
        currentValidationIssues
            .mapTo(
                mutableSetOf(),
            ) {
                it.field
            }

    val validationUi =
        RegistrationValidationUi(
            navigation =
                fieldNavigation,

            invalidFields =
                invalidFields,
        )

    LaunchedEffect(
        normalizedStep,
    ) {
        focusManager.clearFocus()

        listState.scrollToItem(
            index =
                0,
        )
    }

    LaunchedEffect(
        normalizedStep,
        stepErrors,
    ) {
        if (
            stepErrors.isEmpty()
        ) {
            return@LaunchedEffect
        }

        val firstInvalidField =
            form.firstInvalidRegistrationField(
                step,
            )
                ?: return@LaunchedEffect

        val target =
            fieldNavigation[
                firstInvalidField
            ]
                ?: return@LaunchedEffect

        target
            .focusRequester
            .requestFocus()

        target
            .bringIntoViewRequester
            .bringIntoView()
    }

    AlertDialog(
        onDismissRequest = {
            if (
                !isBusy
            ) {
                onDismiss()
            }
        },

        containerColor =
            MaterialTheme
                .colorScheme
                .surface,

        tonalElevation =
            0.dp,

        title = {
            Text(
                text =
                    "환자 등록",

                fontWeight =
                    FontWeight.Bold,
            )
        },

        text = {
            LazyColumn(
                state =
                    listState,

                modifier =
                    Modifier.heightIn(
                        max =
                            580.dp,
                    ),

                verticalArrangement =
                    Arrangement.spacedBy(
                        14.dp,
                    ),
            ) {
                item {
                    GuardianRegistrationStepHeader(
                        currentStep =
                            normalizedStep,

                        step =
                            step,
                    )
                }

                if (
                    isDraftLoading
                ) {
                    item {
                        Row(
                            horizontalArrangement =
                                Arrangement.spacedBy(
                                    10.dp,
                                ),
                        ) {
                            CircularProgressIndicator(
                                modifier =
                                    Modifier.size(
                                        20.dp,
                                    ),
                            )

                            Text(
                                "임시 저장 내용을 확인하는 중입니다.",
                            )
                        }
                    }
                }

                draftStatusMessage
                    ?.let {
                        message ->

                        item {
                            Text(
                                text =
                                    message,

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .primary,

                                fontWeight =
                                    FontWeight.SemiBold,
                            )
                        }
                    }

                if (
                    stepErrors
                        .isNotEmpty()
                ) {
                    item {
                        Column(
                            modifier =
                                Modifier
                                    .fillMaxWidth()
                                    .background(
                                        color =
                                            MaterialTheme
                                                .colorScheme
                                                .errorContainer,

                                        shape =
                                            RoundedCornerShape(
                                                16.dp,
                                            ),
                                    )
                                    .padding(
                                        14.dp,
                                    ),

                            verticalArrangement =
                                Arrangement.spacedBy(
                                    4.dp,
                                ),
                        ) {
                            Text(
                                text =
                                    "필수 입력값을 확인해 주세요.",

                                fontWeight =
                                    FontWeight.Bold,

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .onErrorContainer,
                            )

                            stepErrors.forEach {
                                message ->

                                Text(
                                    text =
                                        "• $message",

                                    style =
                                        MaterialTheme
                                            .typography
                                            .bodySmall,

                                    color =
                                        MaterialTheme
                                            .colorScheme
                                            .onErrorContainer,
                                )
                            }
                        }
                    }
                }

                errorMessage
                    ?.let {
                        message ->

                        item {
                            Text(
                                text =
                                    message,

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .error,

                                fontWeight =
                                    FontWeight.SemiBold,
                            )
                        }
                    }

                item {
                    RegistrationStepContent(
                        form =
                            form,

                        step =
                            step,

                        validationUi =
                            validationUi,

                        editable =
                            true,

                        onFormChange =
                            onFormChange,
                    )
                }

                item {
                    HorizontalDivider()
                }

                item {
                    Row(
                        modifier =
                            Modifier.fillMaxWidth(),

                        horizontalArrangement =
                            Arrangement.spacedBy(
                                8.dp,
                            ),
                    ) {
                        OutlinedButton(
                            onClick =
                                onSaveDraft,

                            modifier =
                                Modifier.weight(
                                    1f,
                                ),

                            enabled =
                                !isBusy,
                        ) {
                            if (
                                isDraftSaving
                            ) {
                                CircularProgressIndicator(
                                    modifier =
                                        Modifier.size(
                                            18.dp,
                                        ),
                                )
                            } else {
                                Text(
                                    "임시 저장",
                                )
                            }
                        }

                        if (
                            hasDraft
                        ) {
                            TextButton(
                                onClick =
                                    onDeleteDraft,

                                enabled =
                                    !isBusy,
                            ) {
                                Text(
                                    "임시저장 삭제",
                                )
                            }
                        }
                    }
                }
            }
        },

        confirmButton = {
            Row(
                horizontalArrangement =
                    Arrangement.spacedBy(
                        8.dp,
                    ),
            ) {
                if (
                    normalizedStep >
                    0
                ) {
                    TextButton(
                        onClick =
                            onPrevious,

                        enabled =
                            !isBusy,
                    ) {
                        Text(
                            "이전",
                        )
                    }
                }

                Button(
                    onClick =
                        onNext,

                    enabled =
                        !isBusy,
                ) {
                    if (
                        isSaving
                    ) {
                        CircularProgressIndicator(
                            modifier =
                                Modifier.size(
                                    18.dp,
                                ),

                            strokeWidth =
                                2.dp,
                        )
                    } else {
                        Text(
                            if (
                                normalizedStep ==
                                guardianPatientRegistrationSteps
                                    .lastIndex
                            ) {
                                "등록 완료"
                            } else {
                                "다음"
                            },
                        )
                    }
                }

                TextButton(
                    onClick =
                        onDismiss,

                    enabled =
                        !isBusy,
                ) {
                    Text(
                        "취소",
                    )
                }
            }
        },

        dismissButton = {},
    )
}

@Composable
internal fun GuardianRegistrationStepHeader(
    currentStep:
        Int,

    step:
        GuardianPatientRegistrationStep,
) {
    Column(
        verticalArrangement =
            Arrangement.spacedBy(
                10.dp,
            ),
    ) {
        Row(
            modifier =
                Modifier.fillMaxWidth(),

            horizontalArrangement =
                Arrangement.SpaceBetween,
        ) {
            Column(
                modifier =
                    Modifier.weight(
                        1f,
                    ),
            ) {
                Text(
                    text =
                        step.title,

                    style =
                        MaterialTheme
                            .typography
                            .titleLarge,

                    fontWeight =
                        FontWeight.Bold,
                )

                Text(
                    text =
                        step.subtitle,

                    style =
                        MaterialTheme
                            .typography
                            .bodySmall,

                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,
                )
            }

            Text(
                text =
                    "${currentStep + 1}/${
                        guardianPatientRegistrationSteps.size
                    }",

                color =
                    MaterialTheme
                        .colorScheme
                        .primary,

                fontWeight =
                    FontWeight.Bold,
            )
        }

        Text(
            text =
                "* 표시 항목은 필수 입력입니다.",

            style =
                MaterialTheme
                    .typography
                    .bodySmall,

            color =
                MaterialTheme
                    .colorScheme
                    .primary,

            fontWeight =
                FontWeight.SemiBold,
        )

        Box(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .height(
                        6.dp,
                    )
                    .clip(
                        RoundedCornerShape(
                            999.dp,
                        ),
                    )
                    .background(
                        MaterialTheme
                            .colorScheme
                            .surfaceVariant,
                    ),
        ) {
            Box(
                modifier =
                    Modifier
                        .fillMaxWidth(
                            (
                                currentStep +
                                    1
                                ).toFloat() /
                                guardianPatientRegistrationSteps
                                    .size
                                    .toFloat(),
                        )
                        .fillMaxHeight()
                        .background(
                            MaterialTheme
                                .colorScheme
                                .primary,
                        ),
            )
        }

        LazyRow(
            horizontalArrangement =
                Arrangement.spacedBy(
                    12.dp,
                ),
        ) {
            items(
                items =
                    guardianPatientRegistrationSteps,
            ) {
                item ->

                Text(
                    text =
                        item.shortLabel,

                    style =
                        MaterialTheme
                            .typography
                            .labelSmall,

                    fontWeight =
                        if (
                            item ==
                            step
                        ) {
                            FontWeight.Bold
                        } else {
                            FontWeight.Normal
                        },

                    color =
                        if (
                            item ==
                            step
                        ) {
                            MaterialTheme
                                .colorScheme
                                .primary
                        } else {
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant
                        },
                )
            }
        }
    }
}

@Composable
internal fun GuardianPatientRegistrationStepContent(
    form:
        GuardianPatientRegistrationFormState,

    step:
        GuardianPatientRegistrationStep,

    editable:
        Boolean,

    onFormChange:
        (
            (
                GuardianPatientRegistrationFormState,
            ) -> GuardianPatientRegistrationFormState,
        ) -> Unit,
) {
    val fieldNavigation =
        remember {
            GuardianPatientRegistrationField
                .entries
                .associateWith {
                    RegistrationFieldNavigation(
                        focusRequester =
                            FocusRequester(),

                        bringIntoViewRequester =
                            BringIntoViewRequester(),
                    )
                }
        }

    val validationUi =
        remember(
            fieldNavigation,
        ) {
            RegistrationValidationUi(
                navigation =
                    fieldNavigation,

                invalidFields =
                    emptySet(),
            )
        }

    RegistrationStepContent(
        form =
            form,

        step =
            step,

        validationUi =
            validationUi,

        editable =
            editable,

        onFormChange =
            onFormChange,
    )
}

@Composable
private fun RegistrationStepContent(
    form:
        GuardianPatientRegistrationFormState,

    step:
        GuardianPatientRegistrationStep,

    validationUi:
        RegistrationValidationUi,

    editable:
        Boolean,

    onFormChange:
        (
            (
                GuardianPatientRegistrationFormState,
            ) -> GuardianPatientRegistrationFormState,
        ) -> Unit,
) {
    CompositionLocalProvider(
        LocalRegistrationEditable provides
            editable,
    ) {
        when (
            step
        ) {
            GuardianPatientRegistrationStep.BASIC ->
                BasicRegistrationStep(
                    form =
                        form,

                    validationUi =
                        validationUi,

                    onFormChange =
                        onFormChange,
                )

            GuardianPatientRegistrationStep.CONTACT ->
                ContactRegistrationStep(
                    form =
                        form,

                    validationUi =
                        validationUi,

                    onFormChange =
                        onFormChange,
                )

            GuardianPatientRegistrationStep.HOME ->
                HomeRegistrationStep(
                    form =
                        form,

                    validationUi =
                        validationUi,

                    onFormChange =
                        onFormChange,
                )

            GuardianPatientRegistrationStep.HEALTH ->
                HealthRegistrationStep(
                    form =
                        form,

                    validationUi =
                        validationUi,

                    onFormChange =
                        onFormChange,
                )

            GuardianPatientRegistrationStep.MEDICATION ->
                MedicationRegistrationStep(
                    form =
                        form,

                    onFormChange =
                        onFormChange,
                )

            GuardianPatientRegistrationStep.ROUTINE ->
                RoutineRegistrationStep(
                    form =
                        form,

                    onFormChange =
                        onFormChange,
                )

            GuardianPatientRegistrationStep.COGNITIVE ->
                CognitiveRegistrationStep(
                    form =
                        form,

                    validationUi =
                        validationUi,

                    onFormChange =
                        onFormChange,
                )

            GuardianPatientRegistrationStep.WORK ->
                WorkRegistrationStep(
                    form =
                        form,

                    validationUi =
                        validationUi,

                    onFormChange =
                        onFormChange,
                )
        }
    }
}

@Composable
private fun BasicRegistrationStep(
    form:
        GuardianPatientRegistrationFormState,

    validationUi:
        RegistrationValidationUi,

    onFormChange:
        (
            (
                GuardianPatientRegistrationFormState,
            ) -> GuardianPatientRegistrationFormState,
        ) -> Unit,
) {
    RegistrationStepColumn {
        RegistrationTextField(
            label =
                "성함 *",

            value =
                form.name,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField.NAME,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField.NAME,
                ),

            onValueChange = {
                value ->

                onFormChange {
                    it.copy(
                        name =
                            value,
                    )
                }
            },
        )

        RegistrationTextField(
            label =
                "생년월일 (MM/DD/YYYY) *",

            value =
                form.birthDate,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField.BIRTH_DATE,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField.BIRTH_DATE,
                ),

            onValueChange = {
                value ->

                onFormChange {
                    it.copy(
                        birthDate =
                            formatRegistrationBirthDate(
                                value,
                            ),
                    )
                }
            },

            keyboardType =
                KeyboardType.Number,
        )

        SingleChoiceField(
            label =
                "성별 *",

            value =
                form.gender,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField.GENDER,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField.GENDER,
                ),

            options =
                listOf(
                    "남",
                    "여",
                ),

            onSelect = {
                value ->

                onFormChange {
                    it.copy(
                        gender =
                            value,
                    )
                }
            },
        )

        SingleChoiceField(
            label =
                "환자와 보호자의 관계 *",

            value =
                form.relation,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField.RELATION,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField.RELATION,
                ),

            options =
                listOf(
                    "자녀",
                    "배우자",
                    "형제/자매",
                    "친척",
                    "기타",
                ),

            onSelect = {
                value ->

                onFormChange {
                    it.copy(
                        relation =
                            value,
                    )
                }
            },
        )

        SingleChoiceField(
            label =
                "혈액형",

            value =
                form.bloodType,

            options =
                listOf(
                    "A",
                    "B",
                    "O",
                    "AB",
                    "모름",
                ),

            onSelect = {
                value ->

                onFormChange {
                    it.copy(
                        bloodType =
                            value,
                    )
                }
            },
        )

        RegistrationTextField(
            label =
                "키 (cm)",

            value =
                form.height,

            onValueChange = {
                value ->

                onFormChange {
                    it.copy(
                        height =
                            value,
                    )
                }
            },

            keyboardType =
                KeyboardType.Decimal,
        )

        RegistrationTextField(
            label =
                "몸무게 (kg)",

            value =
                form.weight,

            onValueChange = {
                value ->

                onFormChange {
                    it.copy(
                        weight =
                            value,
                    )
                }
            },

            keyboardType =
                KeyboardType.Decimal,
        )

        RegistrationTextArea(
            label =
                "주 진단명 + 기타 병력",

            value =
                form.diagnosis,

            onValueChange = {
                value ->

                onFormChange {
                    it.copy(
                        diagnosis =
                            value,
                    )
                }
            },
        )

        RegistrationTextArea(
            label =
                if (
                    form.diagnosis
                        .trim()
                        .isNotBlank()
                ) {
                    "질환별 주의사항 *"
                } else {
                    "질환별 주의사항 (진단 입력 시 필수)"
                },

            value =
                form.diseasePrecaution,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField
                        .DISEASE_PRECAUTION,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField
                        .DISEASE_PRECAUTION,
                ),

            onValueChange = {
                value ->

                onFormChange {
                    it.copy(
                        diseasePrecaution =
                            value,
                    )
                }
            },
        )

        RegistrationTextField(
            label =
                "알러지",

            value =
                form.allergy,

            onValueChange = {
                value ->

                onFormChange {
                    it.copy(
                        allergy =
                            value,
                    )
                }
            },
        )

        SingleChoiceField(
            label =
                "의료보장 종류",

            value =
                form.insuranceType,

            options =
                listOf(
                    "건강보험",
                    "의료급여",
                    "기타",
                    "모름",
                ),

            onSelect = {
                value ->

                onFormChange {
                    it.copy(
                        insuranceType =
                            value,
                    )
                }
            },
        )

        SingleChoiceField(
            label =
                "장기요양 등급",

            value =
                form.longTermCareGrade,

            options =
                listOf(
                    "1등급",
                    "2등급",
                    "3등급",
                    "4등급",
                    "5등급",
                    "인지지원등급",
                    "없음",
                    "모름",
                ),

            onSelect = {
                value ->

                onFormChange {
                    it.copy(
                        longTermCareGrade =
                            value,
                    )
                }
            },
        )
    }
}

@Composable
private fun ContactRegistrationStep(
    form:
        GuardianPatientRegistrationFormState,

    validationUi:
        RegistrationValidationUi,

    onFormChange:
        (
            (
                GuardianPatientRegistrationFormState,
            ) -> GuardianPatientRegistrationFormState,
        ) -> Unit,
) {
    RegistrationStepColumn {
        RegistrationSectionTitle(
            "주 보호자",
        )

        RegistrationTextField(
            label =
                "주 보호자 성함 *",

            value =
                form.primaryGuardianName,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField
                        .PRIMARY_GUARDIAN_NAME,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField
                        .PRIMARY_GUARDIAN_NAME,
                ),

            onValueChange = {
                value ->

                onFormChange {
                    it.copy(
                        primaryGuardianName =
                            value,
                    )
                }
            },
        )

        RegistrationTextField(
            label =
                "주 보호자 연락처 (010-0000-0000) *",

            value =
                form.primaryGuardianPhone,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField
                        .PRIMARY_GUARDIAN_PHONE,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField
                        .PRIMARY_GUARDIAN_PHONE,
                ),

            onValueChange = {
                value ->

                onFormChange {
                    it.copy(
                        primaryGuardianPhone =
                            formatRegistrationPhone(
                                value,
                            ),
                    )
                }
            },

            keyboardType =
                KeyboardType.Phone,
        )

        RegistrationSectionTitle(
            "부 보호자",
        )

        RegistrationTextField(
            "성함",
            form.subGuardianName,
            {
                value ->

                onFormChange {
                    it.copy(
                        subGuardianName =
                            value,
                    )
                }
            },
        )

        RegistrationTextField(
            label =
                "연락처",

            value =
                form.subGuardianPhone,

            onValueChange = {
                value ->

                onFormChange {
                    it.copy(
                        subGuardianPhone =
                            formatRegistrationPhone(
                                value,
                            ),
                    )
                }
            },

            keyboardType =
                KeyboardType.Phone,
        )

        RegistrationSectionTitle(
            "비상 연락처",
        )

        RegistrationTextField(
            "성함",
            form.emergencyName,
            {
                value ->

                onFormChange {
                    it.copy(
                        emergencyName =
                            value,
                    )
                }
            },
        )

        RegistrationTextField(
            label =
                "연락처",

            value =
                form.emergencyPhone,

            onValueChange = {
                value ->

                onFormChange {
                    it.copy(
                        emergencyPhone =
                            formatRegistrationPhone(
                                value,
                            ),
                    )
                }
            },

            keyboardType =
                KeyboardType.Phone,
        )

        RegistrationSectionTitle(
            "주치의 · 병원 · 약국",
        )

        RegistrationTextField(
            "주치의 성함",
            form.doctorName,
            {
                value ->
                onFormChange {
                    it.copy(
                        doctorName =
                            value,
                    )
                }
            },
        )

        RegistrationTextField(
            "병원명",
            form.hospitalName,
            {
                value ->
                onFormChange {
                    it.copy(
                        hospitalName =
                            value,
                    )
                }
            },
        )

        RegistrationTextField(
            "병원 연락처",
            form.hospitalPhone,
            {
                value ->
                onFormChange {
                    it.copy(
                        hospitalPhone =
                            value,
                    )
                }
            },
            keyboardType =
                KeyboardType.Phone,
        )

        RegistrationTextField(
            "단골 약국",
            form.pharmacyName,
            {
                value ->
                onFormChange {
                    it.copy(
                        pharmacyName =
                            value,
                    )
                }
            },
        )
    }
}

@Composable
private fun HomeRegistrationStep(
    form:
        GuardianPatientRegistrationFormState,

    validationUi:
        RegistrationValidationUi,

    onFormChange:
        (
            (
                GuardianPatientRegistrationFormState,
            ) -> GuardianPatientRegistrationFormState,
        ) -> Unit,
) {
    RegistrationStepColumn {
        RegistrationTextArea(
            label =
                "주소 *",

            value =
                form.address,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField.ADDRESS,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField.ADDRESS,
                ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    address =
                        value,
                )
            }
        }

        SingleChoiceField(
            "엘리베이터",
            form.elevator,
            listOf(
                "있음",
                "없음",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    elevator =
                        value,
                )
            }
        }

        RegistrationTextField(
            "거주 층수",
            form.floor,
        ) {
            value ->
            onFormChange {
                it.copy(
                    floor =
                        value,
                )
            }
        }

        SingleChoiceField(
            "계단",
            form.stairs,
            listOf(
                "없음",
                "낮음",
                "많음",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    stairs =
                        value,
                )
            }
        }

        SingleChoiceField(
            "문턱",
            form.doorThreshold,
            listOf(
                "없음",
                "낮음",
                "높음",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    doorThreshold =
                        value,
                )
            }
        }

        MultiChoiceField(
            label =
                "안전장치 *",

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField
                        .SAFETY_DEVICES,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField
                        .SAFETY_DEVICES,
                ),

            selected =
                form.safetyDevices,

            options =
                listOf(
                    "없음",
                    "화장실 안전바",
                    "미끄럼 방지 매트",
                    "야간 조명",
                    "복도 손잡이",
                ),

            onToggle = {
                value ->

                onFormChange {
                    it.copy(
                        safetyDevices =
                            it.safetyDevices
                                .toggleSafetyDevice(
                                    value,
                                ),
                    )
                }
            },
        )

        SingleChoiceField(
            "침대 형태",
            form.bedType,
            listOf(
                "일반 침대",
                "전동 침대",
                "바닥 생활",
                "기타",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    bedType =
                        value,
                )
            }
        }

        MultiChoiceField(
            "냉·난방",
            form.heatingCooling,
            listOf(
                "에어컨",
                "보일러",
                "선풍기",
                "전기장판",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    heatingCooling =
                        it.heatingCooling
                            .toggleRegistrationValue(
                                value,
                            ),
                )
            }
        }

        SingleChoiceField(
            "반려동물",
            form.pets,
            listOf(
                "없음",
                "강아지",
                "고양이",
                "기타",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    pets =
                        value,
                )
            }
        }

        RegistrationTextArea(
            "주변 편의시설",
            form.nearbyFacilities,
        ) {
            value ->
            onFormChange {
                it.copy(
                    nearbyFacilities =
                        value,
                )
            }
        }
    }
}

@Composable
private fun HealthRegistrationStep(
    form:
        GuardianPatientRegistrationFormState,

    validationUi:
        RegistrationValidationUi,

    onFormChange:
        (
            (
                GuardianPatientRegistrationFormState,
            ) -> GuardianPatientRegistrationFormState,
        ) -> Unit,
) {
    RegistrationStepColumn {
        SingleChoiceField(
            label =
                "인지 상태 *",

            value =
                form.cognitiveStatus,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField
                        .COGNITIVE_STATUS,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField
                        .COGNITIVE_STATUS,
                ),

            options =
                listOf(
                "정상",
                "경도 치매",
                "중증 치매",
                "기타",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    cognitiveStatus =
                        value,
                )
            }
        }

        SingleChoiceField(
            label =
                "의식 수준 *",

            value =
                form.consciousness,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField
                        .CONSCIOUSNESS,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField
                        .CONSCIOUSNESS,
                ),

            options =
                listOf(
                "명료",
                "혼돈",
                "반응 저하",
                "기타",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    consciousness =
                        value,
                )
            }
        }

        SingleChoiceField(
            label =
                "이동 유형 *",

            value =
                form.mobilityType,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField
                        .MOBILITY_TYPE,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField
                        .MOBILITY_TYPE,
                ),

            options =
                listOf(
                "독립 보행",
                "보행 보조",
                "휠체어",
                "침상 생활",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    mobilityType =
                        value,
                )
            }
        }

        SingleChoiceField(
            label =
                "식이 유형 *",

            value =
                form.mealType,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField
                        .MEAL_TYPE,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField
                        .MEAL_TYPE,
                ),

            options =
                listOf(
                "일반식",
                "연식",
                "죽식",
                "튜브식",
                "기타",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    mealType =
                        value,
                )
            }
        }

        RegistrationTextArea(
            label =
                "선호/비선호 음식 및 식사 형태 *",

            value =
                form.foodPreference,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField
                        .FOOD_PREFERENCE,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField
                        .FOOD_PREFERENCE,
                ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    foodPreference =
                        value,
                )
            }
        }

        RegistrationSectionTitle(
            "ADL 평가",
        )

        guardianRegistrationAdlItems
            .forEach {
                item ->

                AssistanceChoiceField(
                    label =
                        item,

                    value =
                        form.adl[
                            item
                        ]
                            ?: "독립",

                    onSelect = {
                        value ->

                        onFormChange {
                            it.copy(
                                adl =
                                    it.adl +
                                        (
                                            item to
                                                value
                                            ),
                            )
                        }
                    },
                )
            }

        RegistrationSectionTitle(
            "IADL 평가",
        )

        guardianRegistrationIadlItems
            .forEach {
                item ->

                AssistanceChoiceField(
                    label =
                        item,

                    value =
                        form.iadl[
                            item
                        ]
                            ?: "독립",

                    onSelect = {
                        value ->

                        onFormChange {
                            it.copy(
                                iadl =
                                    it.iadl +
                                        (
                                            item to
                                                value
                                            ),
                            )
                        }
                    },
                )
            }
    }
}

@Composable
private fun MedicationRegistrationStep(
    form:
        GuardianPatientRegistrationFormState,

    onFormChange:
        (
            (
                GuardianPatientRegistrationFormState,
            ) -> GuardianPatientRegistrationFormState,
        ) -> Unit,
) {
    RegistrationStepColumn {
        RegistrationTextField(
            "약 이름",
            form.medicationName,
        ) {
            value ->
            onFormChange {
                it.copy(
                    medicationName =
                        value,
                )
            }
        }

        RegistrationTextField(
            "용량",
            form.medicationDose,
        ) {
            value ->
            onFormChange {
                it.copy(
                    medicationDose =
                        value,
                )
            }
        }

        MultiChoiceField(
            "복용 시간",
            form.medicationTime,
            listOf(
                "아침",
                "점심",
                "저녁",
                "취침",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    medicationTime =
                        it.medicationTime
                            .toggleRegistrationValue(
                                value,
                            ),
                )
            }
        }

        SingleChoiceField(
            "식전/후",
            form.medicationAfterMeal,
            listOf(
                "식전",
                "식후",
                "무관",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    medicationAfterMeal =
                        value,
                )
            }
        }

        RegistrationTextArea(
            "용도 · 주의 사항",
            form.medicationNote,
        ) {
            value ->
            onFormChange {
                it.copy(
                    medicationNote =
                        value,
                )
            }
        }

        MultiChoiceField(
            "특수 투약 · 처치",
            form.specialTreatments,
            listOf(
                "인슐린 주사",
                "흡입기",
                "산소 공급기",
                "경관 영양",
                "도뇨관/소변줄",
                "상처 드레싱",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    specialTreatments =
                        it.specialTreatments
                            .toggleRegistrationValue(
                                value,
                            ),
                )
            }
        }

        RegistrationTextField(
            "인슐린 상세",
            form.insulinNote,
        ) {
            value ->
            onFormChange {
                it.copy(
                    insulinNote =
                        value,
                )
            }
        }

        RegistrationTextField(
            "최근 입원",
            form.recentAdmission,
        ) {
            value ->
            onFormChange {
                it.copy(
                    recentAdmission =
                        value,
                )
            }
        }

        RegistrationTextField(
            "최근 수술",
            form.recentSurgery,
        ) {
            value ->
            onFormChange {
                it.copy(
                    recentSurgery =
                        value,
                )
            }
        }

        RegistrationTextField(
            "정기 진료 주기",
            form.regularCareCycle,
        ) {
            value ->
            onFormChange {
                it.copy(
                    regularCareCycle =
                        value,
                )
            }
        }

        RegistrationTextField(
            "다음 예정 진료일",
            form.nextAppointment,
        ) {
            value ->
            onFormChange {
                it.copy(
                    nextAppointment =
                        value,
                )
            }
        }
    }
}

@Composable
private fun RoutineRegistrationStep(
    form:
        GuardianPatientRegistrationFormState,

    onFormChange:
        (
            (
                GuardianPatientRegistrationFormState,
            ) -> GuardianPatientRegistrationFormState,
        ) -> Unit,
) {
    RegistrationStepColumn {
        RegistrationTextArea(
            "하루 일과 요약",
            form.dailyRoutine,
        ) {
            value ->
            onFormChange {
                it.copy(
                    dailyRoutine =
                        value,
                )
            }
        }

        RegistrationTextArea(
            "수면 전 루틴",
            form.sleepPatternDetail,
        ) {
            value ->
            onFormChange {
                it.copy(
                    sleepPatternDetail =
                        value,
                )
            }
        }

        SingleChoiceField(
            "간병인 식사 준비 요청",
            form.mealPreparation,
            listOf(
                "네, 필요합니다",
                "아니요, 필요 없습니다",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    mealPreparation =
                        value,
                )
            }
        }

        SingleChoiceField(
            "배설 양상",
            form.bowelPattern,
            listOf(
                "정상",
                "변비",
                "설사",
                "실금",
                "기타",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    bowelPattern =
                        value,
                )
            }
        }

        SingleChoiceField(
            "기저귀 교체 횟수",
            form.diaperChange,
            listOf(
                "없음",
                "1~2회",
                "3~4회",
                "5회 이상",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    diaperChange =
                        value,
                )
            }
        }

        RegistrationTextField(
            "변비 · 설사 이력",
            form.constipationHistory,
        ) {
            value ->
            onFormChange {
                it.copy(
                    constipationHistory =
                        value,
                )
            }
        }

        RegistrationTextField(
            "야간 배뇨 횟수",
            form.nightBathroomCount,
        ) {
            value ->
            onFormChange {
                it.copy(
                    nightBathroomCount =
                        value,
                )
            }
        }

        SingleChoiceField(
            "체위 변경 주기",
            form.positionChangeCycle,
            listOf(
                "불필요",
                "2시간마다",
                "4시간마다",
                "기타",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    positionChangeCycle =
                        value,
                )
            }
        }

        RegistrationTextField(
            "욕창 유무 · 부위",
            form.pressureSore,
        ) {
            value ->
            onFormChange {
                it.copy(
                    pressureSore =
                        value,
                )
            }
        }

        SingleChoiceField(
            "낙상 이력",
            form.fallHistory,
            listOf(
                "없음",
                "최근 1개월",
                "최근 6개월",
                "1년 이내",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    fallHistory =
                        value,
                )
            }
        }

        SingleChoiceField(
            "목욕 주기",
            form.bathCycle,
            listOf(
                "매일",
                "주 2~3회",
                "주 1회",
                "기타",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    bathCycle =
                        value,
                )
            }
        }
    }
}

@Composable
private fun CognitiveRegistrationStep(
    form:
        GuardianPatientRegistrationFormState,

    validationUi:
        RegistrationValidationUi,

    onFormChange:
        (
            (
                GuardianPatientRegistrationFormState,
            ) -> GuardianPatientRegistrationFormState,
        ) -> Unit,
) {
    RegistrationStepColumn {
        SingleChoiceField(
            "의사소통",
            form.communication,
            listOf(
                "원활",
                "부분 가능",
                "어려움",
                "불가능",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    communication =
                        value,
                )
            }
        }

        RegistrationTextField(
            "시력 · 청력",
            form.visionHearing,
        ) {
            value ->
            onFormChange {
                it.copy(
                    visionHearing =
                        value,
                )
            }
        }

        RegistrationTextArea(
            "기억력 · 지남력",
            form.memoryJudgement,
        ) {
            value ->
            onFormChange {
                it.copy(
                    memoryJudgement =
                        value,
                )
            }
        }

        MultiChoiceField(
            "문제 행동",
            form.riskBehaviors,
            listOf(
                "배회",
                "야간 각성 · 수면장애",
                "폭언",
                "신체 폭력",
                "거부 행동",
                "망상 · 환각",
                "반복 질문",
                "우울 · 무기력",
                "불안 · 초조",
                "자해 위험",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    riskBehaviors =
                        it.riskBehaviors
                            .toggleRegistrationValue(
                                value,
                            ),
                )
            }
        }

        RegistrationTextArea(
            label =
                "문제 행동 및 돌발 상황 대응 매뉴얼 *",

            value =
                form.unexpectedManual,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField
                        .UNEXPECTED_MANUAL,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField
                        .UNEXPECTED_MANUAL,
                ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    unexpectedManual =
                        value,
                )
            }
        }

        RegistrationTextField(
            label =
                "응급 이송 병원 *",

            value =
                form.emergencyHospital,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField
                        .EMERGENCY_HOSPITAL,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField
                        .EMERGENCY_HOSPITAL,
                ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    emergencyHospital =
                        value,
                )
            }
        }

        SingleChoiceField(
            label =
                "119 호출 권한 *",

            value =
                form.emergencyDecision,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField
                        .EMERGENCY_DECISION,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField
                        .EMERGENCY_DECISION,
                ),

            options =
                listOf(
                "간병인 판단",
                "가족 승인",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    emergencyDecision =
                        value,
                )
            }
        }
    }
}

@Composable
private fun WorkRegistrationStep(
    form:
        GuardianPatientRegistrationFormState,

    validationUi:
        RegistrationValidationUi,

    onFormChange:
        (
            (
                GuardianPatientRegistrationFormState,
            ) -> GuardianPatientRegistrationFormState,
        ) -> Unit,
) {
    RegistrationStepColumn {
        SingleChoiceField(
            label =
                "근무 형태 *",

            value =
                form.workType,

            modifier =
                validationUi.modifier(
                    GuardianPatientRegistrationField
                        .WORK_TYPE,
                ),

            isError =
                validationUi.isError(
                    GuardianPatientRegistrationField
                        .WORK_TYPE,
                ),

            options =
                listOf(
                "방문형",
                "입주형",
                "야간형",
                "단기 돌봄",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    workType =
                        value,
                )
            }
        }

        MultiChoiceField(
            "근무 요일",
            form.workDays,
            listOf(
                "월",
                "화",
                "수",
                "목",
                "금",
                "토",
                "일",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    workDays =
                        it.workDays
                            .toggleRegistrationValue(
                                value,
                            ),
                )
            }
        }

        RegistrationTextField(
            "근무 시간",
            form.workTime,
        ) {
            value ->
            onFormChange {
                it.copy(
                    workTime =
                        value,
                )
            }
        }

        RegistrationTextField(
            "휴게 시간",
            form.breakTime,
        ) {
            value ->
            onFormChange {
                it.copy(
                    breakTime =
                        value,
                )
            }
        }

        MultiChoiceField(
            "식사 제공",
            form.mealSupport,
            listOf(
                "3식 제공",
                "일부 제공",
                "미제공",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    mealSupport =
                        it.mealSupport
                            .toggleRegistrationValue(
                                value,
                            ),
                )
            }
        }

        SingleChoiceField(
            "숙소",
            form.residenceType,
            listOf(
                "독방",
                "공동",
                "거실",
                "출퇴근",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    residenceType =
                        value,
                )
            }
        }

        RegistrationTextField(
            "희망 급여",
            form.desiredPay,
        ) {
            value ->
            onFormChange {
                it.copy(
                    desiredPay =
                        value,
                )
            }
        }

        RegistrationTextField(
            "교통비 · 유류비",
            form.transportSupport,
        ) {
            value ->
            onFormChange {
                it.copy(
                    transportSupport =
                        value,
                )
            }
        }

        MultiChoiceField(
            "업무 제외 항목",
            form.excludedTasks,
            listOf(
                "가족 식사",
                "가족 세탁",
                "대청소·이사",
                "반려동물 관리",
                "타인 접대",
            ),
        ) {
            value ->
            onFormChange {
                it.copy(
                    excludedTasks =
                        it.excludedTasks
                            .toggleRegistrationValue(
                                value,
                            ),
                )
            }
        }

        RegistrationTextArea(
            "환자 · 보호자가 간병인에게 전할 추가 요청",
            form.guardianRequest,
        ) {
            value ->
            onFormChange {
                it.copy(
                    guardianRequest =
                        value,
                )
            }
        }

        RegistrationTextArea(
            "특이사항",
            form.specialNote,
        ) {
            value ->
            onFormChange {
                it.copy(
                    specialNote =
                        value,
                )
            }
        }

        Text(
            text =
                "모든 섹션 작성이 완료되었습니다. 등록 완료를 누르면 환자 정보와 설문지가 함께 저장됩니다.",

            color =
                MaterialTheme
                    .colorScheme
                    .primary,

            fontWeight =
                FontWeight.SemiBold,
        )
    }
}

@Composable
private fun RegistrationStepColumn(
    content:
        @Composable
        ColumnScope.() -> Unit,
) {
    Column(
        verticalArrangement =
            Arrangement.spacedBy(
                14.dp,
            ),

        content =
            content,
    )
}

@Composable
private fun RegistrationSectionTitle(
    title:
        String,
) {
    Column(
        verticalArrangement =
            Arrangement.spacedBy(
                6.dp,
            ),
    ) {
        Text(
            text =
                title,

            fontWeight =
                FontWeight.Bold,
        )

        HorizontalDivider()
    }
}

@Composable
private fun RegistrationTextField(
    label:
        String,

    value:
        String,

    onValueChange:
        (String) -> Unit,

    keyboardType:
        KeyboardType =
        KeyboardType.Text,

    modifier:
        Modifier =
        Modifier,

    isError:
        Boolean =
        false,
) {
    val editable =
        LocalRegistrationEditable.current

    OutlinedTextField(
        value =
            value,

        onValueChange = {
            changedValue ->

            if (
                editable
            ) {
                onValueChange(
                    changedValue,
                )
            }
        },

        modifier =
            modifier.fillMaxWidth(),

        label = {
            Text(
                label,
            )
        },

        isError =
            isError,

        readOnly =
            !editable,

        keyboardOptions =
            KeyboardOptions(
                keyboardType =
                    keyboardType,
            ),

        singleLine =
            true,
    )
}

@Composable
private fun RegistrationTextField(
    label:
        String,

    value:
        String,

    keyboardType:
        KeyboardType =
        KeyboardType.Text,

    modifier:
        Modifier = Modifier,

    isError:
        Boolean = false,

    onChange:
        (String) -> Unit,
) {
    RegistrationTextField(
        label =
            label,

        value =
            value,

        onValueChange =
            onChange,

        keyboardType =
            keyboardType,

        modifier =
            modifier,

        isError =
            isError,
    )
}

@Composable
private fun RegistrationTextArea(
    label:
        String,

    value:
        String,

    modifier:
        Modifier =
        Modifier,

    isError:
        Boolean =
        false,

    onValueChange:
        (String) -> Unit,
) {
    val editable =
        LocalRegistrationEditable.current

    OutlinedTextField(
        value =
            value,

        onValueChange = {
            changedValue ->

            if (
                editable
            ) {
                onValueChange(
                    changedValue,
                )
            }
        },

        modifier =
            modifier.fillMaxWidth(),

        label = {
            Text(
                label,
            )
        },

        isError =
            isError,

        readOnly =
            !editable,

        minLines =
            3,

        maxLines =
            6,
    )
}

@Composable
private fun SingleChoiceField(
    label:
        String,

    value:
        String,

    options:
        List<String>,

    modifier:
        Modifier = Modifier,

    isError:
        Boolean = false,

    onSelect:
        (String) -> Unit,
) {
    val editable =
        LocalRegistrationEditable.current

    Column(
        modifier =
            if (
                isError
            ) {
                modifier.focusable()
            } else {
                modifier
            },

        verticalArrangement =
            Arrangement.spacedBy(
                6.dp,
            ),
    ) {
        Text(
            text =
                label,

            fontWeight =
                FontWeight.SemiBold,

            color =
                if (
                    isError
                ) {
                    MaterialTheme
                        .colorScheme
                        .error
                } else {
                    MaterialTheme
                        .colorScheme
                        .onSurface
                },
        )

        LazyRow(
            horizontalArrangement =
                Arrangement.spacedBy(
                    8.dp,
                ),
        ) {
            items(
                items =
                    options,

                key = {
                    it
                },
            ) {
                option ->

                FilterChip(
                    selected =
                        value ==
                            option,

                    onClick = {
                        if (
                            editable
                        ) {
                            onSelect(
                                option,
                            )
                        }
                    },

                    enabled =
                        editable,

                    label = {
                        Text(
                            option,
                        )
                    },
                )
            }
        }

        if (
            isError
        ) {
            Text(
                text =
                    "필수 선택 항목입니다.",

                style =
                    MaterialTheme
                        .typography
                        .bodySmall,

                color =
                    MaterialTheme
                        .colorScheme
                        .error,
            )
        }
    }
}

@Composable
private fun MultiChoiceField(
    label:
        String,

    selected:
        List<String>,

    options:
        List<String>,

    modifier:
        Modifier = Modifier,

    isError:
        Boolean = false,

    onToggle:
        (String) -> Unit,
) {
    val editable =
        LocalRegistrationEditable.current

    Column(
        modifier =
            if (
                isError
            ) {
                modifier.focusable()
            } else {
                modifier
            },

        verticalArrangement =
            Arrangement.spacedBy(
                6.dp,
            ),
    ) {
        Text(
            text =
                label,

            fontWeight =
                FontWeight.SemiBold,

            color =
                if (
                    isError
                ) {
                    MaterialTheme
                        .colorScheme
                        .error
                } else {
                    MaterialTheme
                        .colorScheme
                        .onSurface
                },
        )

        LazyRow(
            horizontalArrangement =
                Arrangement.spacedBy(
                    8.dp,
                ),
        ) {
            items(
                items =
                    options,

                key = {
                    it
                },
            ) {
                option ->

                val disabled =
                    label ==
                        "안전장치 *" &&
                        "없음" in
                        selected &&
                        option !=
                        "없음"

                FilterChip(
                    selected =
                        option in
                            selected,

                    onClick = {
                        if (
                            editable &&
                            !disabled
                        ) {
                            onToggle(
                                option,
                            )
                        }
                    },

                    enabled =
                        editable &&
                            !disabled,

                    label = {
                        Text(
                            option,
                        )
                    },
                )
            }
        }

        if (
            isError
        ) {
            Text(
                text =
                    "필수 선택 항목입니다.",

                style =
                    MaterialTheme
                        .typography
                        .bodySmall,

                color =
                    MaterialTheme
                        .colorScheme
                        .error,
            )
        }
    }
}

@Composable
private fun AssistanceChoiceField(
    label:
        String,

    value:
        String,

    onSelect:
        (String) -> Unit,
) {
    SingleChoiceField(
        label =
            label,

        value =
            value,

        options =
            guardianRegistrationAssistanceOptions,

        onSelect =
            onSelect,
    )
}