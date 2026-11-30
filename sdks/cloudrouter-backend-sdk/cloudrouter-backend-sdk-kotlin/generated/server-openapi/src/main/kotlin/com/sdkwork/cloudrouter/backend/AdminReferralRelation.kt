package com.sdkwork.cloudrouter.backend

data class AdminReferralRelation(
    val claimedAt: String,
    val id: String,
    val inviteCode: String,
    val invitee: String,
    val inviter: String,
    val rewardStatus: String,
    val source: String
)
