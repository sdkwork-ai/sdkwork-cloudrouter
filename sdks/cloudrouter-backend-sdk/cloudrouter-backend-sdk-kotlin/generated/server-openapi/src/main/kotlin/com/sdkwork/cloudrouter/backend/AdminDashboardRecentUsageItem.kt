package com.sdkwork.cloudrouter.backend

data class AdminDashboardRecentUsageItem(
    val billingMode: String,
    val cost: String,
    val id: String,
    val isApiUser: Boolean,
    val model: String,
    val status: String,
    val time: String,
    val type: String,
    val usageCount: Double? = null,
    val usageIn: Double? = null,
    val usageOut: Double? = null,
    val user: String
)
