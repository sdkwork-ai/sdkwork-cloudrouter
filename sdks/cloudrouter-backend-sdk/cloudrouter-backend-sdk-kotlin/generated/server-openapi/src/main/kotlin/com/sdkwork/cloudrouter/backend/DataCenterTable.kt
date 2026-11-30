package com.sdkwork.cloudrouter.backend

data class DataCenterTable(
    val columnCount: Int,
    val id: String,
    val kind: String,
    val name: String,
    val owner: String,
    val rowCount: String,
    val updatedAt: String
)
