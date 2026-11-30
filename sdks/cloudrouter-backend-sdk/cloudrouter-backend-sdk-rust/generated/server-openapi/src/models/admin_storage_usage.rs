use serde::{Deserialize, Serialize};

/// Admin storage usage schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminStorageUsage {
    /// File count field on admin storage usage.
    #[serde(rename = "fileCount")]
    pub file_count: String,

    /// Id field on admin storage usage.
    pub id: String,

    /// Reserved bytes field on admin storage usage.
    #[serde(rename = "reservedBytes")]
    pub reserved_bytes: String,

    /// Scope field on admin storage usage.
    pub scope: String,

    /// Scope id field on admin storage usage.
    #[serde(rename = "scopeId")]
    pub scope_id: String,

    /// Scope type field on admin storage usage.
    #[serde(rename = "scopeType")]
    pub scope_type: String,

    /// Snapshot at field on admin storage usage.
    #[serde(rename = "snapshotAt")]
    pub snapshot_at: String,

    /// Used bytes field on admin storage usage.
    #[serde(rename = "usedBytes")]
    pub used_bytes: String,
}
