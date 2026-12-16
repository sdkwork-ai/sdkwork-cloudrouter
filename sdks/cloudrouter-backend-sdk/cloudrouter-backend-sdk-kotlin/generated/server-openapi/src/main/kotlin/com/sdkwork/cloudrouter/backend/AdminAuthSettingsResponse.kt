package com.sdkwork.cloudrouter.backend

data class AdminAuthSettingsResponse(
    val accountScopePolicy: Map<String, Any>,
    val inviteCodePolicy: AdminAuthInviteCodePolicy,
    val leftRailMode: String,
    val loginMethods: List<String>,
    val oauthLoginEnabled: Boolean,
    val oauthProviders: List<String>,
    val oauthRegion: String,
    val qrLoginEnabled: Boolean,
    val qrLoginType: String,
    val recoveryMethods: List<String>,
    val registerMethods: List<String>,
    val sessionTtlDays: Int,
    val sessionTtlDaysMax: Int,
    val verificationPolicy: Map<String, String>,
    val wechat: Map<String, String>
)
