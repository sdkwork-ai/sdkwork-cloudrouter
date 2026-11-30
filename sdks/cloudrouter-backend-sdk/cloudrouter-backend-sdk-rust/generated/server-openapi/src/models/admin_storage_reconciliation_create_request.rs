use serde::{Deserialize, Serialize};

/// Admin storage reconciliation create request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminStorageReconciliationCreateRequest {
    /// Bucket id field on admin storage reconciliation create request.
    #[serde(rename = "bucketId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub bucket_id: Option<String>,

    /// Dry run field on admin storage reconciliation create request.
    #[serde(rename = "dryRun")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub dry_run: Option<bool>,

    /// Provider id field on admin storage reconciliation create request.
    #[serde(rename = "providerId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub provider_id: Option<String>,

    /// Reason field on admin storage reconciliation create request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reason: Option<String>,

    /// Run type field on admin storage reconciliation create request.
    #[serde(rename = "runType")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub run_type: Option<String>,
}
