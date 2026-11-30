use serde::{Deserialize, Serialize};

/// CacheOperationOutcome contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct CacheOperationOutcome {
    /// cacheKey field on CacheOperationOutcome.
    #[serde(rename = "cacheKey")]
    pub cache_key: String,

    /// deletedEntries field on CacheOperationOutcome.
    #[serde(rename = "deletedEntries")]
    pub deleted_entries: String,

    /// instanceName field on CacheOperationOutcome.
    #[serde(rename = "instanceName")]
    pub instance_name: String,

    /// namespace field on CacheOperationOutcome.
    pub namespace: String,

    /// operation field on CacheOperationOutcome.
    pub operation: String,

    /// refreshedEntries field on CacheOperationOutcome.
    #[serde(rename = "refreshedEntries")]
    pub refreshed_entries: String,

    /// status field on CacheOperationOutcome.
    pub status: String,
}
