package com.sdkwork.cloudrouter.backend

data class DefaultUpstreamAccountsInitialization(
    val accountsCreated: Int,
    val accountsSkipped: Int,
    val groupsCreated: Int,
    val groupsSkipped: Int,
    val items: List<DefaultUpstreamAccountInitializationItem>,
    val locale: String,
    val suppliersCreated: Int,
    val suppliersSkipped: Int,
    val suppliersTotal: Int,
    val suppliersUpdated: Int
)
