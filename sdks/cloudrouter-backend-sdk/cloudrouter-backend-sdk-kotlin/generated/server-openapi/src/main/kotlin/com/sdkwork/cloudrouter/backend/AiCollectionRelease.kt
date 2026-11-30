package com.sdkwork.cloudrouter.backend

data class AiCollectionRelease(
    val createdAt: String,
    val id: String,
    val itemCount: String,
    val name: String,
    val notes: String,
    val publishedAt: String,
    val publishedBy: String,
    val releaseNo: Int,
    val releaseStatus: String
)
