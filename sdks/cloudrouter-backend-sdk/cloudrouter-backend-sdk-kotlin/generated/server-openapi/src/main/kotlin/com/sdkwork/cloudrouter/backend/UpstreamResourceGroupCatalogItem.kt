package com.sdkwork.cloudrouter.backend

data class UpstreamResourceGroupCatalogItem(
    val capabilities: List<String>,
    val description: String,
    val groupCode: String,
    val groupName: String,
    val groupType: String,
    val resourceCount: String,
    val selectionMode: String,
    val sortOrder: String,
    val vendorCodes: List<String>
)
