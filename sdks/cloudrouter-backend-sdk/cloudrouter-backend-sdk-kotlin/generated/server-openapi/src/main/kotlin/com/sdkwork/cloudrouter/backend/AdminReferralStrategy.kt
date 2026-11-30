package com.sdkwork.cloudrouter.backend

data class AdminReferralStrategy(
    val description: String,
    val endsAt: String,
    val id: String,
    val maxRewardsPerInviter: String,
    val name: String,
    val rewardTarget: String,
    val rewardType: String,
    val rewardValue: String,
    val startsAt: String,
    val status: String,
    val triggerEvent: String,
    val updatedAt: String
)
