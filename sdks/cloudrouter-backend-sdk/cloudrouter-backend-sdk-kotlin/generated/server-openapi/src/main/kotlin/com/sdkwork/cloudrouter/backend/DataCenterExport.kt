package com.sdkwork.cloudrouter.backend

data class DataCenterExport(
    val datasetName: String,
    val expiresAt: String,
    val id: String,
    val requestedBy: String,
    val rowCount: String,
    val status: String
)
