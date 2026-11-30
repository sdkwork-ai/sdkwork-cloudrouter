use serde::{Deserialize, Serialize};

/// Admin storage garbage collection create request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminStorageGarbageCollectionCreateRequest {
    /// Criteria field on admin storage garbage collection create request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub criteria: Option<std::collections::HashMap<String, String>>,

    /// Dry run field on admin storage garbage collection create request.
    #[serde(rename = "dryRun")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub dry_run: Option<bool>,

    /// Dry run sample field on admin storage garbage collection create request.
    #[serde(rename = "dryRunSample")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub dry_run_sample: Option<String>,

    /// Job type field on admin storage garbage collection create request.
    #[serde(rename = "jobType")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub job_type: Option<String>,

    /// Retention window field on admin storage garbage collection create request.
    #[serde(rename = "retentionWindow")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub retention_window: Option<String>,

    /// Target field on admin storage garbage collection create request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub target: Option<String>,
}
