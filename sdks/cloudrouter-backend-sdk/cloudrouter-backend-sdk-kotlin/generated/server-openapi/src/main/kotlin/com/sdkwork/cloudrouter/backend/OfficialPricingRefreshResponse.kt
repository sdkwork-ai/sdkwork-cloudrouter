package com.sdkwork.cloudrouter.backend

data class OfficialPricingRefreshResponse(
    val catalogVersion: String,
    val changed: Boolean,
    val deprecatedPriceSettingCount: Int,
    val mode: String,
    val modelCount: Int,
    val priceBookCount: Int,
    val priceCount: Int,
    val rateCount: Int,
    val removedPriceSettingCount: Int,
    val restoredPriceSettingCount: Int,
    val snapshotId: String,
    val source: String,
    val syncRunId: String,
    val synced: Boolean,
    val vendorCount: Int
)
