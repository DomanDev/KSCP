package com.domandev.kscp.data.repository

import com.domandev.kscp.data.remote.api.CaregiverApi
import com.domandev.kscp.data.remote.dto.CaregiverProfileDto
import com.domandev.kscp.data.remote.dto.CaregiverProfileUpdateRequestDto
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive

data class CaregiverProfile(
    val id: String,
    val name: String,
    val experienceYears: Int,
    val introduction: String,
    val services: List<String>,
    val serviceRegions: List<String>,
    val languages: List<String>,
    val certifications: List<String>,
    val preferredWorkTypes: List<String>,
    val baseHourlyRate: String,
    val rating: String?,
    val reviewCount: Int,
    val status: String,
)

class CaregiverRepository(
    private val caregiverApi:
        CaregiverApi,
) {

    suspend fun getMyProfile():
        CaregiverProfile {
        return caregiverApi
            .getMyProfile()
            .toDomain()
    }

    suspend fun updateMyProfile(
        experienceYears: Int,
        introduction: String,
        services: List<String>,
        serviceRegions: List<String>,
        languages: List<String>,
        certifications: List<String>,
        preferredWorkTypes: List<String>,
        baseHourlyRate: Int,
    ): CaregiverProfile {
        return caregiverApi
            .updateMyProfile(
                CaregiverProfileUpdateRequestDto(
                    experienceYears =
                        experienceYears,
                    introduction =
                        introduction,
                    services = services,
                    serviceRegions =
                        serviceRegions,
                    languages = languages,
                    certifications =
                        certifications,
                    preferredWorkTypes =
                        preferredWorkTypes,
                    baseHourlyRate =
                        baseHourlyRate,
                ),
            )
            .toDomain()
    }
}

private fun CaregiverProfileDto.toDomain():
    CaregiverProfile {
    return CaregiverProfile(
        id = id,
        name = name,
        experienceYears =
            experienceYears ?: 0,
        introduction =
            introduction.orEmpty(),
        services =
            services.toStringList(),
        serviceRegions =
            serviceRegions.toStringList(),
        languages =
            languages.toStringList(),
        certifications =
            certifications.toStringList(),
        preferredWorkTypes =
            preferredWorkTypes
                .toStringList(),
        baseHourlyRate =
            baseHourlyRate
                .toPlainText()
                ?: "0",
        rating =
            rating.toPlainText(),
        reviewCount =
            reviewCount,
        status =
            status,
    )
}

private fun List<JsonElement>.toStringList():
    List<String> {
    return mapNotNull { element ->
        val primitive =
            element as? JsonPrimitive
                ?: return@mapNotNull null

        primitive.content
            .trim()
            .takeIf {
                it.isNotBlank()
            }
    }
}

private fun JsonElement?.toPlainText():
    String? {
    if (
        this == null ||
        this is JsonNull
    ) {
        return null
    }

    return (this as? JsonPrimitive)
        ?.content
        ?.trim()
        ?.takeIf {
            it.isNotBlank()
        }
}