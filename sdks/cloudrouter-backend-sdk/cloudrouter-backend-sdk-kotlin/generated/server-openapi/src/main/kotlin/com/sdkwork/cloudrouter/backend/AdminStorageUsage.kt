package com.sdkwork.cloudrouter.backend

data class AdminStorageUsage(
    val fileCount: String,
    val id: String,
    val reservedBytes: String,
    val scope: String,
    val scopeId: String,
    val scopeType: String,
    val snapshotAt: String,
    val usedBytes: String
)
