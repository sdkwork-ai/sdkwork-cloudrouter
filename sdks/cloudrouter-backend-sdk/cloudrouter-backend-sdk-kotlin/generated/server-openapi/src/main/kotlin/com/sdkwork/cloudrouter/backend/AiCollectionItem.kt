package com.sdkwork.cloudrouter.backend

data class AiCollectionItem(
    val capabilityIconRef: String,
    val capabilityKey: String,
    val capabilityName: String,
    val capabilityType: String,
    val capabilityVersion: String,
    val collectionId: String,
    val config: Map<String, String>,
    val createdAt: String,
    val enabled: Boolean,
    val id: String,
    val sortOrder: Int,
    val updatedAt: String
)
