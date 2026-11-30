package com.sdkwork.cloudrouter.backend

data class AdminReferralStrategyMutationRequest(
    val description: String? = null,
    val endsAt: String? = null,
    val maxRewardsPerInviter: Int? = null,
    val name: String? = null,
    val rewardTarget: String? = null,
    val rewardType: String? = null,
    val rewardValue: String? = null,
    val startsAt: String? = null,
    val status: String? = null,
    val triggerEvent: String? = null
)
