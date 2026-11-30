package com.sdkwork.cloudrouter.backend

data class UpstreamSupplierEndpointListResponse(
    val items: List<UpstreamSupplierEndpoint>,
    val pageInfo: PageInfo
)
