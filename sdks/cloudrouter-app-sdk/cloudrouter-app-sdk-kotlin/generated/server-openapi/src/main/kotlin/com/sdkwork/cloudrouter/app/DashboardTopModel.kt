package com.sdkwork.cloudrouter.app

data class DashboardTopModel(
    val cost: Double,
    val isUp: Boolean,
    val modality: String,
    val name: String,
    val rank: String,
    val requests: String,
    val supplier: String,
    val trend: String
)
