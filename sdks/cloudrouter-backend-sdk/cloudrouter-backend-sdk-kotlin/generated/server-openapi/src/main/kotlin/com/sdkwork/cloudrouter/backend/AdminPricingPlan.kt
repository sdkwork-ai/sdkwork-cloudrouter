package com.sdkwork.cloudrouter.backend

data class AdminPricingPlan(
    val basePriceSide: String,
    val chargeMode: String? = null,
    val createdAt: String? = null,
    val currencyCode: String,
    val effectiveFrom: String? = null,
    val effectiveTo: String? = null,
    val fallbackPolicy: String,
    val id: String,
    val minimumChargeAmount: String,
    val planCode: String,
    val planName: String,
    val roundingMode: String,
    val settlementMode: String? = null,
    val status: String,
    val updatedAt: String? = null,
    val version: String? = null
)
