package com.sdkwork.cloudrouter.backend

data class AiCollection(
    val capabilityCounts: AiCollectionCapabilityCounts,
    val categoryId: String,
    val categoryName: String,
    val collectionKey: String,
    val collectionKind: String,
    val createdAt: String,
    val createdBy: String,
    val description: String,
    val featured: Boolean,
    val iconRef: String,
    val id: String,
    val itemCount: String,
    val items: List<AiCollectionItem>,
    val latestReleaseNo: Int,
    val name: String,
    val ownerUserId: String,
    val publishStatus: String,
    val publishedAt: String,
    val sortOrder: Int,
    val status: String,
    val summary: String,
    val tags: List<String>,
    val updatedAt: String,
    val updatedBy: String,
    val visibility: String
)
