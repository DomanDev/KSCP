package com.domandev.kscp.feature.guardianpatient

import java.util.Locale

internal fun String?
    .toGuardianPatientGenderLabel(
        missingLabel:
            String = "미등록",
    ): String {

    val value =
        this
            ?.trim()
            .orEmpty()

    if (
        value.isBlank()
    ) {
        return missingLabel
    }

    return when (
        value.uppercase(
            Locale.US,
        )
    ) {
        "MALE",
        "M",
        "남",
        "남자",
        "남성" ->
            "남성"

        "FEMALE",
        "F",
        "여",
        "여자",
        "여성" ->
            "여성"

        else ->
            value
    }
}

internal fun String?
    .toGuardianPatientCognitiveStatusLabel(
        missingLabel:
            String = "미등록",
    ): String {

    val value =
        this
            ?.trim()
            .orEmpty()

    if (
        value.isBlank()
    ) {
        return missingLabel
    }

    return when (
        value.uppercase(
            Locale.US,
        )
    ) {
        "NORMAL" ->
            "정상"

        "MILD_DEMENTIA" ->
            "경도 치매"

        "SEVERE_DEMENTIA" ->
            "중증 치매"

        "OTHER" ->
            "기타"

        else ->
            value
    }
}

internal fun String?
    .toGuardianPatientMobilityStatusLabel(
        missingLabel:
            String = "미등록",
    ): String {

    val value =
        this
            ?.trim()
            .orEmpty()

    if (
        value.isBlank()
    ) {
        return missingLabel
    }

    return when (
        value.uppercase(
            Locale.US,
        )
    ) {
        "INDEPENDENT" ->
            "독립 보행"

        "WALKER" ->
            "보행 보조"

        "WHEELCHAIR" ->
            "휠체어"

        "BEDRIDDEN" ->
            "침상 생활"

        else ->
            value
    }
}