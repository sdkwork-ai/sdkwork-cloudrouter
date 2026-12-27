use serde::{Deserialize, Serialize};

/// Initialize official upstream account groups request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct InitializeOfficialUpstreamAccountGroupsRequest {
    /// When true, return the plan without creating any groups.
    #[serde(rename = "dryRun")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub dry_run: Option<bool>,

    /// Locale field on initialize official upstream account groups request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub locale: Option<String>,
}
