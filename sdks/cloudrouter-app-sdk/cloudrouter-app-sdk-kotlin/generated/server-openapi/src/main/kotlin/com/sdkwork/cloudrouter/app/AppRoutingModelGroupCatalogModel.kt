package com.sdkwork.cloudrouter.app

data class AppRoutingModelGroupCatalogModel(
    val catalogKey: String,
    val defaultGroupCodes: List<String>,
    val defaultSource: String? = null,
    val displayName: String,
    val groups: List<AppRoutingModelGroupOption>,
    val modalities: List<String>,
    val model: String,
    val vendorCode: String
)
