package com.sdkwork.cloudrouter.backend

data class AdminAnalyticsUserRankings(
    val points: List<AdminAnalyticsUserRankItem>,
    val requests: List<AdminAnalyticsUserRankItem>,
    val tokens: List<AdminAnalyticsUserRankItem>
)
