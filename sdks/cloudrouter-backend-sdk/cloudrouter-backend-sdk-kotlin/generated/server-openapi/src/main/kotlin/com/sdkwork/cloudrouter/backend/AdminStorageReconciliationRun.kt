package com.sdkwork.cloudrouter.backend

data class AdminStorageReconciliationRun(
    val bucketId: String,
    val bucketName: String,
    val completedAt: String,
    val dryRun: Boolean,
    val id: String,
    val issueCount: String,
    val issues: String,
    val providerCode: String,
    val providerId: String,
    val runId: String,
    val runType: String,
    val scope: String,
    val startedAt: String,
    val status: String
)
