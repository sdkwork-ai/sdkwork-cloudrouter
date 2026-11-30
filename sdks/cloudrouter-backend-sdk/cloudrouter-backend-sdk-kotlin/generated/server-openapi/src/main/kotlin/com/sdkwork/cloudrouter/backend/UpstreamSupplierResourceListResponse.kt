package com.sdkwork.cloudrouter.backend

data class UpstreamSupplierResourceListResponse(
    val items: List<UpstreamResourceEntitlement>,
    val pageInfo: PageInfo
)
