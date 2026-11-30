package com.sdkwork.cloudrouter.backend

data class DataCenterSource(
    val health: String,
    val id: String,
    val kind: String,
    val lastTestedAt: String,
    val name: String,
    val tableCount: String
)
