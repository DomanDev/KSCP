package com.domandev.kscp.feature.guardianaiplan

import org.junit.Assert.assertEquals
import org.junit.Test

class GuardianAiScheduleTypeNormalizationTest {

    @Test
    fun emptySelectionUsesComprehensiveOnly() {
        assertEquals(
            listOf(
                "comprehensive",
            ),
            normalizeGuardianAiScheduleTypeIds(
                emptyList(),
            ),
        )
    }

    @Test
    fun cognitiveSelectionAddsComprehensive() {
        assertEquals(
            listOf(
                "comprehensive",
                "cognitive",
            ),
            normalizeGuardianAiScheduleTypeIds(
                listOf(
                    "cognitive",
                ),
            ),
        )
    }

    @Test
    fun functionalSelectionAddsComprehensive() {
        assertEquals(
            listOf(
                "comprehensive",
                "functional",
            ),
            normalizeGuardianAiScheduleTypeIds(
                listOf(
                    "functional",
                ),
            ),
        )
    }

    @Test
    fun bothAdditionalTypesAreCombinedWithComprehensive() {
        assertEquals(
            listOf(
                "comprehensive",
                "cognitive",
                "functional",
            ),
            normalizeGuardianAiScheduleTypeIds(
                listOf(
                    "cognitive",
                    "functional",
                ),
            ),
        )
    }

    @Test
    fun comprehensiveIsNotDuplicated() {
        assertEquals(
            listOf(
                "comprehensive",
                "cognitive",
            ),
            normalizeGuardianAiScheduleTypeIds(
                listOf(
                    "comprehensive",
                    "cognitive",
                    "comprehensive",
                ),
            ),
        )
    }
}