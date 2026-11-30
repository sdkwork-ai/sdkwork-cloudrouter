package com.sdkwork.cloudrouter.backend

data class UpstreamAccountResourceListResponse(
    val items: List<UpstreamResourceEntitlement>,
    val pageInfo: PageInfo
)
