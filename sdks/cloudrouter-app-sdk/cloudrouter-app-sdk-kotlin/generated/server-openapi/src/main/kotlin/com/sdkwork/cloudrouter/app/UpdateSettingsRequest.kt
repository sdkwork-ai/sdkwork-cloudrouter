package com.sdkwork.cloudrouter.app

data class UpdateSettingsRequest(
    val language: String,
    val notifications: UpdateSettingsNotificationsRequest,
    val timezone: String,
    val webhookUrl: String
)
