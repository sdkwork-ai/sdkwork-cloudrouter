package com.sdkwork.cloudrouter.backend

data class UpstreamSupplierRechargeOverview(
    val accountCode: String,
    val accountId: String,
    val agreement: String,
    val balance: UpstreamRechargeBalance,
    val currencyCode: String,
    val customAmountSupported: Boolean,
    val id: String,
    val maxAmount: String,
    val minAmount: String,
    val options: List<UpstreamRechargeOption>,
    val pointsUnit: String,
    val refreshedAt: String,
    val supplierId: String,
    val supplierName: String,
    val supplierType: String
)
