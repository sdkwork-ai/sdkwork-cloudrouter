package com.sdkwork.cloudrouter.app

data class AppAuthRuntimeSettingsResponse(
    val accountScopePolicy: Map<String, Any>? = null,
    val inviteCodePolicy: Map<String, Any>,
    val leftRailMode: String,
    val loginMethods: List<String>,
    val oauthLoginEnabled: Boolean,
    val oauthProviders: List<String>,
    val oauthRegion: String,
    val qrLoginEnabled: Boolean,
    val qrLoginType: String,
    val recoveryMethods: List<String>,
    val registerMethods: List<String>,
    val verificationPolicy: Map<String, Any>
)
