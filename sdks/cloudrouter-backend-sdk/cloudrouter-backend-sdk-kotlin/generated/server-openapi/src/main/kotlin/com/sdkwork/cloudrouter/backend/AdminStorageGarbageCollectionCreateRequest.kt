package com.sdkwork.cloudrouter.backend

data class AdminStorageGarbageCollectionCreateRequest(
    val criteria: Map<String, String>? = null,
    val dryRun: Boolean? = null,
    val dryRunSample: String? = null,
    val jobType: String? = null,
    val retentionWindow: String? = null,
    val target: String? = null
)
