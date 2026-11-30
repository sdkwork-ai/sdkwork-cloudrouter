package com.sdkwork.cloudrouter.backend

data class AdminStorageDefaultBucket(
    val bucketId: String,
    val bucketName: String,
    val id: String,
    val logicalScope: String,
    val providerCode: String,
    val providerId: String,
    val providerType: String,
    val reason: String,
    val region: String,
    val status: String,
    val updatedAt: String
)
