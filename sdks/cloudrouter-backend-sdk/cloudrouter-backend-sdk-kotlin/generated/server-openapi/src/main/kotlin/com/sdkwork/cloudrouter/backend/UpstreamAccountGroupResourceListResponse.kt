package com.sdkwork.cloudrouter.backend

data class UpstreamAccountGroupResourceListResponse(
    val items: List<UpstreamResourceEntitlement>,
    val pageInfo: PageInfo
)
