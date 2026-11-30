package com.sdkwork.cloudrouter.backend

data class AdminStorageReconciliationCreateRequest(
    val bucketId: String? = null,
    val dryRun: Boolean? = null,
    val providerId: String? = null,
    val reason: String? = null,
    val runType: String? = null
)
