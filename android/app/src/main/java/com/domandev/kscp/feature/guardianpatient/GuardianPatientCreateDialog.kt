package com.domandev.kscp.feature.guardianpatient

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp

@Composable
fun GuardianPatientCreateDialog(
    form:
        GuardianPatientCreateFormState,
    isSaving: Boolean,
    errorMessage: String?,
    onFormChange:
        (
            (
                GuardianPatientCreateFormState,
            ) -> GuardianPatientCreateFormState,
        ) -> Unit,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
    title: String = "환자 등록",
    description: String =
        "환자 기본 정보를 입력해 주세요. 이름을 제외한 항목은 선택 사항입니다.",
    confirmLabel: String = "등록",
) {
    AlertDialog(
        onDismissRequest = {
            if (!isSaving) {
                onDismiss()
            }
        },
        title = {
            Text(title)
        },
        text = {
            LazyColumn(
                modifier =
                    Modifier.heightIn(
                        max = 560.dp,
                    ),
                verticalArrangement =
                    Arrangement.spacedBy(
                        12.dp,
                    ),
            ) {
                item {
                    Text(
                        text =
                            description,
                        style =
                            MaterialTheme
                                .typography
                                .bodyMedium,
                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,
                    )
                }

                item {
                    OutlinedTextField(
                        value =
                            form.name,
                        onValueChange = {
                            value ->
                            onFormChange {
                                it.copy(
                                    name = value,
                                )
                            }
                        },
                        modifier =
                            Modifier.fillMaxWidth(),
                        label = {
                            Text("환자 이름 *")
                        },
                        enabled =
                            !isSaving,
                        singleLine = true,
                    )
                }

                item {
                    OutlinedTextField(
                        value =
                            form.birthDate,
                        onValueChange = {
                            value ->
                            onFormChange {
                                it.copy(
                                    birthDate =
                                        value,
                                )
                            }
                        },
                        modifier =
                            Modifier.fillMaxWidth(),
                        label = {
                            Text("생년월일")
                        },
                        placeholder = {
                            Text("YYYY-MM-DD")
                        },
                        supportingText = {
                            Text(
                                "예: 1950-01-01",
                            )
                        },
                        keyboardOptions =
                            KeyboardOptions(
                                keyboardType =
                                    KeyboardType
                                        .Number,
                            ),
                        enabled =
                            !isSaving,
                        singleLine = true,
                    )
                }

                item {
                    Column {
                        Text(
                            text = "성별",
                            style =
                                MaterialTheme
                                    .typography
                                    .labelLarge,
                        )

                        Row(
                            modifier =
                                Modifier
                                    .fillMaxWidth(),
                            horizontalArrangement =
                                Arrangement.spacedBy(
                                    8.dp,
                                ),
                        ) {
                            FilterChip(
                                selected =
                                    form.gender ==
                                        "MALE",
                                onClick = {
                                    onFormChange {
                                        it.copy(
                                            gender =
                                                "MALE",
                                        )
                                    }
                                },
                                label = {
                                    Text("남성")
                                },
                                enabled =
                                    !isSaving,
                            )

                            FilterChip(
                                selected =
                                    form.gender ==
                                        "FEMALE",
                                onClick = {
                                    onFormChange {
                                        it.copy(
                                            gender =
                                                "FEMALE",
                                        )
                                    }
                                },
                                label = {
                                    Text("여성")
                                },
                                enabled =
                                    !isSaving,
                            )

                            FilterChip(
                                selected =
                                    form.gender
                                        .isBlank(),
                                onClick = {
                                    onFormChange {
                                        it.copy(
                                            gender = "",
                                        )
                                    }
                                },
                                label = {
                                    Text("미선택")
                                },
                                enabled =
                                    !isSaving,
                            )
                        }
                    }
                }

                item {
                    OutlinedTextField(
                        value =
                            form.relation,
                        onValueChange = {
                            value ->
                            onFormChange {
                                it.copy(
                                    relation =
                                        value,
                                )
                            }
                        },
                        modifier =
                            Modifier.fillMaxWidth(),
                        label = {
                            Text("보호자와의 관계")
                        },
                        placeholder = {
                            Text(
                                "예: 부모, 배우자",
                            )
                        },
                        enabled =
                            !isSaving,
                        singleLine = true,
                    )
                }

                item {
                    OutlinedTextField(
                        value =
                            form.phone,
                        onValueChange = {
                            value ->
                            onFormChange {
                                it.copy(
                                    phone = value,
                                )
                            }
                        },
                        modifier =
                            Modifier.fillMaxWidth(),
                        label = {
                            Text("환자 연락처")
                        },
                        placeholder = {
                            Text(
                                "010-0000-0000",
                            )
                        },
                        keyboardOptions =
                            KeyboardOptions(
                                keyboardType =
                                    KeyboardType
                                        .Phone,
                            ),
                        enabled =
                            !isSaving,
                        singleLine = true,
                    )
                }

                item {
                    OutlinedTextField(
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
                        modifier =
                            Modifier.fillMaxWidth(),
                        label = {
                            Text("진단 및 질환")
                        },
                        placeholder = {
                            Text(
                                "예: 고혈압, 당뇨",
                            )
                        },
                        enabled =
                            !isSaving,
                        minLines = 2,
                        maxLines = 3,
                    )
                }

                item {
                    OutlinedTextField(
                        value =
                            form.cognitiveStatus,
                        onValueChange = {
                            value ->
                            onFormChange {
                                it.copy(
                                    cognitiveStatus =
                                        value,
                                )
                            }
                        },
                        modifier =
                            Modifier.fillMaxWidth(),
                        label = {
                            Text("인지 상태")
                        },
                        placeholder = {
                            Text(
                                "예: 정상, 경도 저하",
                            )
                        },
                        enabled =
                            !isSaving,
                        singleLine = true,
                    )
                }

                item {
                    OutlinedTextField(
                        value =
                            form.mobilityStatus,
                        onValueChange = {
                            value ->
                            onFormChange {
                                it.copy(
                                    mobilityStatus =
                                        value,
                                )
                            }
                        },
                        modifier =
                            Modifier.fillMaxWidth(),
                        label = {
                            Text("거동 상태")
                        },
                        placeholder = {
                            Text(
                                "예: 독립 보행 가능",
                            )
                        },
                        enabled =
                            !isSaving,
                        singleLine = true,
                    )
                }

                item {
                    OutlinedTextField(
                        value =
                            form.address,
                        onValueChange = {
                            value ->
                            onFormChange {
                                it.copy(
                                    address = value,
                                )
                            }
                        },
                        modifier =
                            Modifier.fillMaxWidth(),
                        label = {
                            Text("주소")
                        },
                        enabled =
                            !isSaving,
                        minLines = 2,
                        maxLines = 3,
                    )
                }

                item {
                    OutlinedTextField(
                        value =
                            form.memo,
                        onValueChange = {
                            value ->
                            onFormChange {
                                it.copy(
                                    memo = value,
                                )
                            }
                        },
                        modifier =
                            Modifier.fillMaxWidth(),
                        label = {
                            Text("메모")
                        },
                        enabled =
                            !isSaving,
                        minLines = 3,
                        maxLines = 5,
                    )
                }

                if (errorMessage != null) {
                    item {
                        Text(
                            text =
                                errorMessage,
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .error,
                        )
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = onConfirm,
                enabled =
                    !isSaving,
            ) {
                if (isSaving) {
                    CircularProgressIndicator()
                } else {
                    Text(confirmLabel)
                }
            }
        },
        dismissButton = {
            TextButton(
                onClick = onDismiss,
                enabled =
                    !isSaving,
            ) {
                Text("취소")
            }
        },
    )
}