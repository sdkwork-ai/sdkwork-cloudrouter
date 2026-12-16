package com.sdkwork.cloudrouter.app

data class SettingsDataResponse(
    val language: String,
    val notifications: SettingsNotifications,
    val timezone: String,
    val webhookUrl: String
)
