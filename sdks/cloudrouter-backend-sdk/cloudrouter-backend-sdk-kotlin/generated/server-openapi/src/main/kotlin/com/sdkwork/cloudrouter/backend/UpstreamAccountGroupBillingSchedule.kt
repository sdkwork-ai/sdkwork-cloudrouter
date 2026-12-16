package com.sdkwork.cloudrouter.backend

data class UpstreamAccountGroupBillingSchedule(
    val holidayDates: List<String>,
    val peakWindows: List<UpstreamAccountGroupBillingPeakWindow>,
    val timeZone: String
)
