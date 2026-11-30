package com.sdkwork.cloudrouter.backend

data class AdminAnalyticsModelRankItem(
    val averageTokensPerRequest: String,
    val catalogKey: String,
    val errorRate: String,
    val modality: String,
    val model: String,
    val points: String,
    val rank: Int,
    val requestCount: String,
    val totalTokens: String,
    val upstreamCost: String,
    val userCount: String,
    val vendor: String
)
