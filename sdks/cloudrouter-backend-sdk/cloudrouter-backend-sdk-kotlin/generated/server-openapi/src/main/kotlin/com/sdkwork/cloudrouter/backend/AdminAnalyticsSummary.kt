package com.sdkwork.cloudrouter.backend

data class AdminAnalyticsSummary(
    val activeModels: String,
    val activeUsers: String,
    val averagePointsPerRequest: String,
    val averageTokensPerRequest: String,
    val errorRate: String,
    val failedRequests: String,
    val successfulRequests: String,
    val totalPoints: String,
    val totalRequests: String,
    val totalTokens: String,
    val totalUsers: String,
    val upstreamCost: String
)
