package com.sdkwork.cloudrouter.app

data class AppRoutingApiKey(
    val accountGroups: List<AppRoutingApiKeyAccountGroup>,
    val createdAt: String,
    val displayKey: String,
    val id: String,
    val name: String,
    val status: String,
    val totalUsage: String
)
