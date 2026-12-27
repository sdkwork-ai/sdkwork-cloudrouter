use serde::{Deserialize, Serialize};

use crate::models::{OfficialUpstreamAccountGroupsInitialization};

/// Initialize official upstream account groups response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct InitializeOfficialUpstreamAccountGroupsResponse {
    /// Item field on initialize official upstream account groups response.
    pub item: OfficialUpstreamAccountGroupsInitialization,
}
