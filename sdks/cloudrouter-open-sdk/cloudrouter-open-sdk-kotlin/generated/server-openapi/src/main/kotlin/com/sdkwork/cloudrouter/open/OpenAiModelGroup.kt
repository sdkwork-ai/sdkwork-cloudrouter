package com.sdkwork.cloudrouter.open

data class OpenAiModelGroup(
    val code: String,
    val defaultForModel: Boolean,
    val id: String,
    val name: String,
    val saleMultiplier: String? = null
)
