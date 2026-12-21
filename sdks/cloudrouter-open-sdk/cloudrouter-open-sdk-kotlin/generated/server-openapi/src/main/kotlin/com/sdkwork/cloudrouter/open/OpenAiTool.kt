package com.sdkwork.cloudrouter.open

data class OpenAiTool(
    val description: String? = null,
    val function: OpenAiFunctionDefinition? = null,
    val name: String? = null,
    val parameters: OpenAiJsonSchema? = null,
    val strict: Boolean? = null,
    val type: String
)
