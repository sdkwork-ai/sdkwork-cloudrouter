package com.sdkwork.cloudrouter.backend

data class UpstreamResourceCatalogItem(
    val apiEndpointCode: String,
    val capabilities: List<String>,
    val capability: String,
    val displayName: String,
    val modalityCode: String,
    val resourceCode: String,
    val resourceType: String,
    val sortOrder: String,
    val vendorCode: String
)
