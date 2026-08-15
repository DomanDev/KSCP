package com.domandev.kscp.feature.home

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.dp

object RoleMenuIcons {
    val Home: ImageVector = webOutlineIcon(
        "WebHome",
        "M3 10.5 12 3l9 7.5",
        "M5.5 9.5V20h13V9.5",
        "M9.5 20v-6h5v6",
    )

    val Patients: ImageVector = webOutlineIcon(
        "WebPatients",
        circlePath(9f, 7.5f, 3.5f),
        "M3.5 20a5.5 5.5 0 0 1 11 0",
        "M16 10.5a3 3 0 1 0-1.4-5.65",
        "M15.5 15.5A5 5 0 0 1 20.5 20",
    )

    val CarePlan: ImageVector = webOutlineIcon(
        "WebAiSchedule",
        roundedRectPath(4f, 5f, 16f, 15f, 2f),
        "M8 3.5v3",
        "M16 3.5v3",
        "M4 9h16",
        "M9 14.5h6",
        "M12 11.5v6",
    )

    val CaregiverMatching: ImageVector = webOutlineIcon(
        "WebCaregivers",
        circlePath(12f, 7.5f, 3.5f),
        "M5.5 20a6.5 6.5 0 0 1 13 0",
        "M18.5 6.5 20 8l2-3",
    )

    val Billing: ImageVector = webOutlineIcon(
        "WebBilling",
        "M7 3.5h10a2 2 0 0 1 2 2v15l-3-1.5-3 1.5-3-1.5-3 1.5v-15a2 2 0 0 1 2-2Z",
        "M9.5 8h5",
        "M9.5 12h5",
        "M9.5 16h3",
    )

    val SeniorHealth: ImageVector = webOutlineIcon(
        "WebHealthTest",
        "M20.5 7.5c0 5-8.5 10.5-8.5 10.5S3.5 12.5 3.5 7.5A4.5 4.5 0 0 1 12 5a4.5 4.5 0 0 1 8.5 2.5Z",
        "M8 11h2.2l1.1-2.2 1.7 4.4 1.2-2.2H16",
    )

    val Messages: ImageVector = webOutlineIcon(
        "WebMessages",
        "M5 5.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-5 3v-13a2 2 0 0 1 2-2Z",
        "M8.5 10h7",
        "M8.5 13.5h4.5",
    )

    val Dashboard: ImageVector = Home

    val AssignmentRequests: ImageVector = webOutlineIcon(
        "WebRequests",
        "M4 6.5h16v11H4z",
        "m4 7 8 6 8-6",
        "M17.5 18.5 20 21",
        "M20 18.5 17.5 21",
    )

    val PatientManagement: ImageVector = Patients

    val CarePlanManage: ImageVector = webOutlineIcon(
        "WebCarePlan",
        roundedRectPath(5f, 4f, 14f, 17f, 2f),
        "M9 4.5V3h6v1.5",
        "M12 17.5s-4-2.4-4-5.2a2.2 2.2 0 0 1 4-1.4 2.2 2.2 0 0 1 4 1.4c0 2.8-4 5.2-4 5.2Z",
    )

    val CareRecords: ImageVector = webOutlineIcon(
        "WebRecords",
        "M6 3.5h8l4 4V20.5H6z",
        "M14 3.5v4h4",
        "M8.5 12h7",
        "M8.5 15.5h7",
    )

    val Schedule: ImageVector = webOutlineIcon(
        "WebSchedule",
        roundedRectPath(4f, 5f, 16f, 15f, 2f),
        "M8 3.5v3",
        "M16 3.5v3",
        "M4 9h16",
        "M8 13h2",
        "M14 13h2",
        "M8 17h2",
    )

    val Checklist: ImageVector = webOutlineIcon(
        "WebChecklist",
        "M9 6h11",
        "M9 12h11",
        "M9 18h11",
        "m4 6 1.3 1.3L7.5 5",
        "m4 12 1.3 1.3L7.5 11",
        "m4 18 1.3 1.3L7.5 17",
    )

    val Profile: ImageVector = webOutlineIcon(
        "WebProfile",
        circlePath(12f, 8f, 4f),
        "M5 20a7 7 0 0 1 14 0",
    )

    val Logout: ImageVector = webOutlineIcon(
        "WebLogout",
        "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4",
        "M16 17l5-5-5-5",
        "M21 12H9",
    )

    val Notifications: ImageVector = webOutlineIcon(
        "WebNotifications",
        "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9",
        "M10 21h4",
    )
}

private fun webOutlineIcon(
    name: String,
    vararg pathData: String,
): ImageVector {
    val builder = ImageVector.Builder(
        name = name,
        defaultWidth = 24.dp,
        defaultHeight = 24.dp,
        viewportWidth = 24f,
        viewportHeight = 24f,
    )

    pathData.forEachIndexed { index, data ->
        builder.addPath(
            pathData = PathParser()
                .parsePathString(data)
                .toNodes(),
            name = "$name-$index",
            fill = null,
            stroke = SolidColor(Color.Black),
            strokeLineWidth = 2f,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        )
    }

    return builder.build()
}

private fun circlePath(
    cx: Float,
    cy: Float,
    radius: Float,
): String {
    val right = cx + radius
    val left = cx - radius

    return "M$right $cy A$radius $radius 0 1 1 $left $cy " +
        "A$radius $radius 0 1 1 $right $cy Z"
}

private fun roundedRectPath(
    x: Float,
    y: Float,
    width: Float,
    height: Float,
    radius: Float,
): String {
    val right = x + width
    val bottom = y + height
    val leftArc = x + radius
    val rightArc = right - radius
    val topArc = y + radius
    val bottomArc = bottom - radius

    return "M$leftArc $y H$rightArc " +
        "A$radius $radius 0 0 1 $right $topArc " +
        "V$bottomArc " +
        "A$radius $radius 0 0 1 $rightArc $bottom " +
        "H$leftArc " +
        "A$radius $radius 0 0 1 $x $bottomArc " +
        "V$topArc " +
        "A$radius $radius 0 0 1 $leftArc $y Z"
}
