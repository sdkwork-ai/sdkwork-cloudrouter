package com.sdkwork.cloudrouter.backend

data class CreateUpstreamAccountRequest(
    val accountCode: String? = null,
    val accountName: String,
    val accountType: String? = null,
    val apiKey: String? = null,
    val authMethodCode: String,
    val contractCostMultiplier: String? = null,
    val defaultBaseUrl: String? = null,
    val environment: Int? = null,
    val externalAccountId: String? = null,
    val memberships: List<CreateUpstreamAccountMembershipInput>? = null,
    val mockEnabled: Boolean? = null,
    val preferredEndpointId: String? = null,
    val protocols: List<LlmProtocolConfig>? = null,
    val quotaLimit: String? = null,
    val regionCode: String? = null,
    val rpmLimit: String? = null,
    val status: Int? = null,
    val supplierId: String,
    val timeoutMs: Int? = null,
    val upstreamBalanceCurrency: String? = null
)
