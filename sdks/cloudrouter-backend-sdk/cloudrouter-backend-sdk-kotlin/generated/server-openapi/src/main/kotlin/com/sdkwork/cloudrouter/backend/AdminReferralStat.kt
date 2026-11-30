package com.sdkwork.cloudrouter.backend

data class AdminReferralStat(
    val bonusAwarded: String,
    val id: String,
    val inviter: String,
    val link: String,
    val totalInvited: String,
    val totalRevenue: String
)
