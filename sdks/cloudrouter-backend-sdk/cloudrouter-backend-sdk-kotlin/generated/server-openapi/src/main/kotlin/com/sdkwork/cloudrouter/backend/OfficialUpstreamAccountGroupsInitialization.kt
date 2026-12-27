package com.sdkwork.cloudrouter.backend

data class OfficialUpstreamAccountGroupsInitialization(
    val created: List<OfficialUpstreamAccountGroupPlanItem>,
    val createdCount: Int,
    val dryRun: Boolean,
    val locale: String,
    val planned: List<OfficialUpstreamAccountGroupPlanItem>,
    val skipped: List<OfficialUpstreamAccountGroupPlanItem>
)
