use serde::{Deserialize, Serialize};

/// Admin storage reconciliation run schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminStorageReconciliationRun {
    /// Bucket id field on admin storage reconciliation run.
    #[serde(rename = "bucketId")]
    pub bucket_id: String,

    /// Bucket name field on admin storage reconciliation run.
    #[serde(rename = "bucketName")]
    pub bucket_name: String,

    /// Completed at field on admin storage reconciliation run.
    #[serde(rename = "completedAt")]
    pub completed_at: String,

    /// Dry run field on admin storage reconciliation run.
    #[serde(rename = "dryRun")]
    pub dry_run: bool,

    /// Id field on admin storage reconciliation run.
    pub id: String,

    /// Issue count field on admin storage reconciliation run.
    #[serde(rename = "issueCount")]
    pub issue_count: String,

    /// Issues field on admin storage reconciliation run.
    pub issues: String,

    /// Provider code field on admin storage reconciliation run.
    #[serde(rename = "providerCode")]
    pub provider_code: String,

    /// Provider id field on admin storage reconciliation run.
    #[serde(rename = "providerId")]
    pub provider_id: String,

    /// Run id field on admin storage reconciliation run.
    #[serde(rename = "runId")]
    pub run_id: String,

    /// Run type field on admin storage reconciliation run.
    #[serde(rename = "runType")]
    pub run_type: String,

    /// Scope field on admin storage reconciliation run.
    pub scope: String,

    /// Started at field on admin storage reconciliation run.
    #[serde(rename = "startedAt")]
    pub started_at: String,

    /// Status field on admin storage reconciliation run.
    pub status: String,
}
