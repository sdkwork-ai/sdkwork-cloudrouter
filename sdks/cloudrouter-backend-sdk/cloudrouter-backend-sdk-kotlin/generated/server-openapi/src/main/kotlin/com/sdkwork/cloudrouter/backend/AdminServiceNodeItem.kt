package com.sdkwork.cloudrouter.backend

data class AdminServiceNodeItem(
    val baseUrl: String,
    val deploymentProfile: String,
    val domain: String,
    val domains: List<String>,
    val healthStatus: String,
    val id: String,
    val ip: String,
    val name: String,
    val remark: String,
    val status: String,
    val updatedAt: String
)
