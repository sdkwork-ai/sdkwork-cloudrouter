package com.sdkwork.cloudrouter.app

data class NotificationItem(
    val actionUrl: String? = null,
    val appId: String,
    val archived: Boolean,
    val content: String,
    val desc: String,
    val id: String,
    val popupSeen: Boolean,
    val read: Boolean,
    val showAsPopup: Boolean,
    val time: String,
    val title: String,
    val type: String
)
