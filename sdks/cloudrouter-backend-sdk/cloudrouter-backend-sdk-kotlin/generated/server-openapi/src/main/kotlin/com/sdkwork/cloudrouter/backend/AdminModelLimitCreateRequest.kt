package com.sdkwork.cloudrouter.backend

data class AdminModelLimitCreateRequest(
    val accountGroup: String,
    val model: String,
    val rpm: Double,
    val tpm: String
)
