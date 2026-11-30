package com.sdkwork.cloudrouter.backend

data class CacheOperationOutcome(
    val cacheKey: String,
    val deletedEntries: String,
    val instanceName: String,
    val namespace: String,
    val operation: String,
    val refreshedEntries: String,
    val status: String
)
