package com.sdkwork.cloudrouter.backend

data class AiCollectionCategory(
    val categoryCode: String,
    val collectionCount: String,
    val collectionKind: String,
    val createdAt: String,
    val description: String,
    val iconRef: String,
    val id: String,
    val isSystem: Boolean,
    val name: String,
    val parentId: String,
    val sortOrder: Int,
    val status: String,
    val updatedAt: String
)
