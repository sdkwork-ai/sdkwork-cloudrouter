package com.sdkwork.cloudrouter.backend

data class UpstreamAccountGroupBillingPeakWindow(
    val daysOfWeek: List<Int>,
    val endDayOffset: Int,
    val endTime: String,
    val holidayOnly: Boolean? = null,
    val startTime: String,
    val windowCode: String
)
