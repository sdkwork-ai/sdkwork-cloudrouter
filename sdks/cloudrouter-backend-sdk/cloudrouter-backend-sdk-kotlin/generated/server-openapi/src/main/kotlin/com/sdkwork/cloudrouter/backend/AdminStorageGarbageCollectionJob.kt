package com.sdkwork.cloudrouter.backend

data class AdminStorageGarbageCollectionJob(
    val candidateCount: String,
    val completedAt: String,
    val createdAt: String,
    val dryRun: Boolean,
    val id: String,
    val jobId: String,
    val jobType: String,
    val retention: String,
    val status: String,
    val target: String
)
