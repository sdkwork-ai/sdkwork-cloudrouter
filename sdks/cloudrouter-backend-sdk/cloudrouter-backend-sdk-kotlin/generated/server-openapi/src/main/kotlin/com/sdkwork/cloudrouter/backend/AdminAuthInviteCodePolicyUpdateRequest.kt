package com.sdkwork.cloudrouter.backend

data class AdminAuthInviteCodePolicyUpdateRequest(
    val loginRequired: Boolean? = null,
    val registerRequired: Boolean? = null
)
