package com.sdkwork.cloudrouter.backend

data class UpstreamSupplierListResponse(
    val items: List<UpstreamSupplier>,
    val pageInfo: PageInfo
)
