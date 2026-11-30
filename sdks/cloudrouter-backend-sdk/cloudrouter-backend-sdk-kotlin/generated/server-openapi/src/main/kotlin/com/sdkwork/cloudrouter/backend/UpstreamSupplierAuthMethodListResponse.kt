package com.sdkwork.cloudrouter.backend

data class UpstreamSupplierAuthMethodListResponse(
    val items: List<UpstreamSupplierAuthMethod>,
    val pageInfo: PageInfo
)
