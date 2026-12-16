package com.sdkwork.cloudrouter.app

data class DashboardChartPoint(
    val audioWhisper: Double,
    val audioWhisperCost: Double,
    val imageMidjourneyDallE: Double,
    val imageMidjourneyDallECost: Double,
    val llmText: Double,
    val llmTextCost: Double,
    val musicSuno: Double,
    val musicSunoCost: Double,
    val time: String,
    val videoRunwaySora: Double,
    val videoRunwaySoraCost: Double
)
