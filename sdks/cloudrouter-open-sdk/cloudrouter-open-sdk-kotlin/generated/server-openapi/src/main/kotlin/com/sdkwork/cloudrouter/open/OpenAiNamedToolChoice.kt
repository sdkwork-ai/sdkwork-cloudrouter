package com.sdkwork.cloudrouter.open

data class OpenAiNamedToolChoice(
    val function: OpenAiNamedToolChoiceFunction? = null,
    val name: String? = null,
    val type: String
)
