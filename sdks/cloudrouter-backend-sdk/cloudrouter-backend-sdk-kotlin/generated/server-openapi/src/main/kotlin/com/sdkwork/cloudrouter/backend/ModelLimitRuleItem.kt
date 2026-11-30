package com.sdkwork.cloudrouter.backend

data class ModelLimitRuleItem(
    val accountGroup: String,
    val accountGroupId: String,
    val accountGroupName: String,
    val id: String,
    val model: String,
    val rpm: Double,
    val status: String,
    val tpm: Double
)
