package com.sdkwork.cloudrouter.backend

data class UpstreamAccountGroupRouteExplanation(
    val accountGroupId: String,
    val apiCode: String,
    val apiKeyId: String,
    val billingMeter: String,
    val blockedReasons: List<UpstreamRouteExplainIssue>,
    val candidateCount: Int,
    val capability: String,
    val catalogKey: String,
    val groupCode: String,
    val id: String,
    val model: String,
    val pricingPlanCode: String,
    val ready: Boolean,
    val resourceCode: String,
    val selectedCandidates: List<UpstreamRouteExplainCandidate>,
    val source: String,
    val warnings: List<UpstreamRouteExplainIssue>
)
