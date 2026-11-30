package com.sdkwork.cloudrouter.backend

data class UpstreamAccountListResponse(
    val items: List<UpstreamAccount>,
    val pageInfo: PageInfo
)
