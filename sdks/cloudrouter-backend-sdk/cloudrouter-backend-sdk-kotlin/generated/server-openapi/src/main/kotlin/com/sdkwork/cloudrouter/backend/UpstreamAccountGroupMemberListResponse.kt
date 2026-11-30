package com.sdkwork.cloudrouter.backend

data class UpstreamAccountGroupMemberListResponse(
    val items: List<UpstreamAccountGroupMember>,
    val pageInfo: PageInfo
)
