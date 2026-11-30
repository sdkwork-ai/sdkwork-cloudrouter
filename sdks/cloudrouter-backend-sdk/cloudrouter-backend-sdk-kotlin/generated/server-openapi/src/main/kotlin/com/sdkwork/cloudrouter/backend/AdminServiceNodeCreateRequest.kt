package com.sdkwork.cloudrouter.backend

data class AdminServiceNodeCreateRequest(
    val baseUrl: String? = null,
    val deploymentProfile: String? = null,
    val domain: String? = null,
    val domains: List<String>? = null,
    val ip: String? = null,
    val name: String,
    val remark: String? = null,
    val status: String? = null
)
