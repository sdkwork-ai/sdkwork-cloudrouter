use serde::{Deserialize, Serialize};

use crate::models::{OfficialUpstreamAccountGroupPlanItem};

/// Official upstream account groups initialization schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialUpstreamAccountGroupsInitialization {
    /// Created field on official upstream account groups initialization.
    pub created: Vec<OfficialUpstreamAccountGroupPlanItem>,

    /// Created count field on official upstream account groups initialization.
    #[serde(rename = "createdCount")]
    pub created_count: i64,

    /// Dry run field on official upstream account groups initialization.
    #[serde(rename = "dryRun")]
    pub dry_run: bool,

    /// Locale field on official upstream account groups initialization.
    pub locale: String,

    /// Planned field on official upstream account groups initialization.
    pub planned: Vec<OfficialUpstreamAccountGroupPlanItem>,

    /// Skipped field on official upstream account groups initialization.
    pub skipped: Vec<OfficialUpstreamAccountGroupPlanItem>,
}
