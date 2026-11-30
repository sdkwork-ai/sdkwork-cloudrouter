package com.sdkwork.cloudrouter.backend

data class UsageAttributionView(
    val tenantId: String? = null,
    val userId: String? = null,
    val authorizationOrganizationId: String? = null,
    val billingOrganizationId: String? = null,
    val applicationId: String? = null,
    val enterpriseOrderId: String? = null,
    val enterpriseOrderNo: String? = null,
    val seatId: String? = null,
    val seatNameSnapshot: String? = null,
    val seatAssignedAtEpochMillis: String? = null,
    val seatAllocationMethod: String? = null,
    val seatPolicyId: String? = null,
    val userNameSnapshot: String? = null,
    val authorizationOrganizationNameSnapshot: String? = null,
    val billingOrganizationNameSnapshot: String? = null,
    val status: String,
    val seatStatus: String,
    val reasonCode: String? = null,
    val resolvedAtEpochMillis: String? = null,
    val commerceOrderId: String? = null,
    val commerceSubscriptionId: String? = null,
    val commercePaymentId: String? = null,
    val billingWalletId: String? = null,
    val snapshot: Map<String, Any>? = null
)
