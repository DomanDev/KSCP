package com.domandev.kscp.feature.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.CaregiverAssignedSchedule
import com.domandev.kscp.data.repository.CaregiverAssignment
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverCareRecordRepository
import com.domandev.kscp.data.repository.CaregiverScheduleTask
import com.domandev.kscp.data.repository.GuardianCaregiverAssignment
import com.domandev.kscp.data.repository.GuardianCaregiverRepository
import com.domandev.kscp.data.repository.GuardianPatient
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.feature.record.buildCaregiverChecklistPatients
import com.domandev.kscp.feature.guardianpatient.findCurrentGuardianAssignment
import com.domandev.kscp.feature.guardianpatient.resolveGuardianCareStatus
import com.domandev.kscp.feature.guardianpatient.toGuardianCareStatusLabel
import com.domandev.kscp.feature.guardianpatient.toGuardianPatientGenderLabel
import java.time.Period
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

private val koreaZone =
    ZoneId.of(
        "Asia/Seoul",
    )

class GuardianHomeViewModel(
    private val patientRepository:
        GuardianPatientRepository,

    private val caregiverRepository:
        GuardianCaregiverRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            GuardianHomeUiState(),
        )

    val uiState:
        StateFlow<GuardianHomeUiState> =
        _uiState.asStateFlow()

    init {
        loadDashboard()
    }

    fun loadDashboard() {
        if (
            _uiState.value
                .isLoading
        ) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading =
                        true,

                    warningMessage =
                        null,

                    errorMessage =
                        null,
                )
            }

            val patientsResult =
                runCatching {
                    patientRepository
                        .getPatients()
                }

            val assignmentsResult =
                runCatching {
                    caregiverRepository
                        .getMyAssignments()
                }

            val billingResult =
                runCatching {
                    caregiverRepository
                        .getBillingOverview()
                }

            if (
                patientsResult.isFailure &&
                assignmentsResult.isFailure
            ) {
                _uiState.update {
                    it.copy(
                        isLoading =
                            false,

                        hasLoaded =
                            true,

                        errorMessage =
                            "대시보드 정보를 불러오지 못했습니다.",
                    )
                }

                return@launch
            }

            val patients =
                patientsResult
                    .getOrDefault(
                        emptyList(),
                    )

            val assignments =
                assignmentsResult
                    .getOrDefault(
                        emptyList(),
                    )

            val billingSummary =
                billingResult
                    .getOrNull()
                    ?.summary

            val inProgressPatientIds =
                assignments
                    .filter {
                        it.status ==
                            "ACCEPTED" ||
                            it.status ==
                            "ACTIVE"
                    }
                    .map {
                        it.patientId
                    }
                    .toSet()

            val pendingPatientIds =
                assignments
                    .filter {
                        it.status ==
                            "REQUESTED"
                    }
                    .map {
                        it.patientId
                    }
                    .toSet()

            val summaries =
                patients
                    .take(
                        4,
                    )
                    .map {
                        patient ->

                        val patientAssignments =
                            assignments
                                .filter {
                                    it.patientId ==
                                        patient.id
                                }

                        val currentAssignment =
                            findCurrentGuardianAssignment(
                                assignments =
                                    assignments,

                                patientId =
                                    patient.id,
                            )

                        val careStatus =
                            resolveGuardianCareStatus(
                                assignments =
                                    assignments,

                                patientId =
                                    patient.id,

                                fallbackStatus =
                                    patient.careStatus,
                            )

                        GuardianHomePatientSummary(
                            id =
                                patient.id,

                            name =
                                patient.name,

                            age =
                                patient
                                    .birthDate
                                    .toGuardianAgeText(),

                            gender =
                                patient
                                    .gender
                                    .toGuardianPatientGenderLabel(
                                        missingLabel =
                                            "성별 미등록",
                                    ),

                            diagnosis =
                                patient
                                    .diagnosis
                                    ?.trim()
                                    ?.takeIf {
                                        it.isNotBlank()
                                    }
                                    ?: "진단 정보 없음",

                            careStatus =
                                careStatus,

                            status =
                                careStatus
                                    .toGuardianCareStatusLabel(),

                            currentAssignment =
                                currentAssignment,

                            pendingRequestCount =
                                patientAssignments
                                    .count {
                                        it.status ==
                                            "REQUESTED"
                                    },
                        )
                    }

            val warning =
                buildList {
                    if (
                        patientsResult.isFailure
                    ) {
                        add(
                            "환자",
                        )
                    }

                    if (
                        assignmentsResult.isFailure
                    ) {
                        add(
                            "배정",
                        )
                    }

                    if (
                        billingResult.isFailure
                    ) {
                        add(
                            "청구",
                        )
                    }
                }
                    .takeIf {
                        it.isNotEmpty()
                    }
                    ?.joinToString(
                        separator =
                            "·",

                        postfix =
                            " 정보를 일부 불러오지 못했습니다.",
                    )

            _uiState.update {
                it.copy(
                    registeredPatientCount =
                        patients.size,

                    inProgressCareCount =
                        inProgressPatientIds.size,

                    pendingAssignmentCount =
                        pendingPatientIds.size,

                    estimatedBillingAmount =
                        billingSummary
                            ?.automaticEstimatedAmount
                            ?: 0L,

                    unresolvedBillingCount =
                        billingSummary
                            ?.unresolvedBillableCount
                            ?: 0,

                    hasBillingLoaded =
                        billingResult
                            .isSuccess,

                    patientSummaries =
                        summaries,

                    isLoading =
                        false,

                    hasLoaded =
                        true,

                    warningMessage =
                        warning,

                    errorMessage =
                        null,
                )
            }
        }
    }

    class Factory(
        private val patientRepository:
            GuardianPatientRepository,

        private val caregiverRepository:
            GuardianCaregiverRepository,
    ) : ViewModelProvider.Factory {

        @Suppress(
            "UNCHECKED_CAST",
        )
        override fun <T : ViewModel>
            create(
                modelClass:
                    Class<T>,
            ): T {

            if (
                modelClass
                    .isAssignableFrom(
                        GuardianHomeViewModel::
                            class.java,
                    )
            ) {
                return GuardianHomeViewModel(
                    patientRepository =
                        patientRepository,

                    caregiverRepository =
                        caregiverRepository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}

class CaregiverHomeViewModel(
    private val assignmentRepository:
        CaregiverAssignmentRepository,

    private val careRecordRepository:
        CaregiverCareRecordRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            CaregiverHomeUiState(),
        )

    val uiState:
        StateFlow<CaregiverHomeUiState> =
        _uiState.asStateFlow()

    init {
        loadDashboard()
    }

    fun loadDashboard() {
        if (
            _uiState.value
                .isLoading
        ) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading =
                        true,

                    warningMessage =
                        null,

                    errorMessage =
                        null,
                )
            }

            val assignmentsResult =
                runCatching {
                    assignmentRepository
                        .getReceivedAssignments()
                }

            val schedulesResult =
                runCatching {
                    assignmentRepository
                        .getAssignedSchedules()
                }

            if (
                assignmentsResult.isFailure &&
                schedulesResult.isFailure
            ) {
                _uiState.update {
                    it.copy(
                        isLoading =
                            false,

                        hasLoaded =
                            true,

                        errorMessage =
                            "대시보드 정보를 불러오지 못했습니다.",
                    )
                }

                return@launch
            }

            val assignments =
                assignmentsResult
                    .getOrDefault(
                        emptyList(),
                    )

            val scheduleLoadResult =
                schedulesResult
                    .getOrNull()

            val schedules =
                scheduleLoadResult
                    ?.schedules
                    .orEmpty()

            val today =
                LocalDate.now(
                    koreaZone,
                )

            val activeAssignments =
                assignments
                    .filter {
                        it.status ==
                            CaregiverAssignment
                                .STATUS_ACCEPTED ||
                            it.status ==
                            CaregiverAssignment
                                .STATUS_ACTIVE
                    }

            val assignedPatientCount =
                activeAssignments
                    .map {
                        it.patientId
                    }
                    .distinct()
                    .size

            val pendingRequestCount =
                assignments
                    .count {
                        it.status ==
                            CaregiverAssignment
                                .STATUS_REQUESTED
                    }

            val todayScheduleRows =
                schedules
                    .mapNotNull {
                        row ->

                        val tasks =
                            row.tasksForDate(
                                date =
                                    today,
                            )

                        if (
                            tasks.isEmpty()
                        ) {
                            null
                        } else {
                            row to tasks
                        }
                    }

            val todayTaskCount =
                todayScheduleRows
                    .sumOf {
                        (_, tasks) ->
                        tasks.size
                    }

            val todayPatientCount =
                todayScheduleRows
                    .map {
                        (row, _) ->
                        row.assignment
                            .patientId
                    }
                    .distinct()
                    .size

            val weeklyPlannedHours =
                schedules
                    .sumOf {
                        row ->
                        row.currentWeekHours(
                            referenceDate =
                                today,
                        )
                    }

            var checklistCompleted =
                0

            var checklistTotal =
                0

            var checklistLoadFailed =
                false

            val checklistPatientSummaries =
                mutableListOf<
                    CaregiverHomeChecklistPatientSummary
                >()

            val checklistPatients =
                buildCaregiverChecklistPatients(
                    schedules =
                        schedules,

                    careDate =
                        today,
                )
                    .filter {
                        patient ->

                        /*
                        * 오늘 실제로 체크해야 하는 환자만
                        * 홈 체크리스트에 표시한다.
                        *
                        * canEdit:
                        * ACTIVE 상태이면서
                        * 돌봄 완료 요청 대기가 아닌 상태
                        *
                        * items.isNotEmpty():
                        * 오늘 체크할 항목이 1개 이상 존재
                        */
                        patient.canEdit &&
                            patient.items
                                .isNotEmpty()
                    }

            checklistPatients
                .forEach {
                    patient ->

                    val currentItemIds =
                        patient.items
                            .map {
                                it.id
                            }
                            .toSet()

                    var patientCompletedCount =
                        0

                    var patientLoadFailed =
                        false

                    try {
                        val stored =
                            careRecordRepository
                                .getDailyScheduleChecklist(
                                    assignmentId =
                                        patient.assignmentId,

                                    careDate =
                                        today.toString(),
                                )

                        patientCompletedCount =
                            stored
                                .checkedItemIds
                                .distinct()
                                .count {
                                    it in
                                        currentItemIds
                                }

                        checklistCompleted +=
                            patientCompletedCount

                        checklistTotal +=
                            currentItemIds.size
                    } catch (
                        exception:
                            HttpException
                    ) {
                        if (
                            exception.code() ==
                            404
                        ) {
                            /*
                            * 아직 오늘 기록을 한 번도
                            * 저장하지 않은 환자.
                            *
                            * 완료는 0개지만 오늘 해야 할
                            * 전체 항목에는 포함한다.
                            */
                            checklistTotal +=
                                currentItemIds.size
                        } else {
                            checklistLoadFailed =
                                true

                            patientLoadFailed =
                                true
                        }
                    } catch (
                        _: Exception
                    ) {
                        checklistLoadFailed =
                            true

                        patientLoadFailed =
                            true
                    }

                    checklistPatientSummaries +=
                        CaregiverHomeChecklistPatientSummary(
                            assignmentId =
                                patient.assignmentId,

                            patientName =
                                patient.patientName,

                            completedCount =
                                patientCompletedCount,

                            totalCount =
                                currentItemIds.size,

                            loadFailed =
                                patientLoadFailed,
                        )
                }

            val warnings =
                buildList {
                    if (
                        assignmentsResult.isFailure
                    ) {
                        add(
                            "배정 정보",
                        )
                    }

                    if (
                        schedulesResult.isFailure
                    ) {
                        add(
                            "스케줄 정보",
                        )
                    }

                    if (
                        scheduleLoadResult
                            ?.missingScheduleCount
                            ?.let {
                                it > 0
                            } ==
                        true
                    ) {
                        add(
                            "일부 환자 스케줄",
                        )
                    }

                    if (
                        checklistLoadFailed
                    ) {
                        add(
                            "일부 체크리스트",
                        )
                    }
                }

            _uiState.update {
                it.copy(
                    assignedPatientCount =
                        assignedPatientCount,

                    pendingRequestCount =
                        pendingRequestCount,

                    todayTaskCount =
                        todayTaskCount,

                    todayPatientCount =
                        todayPatientCount,

                    checklistCompletedCount =
                        checklistCompleted,

                    checklistTotalCount =
                        checklistTotal,

                    todayChecklistPatients =
                        checklistPatientSummaries,

                    weeklyPlannedHours =
                        weeklyPlannedHours,

                    isLoading =
                        false,

                    hasLoaded =
                        true,

                    warningMessage =
                        warnings
                            .takeIf {
                                it.isNotEmpty()
                            }
                            ?.joinToString(
                                separator =
                                    ", ",
                                postfix =
                                    " 정보를 불러오지 못했습니다.",
                            ),

                    errorMessage =
                        null,
                )
            }
        }
    }

    class Factory(
        private val assignmentRepository:
            CaregiverAssignmentRepository,

        private val careRecordRepository:
            CaregiverCareRecordRepository,
    ) : ViewModelProvider.Factory {

        @Suppress(
            "UNCHECKED_CAST",
        )
        override fun <T : ViewModel>
            create(
                modelClass:
                    Class<T>,
            ): T {

            if (
                modelClass
                    .isAssignableFrom(
                        CaregiverHomeViewModel::
                            class.java,
                    )
            ) {
                return CaregiverHomeViewModel(
                    assignmentRepository =
                        assignmentRepository,

                    careRecordRepository =
                        careRecordRepository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}

private fun CaregiverAssignedSchedule.tasksForDate(
    date:
        LocalDate,
): List<CaregiverScheduleTask> {

    val start =
        schedule.startDate
            .toLocalDateOrNull()
            ?: return emptyList()

    val end =
        schedule.endDate
            .toLocalDateOrNull()
            ?: return emptyList()

    if (
        date.isBefore(
            start,
        ) ||
        date.isAfter(
            end,
        )
    ) {
        return emptyList()
    }

    return schedule.days
        .firstOrNull {
            it.day
                .toDayOfWeekOrNull() ==
                date.dayOfWeek
        }
        ?.tasks
        .orEmpty()
        .filter {
            !it.isDayOffTask()
        }
}

private fun CaregiverAssignedSchedule.currentWeekHours(
    referenceDate:
        LocalDate,
): Double {

    val monday =
        referenceDate
            .minusDays(
                (
                    referenceDate
                        .dayOfWeek
                        .value -
                        DayOfWeek
                            .MONDAY
                            .value
                    )
                    .toLong(),
            )

    return (
        0L..6L
        )
        .sumOf {
            offset ->

            tasksForDate(
                date =
                    monday.plusDays(
                        offset,
                    ),
            )
                .sumOf {
                    task ->
                    task.time
                        .toTaskDurationHours()
                }
        }
}

private fun String.toTaskDurationHours():
    Double {

    val matches =
        clockRegex
            .findAll(
                trim(),
            )
            .toList()

    if (
        matches.isEmpty()
    ) {
        return 0.0
    }

    val start =
        matches.first()
            .toClockValue(
                inheritedMeridiem =
                    null,
            )
            ?: return 0.0

    if (
        matches.size ==
        1
    ) {
        return 1.0
    }

    val end =
        matches[1]
            .toClockValue(
                inheritedMeridiem =
                    start.second,
            )
            ?: return 1.0

    var duration =
        end.first -
            start.first

    if (
        duration <=
        0.0
    ) {
        duration +=
            24.0
    }

    return duration
}

private val clockRegex =
    Regex(
        pattern =
            """(?:(오전|오후|am|pm)\s*)?(\d{1,2})(?::(\d{2}))?""",

        option =
            RegexOption
                .IGNORE_CASE,
    )

private fun MatchResult.toClockValue(
    inheritedMeridiem:
        String?,
): Pair<Double, String?>? {

    val meridiem =
        groups[1]
            ?.value
            ?.lowercase(
                Locale.ROOT,
            )
            ?: inheritedMeridiem

    var hour =
        groups[2]
            ?.value
            ?.toIntOrNull()
            ?: return null

    val minute =
        groups[3]
            ?.value
            ?.toIntOrNull()
            ?: 0

    if (
        hour !in
        0..23 ||
        minute !in
        0..59
    ) {
        return null
    }

    when (
        meridiem
    ) {
        "오전",
        "am",
        -> {
            if (
                hour ==
                12
            ) {
                hour =
                    0
            }
        }

        "오후",
        "pm",
        -> {
            if (
                hour <
                12
            ) {
                hour +=
                    12
            }
        }
    }

    return (
        hour +
            minute /
            60.0
        ) to
        meridiem
}

private fun String.toDayOfWeekOrNull():
    DayOfWeek? {

    return when (
        trim()
            .lowercase(
                Locale.ROOT,
            )
            .replace(
                " ",
                "",
            )
    ) {
        "월",
        "월요일",
        "mon",
        "monday",
        ->
            DayOfWeek.MONDAY

        "화",
        "화요일",
        "tue",
        "tuesday",
        ->
            DayOfWeek.TUESDAY

        "수",
        "수요일",
        "wed",
        "wednesday",
        ->
            DayOfWeek.WEDNESDAY

        "목",
        "목요일",
        "thu",
        "thursday",
        ->
            DayOfWeek.THURSDAY

        "금",
        "금요일",
        "fri",
        "friday",
        ->
            DayOfWeek.FRIDAY

        "토",
        "토요일",
        "sat",
        "saturday",
        ->
            DayOfWeek.SATURDAY

        "일",
        "일요일",
        "sun",
        "sunday",
        ->
            DayOfWeek.SUNDAY

        else ->
            null
    }
}

private fun CaregiverScheduleTask.isDayOffTask():
    Boolean {

    val text =
        listOf(
            title,
            category,
            detail,
        )
            .joinToString(
                " ",
            )
            .replace(
                Regex(
                    """\s+""",
                ),
                "",
            )
            .lowercase(
                Locale.ROOT,
            )

    return listOf(
        "휴무",
        "휴일",
        "근무없음",
        "일정없음",
        "dayoff",
        "offday",
    )
        .any {
            it in
                text
        }
}

private fun String.toLocalDateOrNull():
    LocalDate? {

    return try {
        LocalDate.parse(
            this,
        )
    } catch (
        _: Exception
    ) {
        null
    }
}

private fun String?.toGuardianAgeText():
    String {

    val birthDate =
        this
            ?.let {
                value ->

                runCatching {
                    LocalDate.parse(
                        value,
                    )
                }
                    .getOrNull()
            }
            ?: return "나이 미등록"

    val today =
        LocalDate.now(
            koreaZone,
        )

    if (
        birthDate.isAfter(
            today,
        )
    ) {
        return "나이 미등록"
    }

    return "${
        Period.between(
            birthDate,
            today,
        ).years
    }세"
}
