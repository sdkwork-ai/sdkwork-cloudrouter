package com.sdkwork.cloudrouter.backend

data class AdminAnalyticsModelRankings(
    val points: List<AdminAnalyticsModelRankItem>,
    val requests: List<AdminAnalyticsModelRankItem>,
    val tokens: List<AdminAnalyticsModelRankItem>
)
