package com.sdkwork.cloudrouter.backend

data class InstallationStatusResponse(
    val catalogSource: String,
    val catalogVersion: String,
    val changed: Boolean,
    val environment: String,
    val externalCatalog: Boolean,
    val lastCatalogRefreshStatus: String,
    val schemaVersion: String,
    val seedProfile: String,
    val status: String
)
