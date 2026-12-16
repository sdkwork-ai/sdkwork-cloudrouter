package com.sdkwork.cloudrouter.app

data class UpdateSettingsNotificationsRequest(
    val apiMonitor: Boolean,
    val billReminder: Boolean,
    val quotaWarning: Boolean
)
