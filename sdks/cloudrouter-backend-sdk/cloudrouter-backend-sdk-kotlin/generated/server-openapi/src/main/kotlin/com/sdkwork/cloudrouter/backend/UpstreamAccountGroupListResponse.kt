package com.sdkwork.cloudrouter.backend

data class UpstreamAccountGroupListResponse(
    val items: List<UpstreamAccountGroup>,
    val pageInfo: PageInfo
)
