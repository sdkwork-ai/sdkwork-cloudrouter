package com.sdkwork.cloudrouter.backend

data class DataCenterAudit(
    val action: String,
    val actor: String,
    val at: String,
    val id: String,
    val object_: String,
    val result: String,
    val rowCount: String
)
