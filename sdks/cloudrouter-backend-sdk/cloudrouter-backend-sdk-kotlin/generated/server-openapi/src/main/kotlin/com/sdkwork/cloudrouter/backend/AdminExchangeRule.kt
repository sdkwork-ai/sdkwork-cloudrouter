package com.sdkwork.cloudrouter.backend

data class AdminExchangeRule(
    val id: String,
    val rate: String,
    val sourceAssetType: String,
    val status: String,
    val targetAssetType: String
)
