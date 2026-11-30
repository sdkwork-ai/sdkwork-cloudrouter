package com.sdkwork.cloudrouter.backend

data class UpstreamAccount(
    val accountCode: String,
    val accountName: String,
    val accountType: String,
    val authMethodCode: String,
    val contractCostMultiplier: String,
    val defaultBaseUrl: String,
    val environment: Int,
    val externalAccountId: String,
    val healthStatus: Int,
    val id: String,
    val preferredEndpointId: String,
    val protocols: List<LlmProtocolConfig>,
    val quotaLimit: String,
    val quotaUsed: String,
    val regionCode: String,
    val rpmLimit: String,
    val status: Int,
    val supplierCode: String,
    val supplierId: String,
    val timeoutMs: Int,
    val updatedAt: String,
    val upstreamBalanceAmount: String,
    val upstreamBalanceCurrency: String,
    val uuid: String,
    val version: String
)
