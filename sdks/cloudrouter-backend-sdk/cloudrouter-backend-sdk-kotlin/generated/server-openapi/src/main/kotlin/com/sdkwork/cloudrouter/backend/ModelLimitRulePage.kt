package com.sdkwork.cloudrouter.backend

data class ModelLimitRulePage(
    val items: List<Map<String, String>>,
    val pageInfo: PageInfo
)
