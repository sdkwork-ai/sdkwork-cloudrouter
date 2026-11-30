package com.sdkwork.cloudrouter.backend

data class AdminAnalyticsUserRankItem(
    val email: String? = null,
    val modelDistribution: List<AdminAnalyticsPieItem>,
    val points: String,
    val rank: Int,
    val requestCount: String,
    val totalTokens: String,
    val userId: String,
    val userName: String
)
