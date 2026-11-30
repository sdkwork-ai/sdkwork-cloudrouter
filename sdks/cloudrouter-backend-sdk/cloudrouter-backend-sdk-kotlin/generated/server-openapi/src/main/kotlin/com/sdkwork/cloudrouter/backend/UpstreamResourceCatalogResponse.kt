package com.sdkwork.cloudrouter.backend

data class UpstreamResourceCatalogResponse(
    val resourceGroups: List<UpstreamResourceGroupCatalogItem>,
    val resources: List<UpstreamResourceCatalogItem>
)
