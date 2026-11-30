package com.sdkwork.cloudrouter.backend

data class CacheOverview(
    val instances: List<Map<String, String>>,
    val namespacePolicies: List<Map<String, String>>,
    val summary: Map<String, String>
)
