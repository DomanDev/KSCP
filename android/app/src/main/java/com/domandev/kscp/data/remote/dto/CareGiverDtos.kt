package com.domandev.kscp.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

@Serializable
data class CaregiverProfileDto(
    val id: String,

    @SerialName("user_id")
    val userId: String? = null,

    val name: String,
    val phone: String? = null,
    val gender: String? = null,

    @SerialName("birth_date")
    val birthDate: String? = null,

    @SerialName("experience_years")
    val experienceYears: Int? = null,

    val introduction: String? = null,

    val services: List<JsonElement> =
        emptyList(),

    @SerialName("service_regions")
    val serviceRegions: List<JsonElement> =
        emptyList(),

    val languages: List<JsonElement> =
        emptyList(),

    val certifications: List<JsonElement> =
        emptyList(),

    @SerialName("preferred_work_types")
    val preferredWorkTypes:
        List<JsonElement> = emptyList(),

    val availability: JsonObject =
        JsonObject(emptyMap()),

    @SerialName("base_hourly_rate")
    val baseHourlyRate: JsonElement? = null,

    val rating: JsonElement? = null,

    @SerialName("review_count")
    val reviewCount: Int = 0,

    val status: String,

    val profile: JsonObject =
        JsonObject(emptyMap()),

    @SerialName("created_at")
    val createdAt: String,

    @SerialName("updated_at")
    val updatedAt: String,
)

@Serializable
data class CaregiverProfileUpdateRequestDto(
    @SerialName("experience_years")
    val experienceYears: Int? = null,

    val introduction: String? = null,

    val services: List<String>? = null,

    @SerialName("service_regions")
    val serviceRegions: List<String>? = null,

    val languages: List<String>? = null,

    val certifications: List<String>? = null,

    @SerialName("preferred_work_types")
    val preferredWorkTypes:
        List<String>? = null,

    val availability:
        Map<String, List<Int>>? = null,

    @SerialName("base_hourly_rate")
    val baseHourlyRate: Int? = null,
)