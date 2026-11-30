package com.sdkwork.cloudrouter.backend

data class ExchangeRuleMutationRequest(
    val rate: String,
    val sourceAssetType: String,
    val status: String? = null,
    val targetAssetType: String
)
