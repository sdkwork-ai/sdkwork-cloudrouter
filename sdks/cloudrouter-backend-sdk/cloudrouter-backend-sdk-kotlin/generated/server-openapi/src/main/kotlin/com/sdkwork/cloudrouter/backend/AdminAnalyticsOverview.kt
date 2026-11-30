package com.sdkwork.cloudrouter.backend

data class AdminAnalyticsOverview(
    val endTime: String,
    val insights: List<AdminAnalyticsInsight>,
    val modalityDistribution: List<AdminAnalyticsPieItem>,
    val modelDistribution: List<AdminAnalyticsPieItem>,
    val modelRankings: AdminAnalyticsModelRankings,
    val rankingSize: Int,
    val startTime: String,
    val summary: AdminAnalyticsSummary,
    val timeRange: String,
    val trend: List<AdminAnalyticsTrendPoint>,
    val userRankings: AdminAnalyticsUserRankings
)
