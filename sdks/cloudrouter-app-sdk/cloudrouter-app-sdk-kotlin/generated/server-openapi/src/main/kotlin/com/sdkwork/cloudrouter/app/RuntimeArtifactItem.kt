package com.sdkwork.cloudrouter.app

data class RuntimeArtifactItem(
    val artifactType: String,
    val contentText: String,
    val createdAt: String,
    val id: String,
    val invocationId: String,
    val mimeType: String,
    val name: String,
    val resource: MediaResource,
    val sha256: String,
    val sizeBytes: String,
    val storageKey: String
)
