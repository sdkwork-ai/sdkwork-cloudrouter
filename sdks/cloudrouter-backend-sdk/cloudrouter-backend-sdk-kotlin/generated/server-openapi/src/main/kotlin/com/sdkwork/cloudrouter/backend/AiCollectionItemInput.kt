package com.sdkwork.cloudrouter.backend

data class AiCollectionItemInput(
    val capabilityIconRef: String? = null,
    val capabilityKey: String,
    val capabilityName: String? = null,
    val capabilityType: String,
    val capabilityVersion: String? = null,
    val config: Map<String, String>? = null,
    val enabled: Boolean? = null,
    val sortOrder: Int? = null
)
