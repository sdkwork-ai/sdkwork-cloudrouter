package com.sdkwork.cloudrouter.backend

data class AdminAuthSettingsUpdateRequest(
    val accountScopePolicy: Map<String, Any>? = null,
    val inviteCodePolicy: AdminAuthInviteCodePolicyUpdateRequest? = null,
    val leftRailMode: String? = null,
    val loginMethods: List<String>? = null,
    val oauthLoginEnabled: Boolean? = null,
    val oauthProviders: List<String>? = null,
    val oauthRegion: String? = null,
    val qrLoginEnabled: Boolean? = null,
    val qrLoginType: String? = null,
    val recoveryMethods: List<String>? = null,
    val registerMethods: List<String>? = null,
    val sessionTtlDays: Int? = null,
    val verificationPolicy: Map<String, String>? = null,
    val wechat: Map<String, String>? = null
)
