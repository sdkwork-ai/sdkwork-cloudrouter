package com.sdkwork.cloudrouter.backend

data class UsageAttributionView(
    val applicationId: String? = null,
    val authorizationOrganizationId: String? = null,
    val authorizationOrganizationNameSnapshot: String? = null,
    val billingOrganizationId: String? = null,
    val billingOrganizationNameSnapshot: String? = null,
    val billingWalletId: String? = null,
    val commerceOrderId: String? = null,
    val commercePaymentId: String? = null,
    val commerceSubscriptionId: String? = null,
    val enterpriseOrderId: String? = null,
    val enterpriseOrderNo: String? = null,
    val reasonCode: String? = null,
    val resolvedAtEpochMillis: String? = null,
    val seatAllocationMethod: String? = null,
    val seatAssignedAtEpochMillis: String? = null,
    val seatId: String? = null,
    val seatNameSnapshot: String? = null,
    val seatPolicyId: String? = null,
    val seatStatus: String,
    val snapshot: Map<String, String>? = null,
    val status: String,
    val tenantId: String? = null,
    val userId: String? = null,
    val userNameSnapshot: String? = null
)
