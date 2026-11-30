package com.sdkwork.cloudrouter.backend

data class AdminStorageGarbageCollectionJobListResponse(
    val items: List<AdminStorageGarbageCollectionJob>,
    val pageInfo: PageInfo
)
