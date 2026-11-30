use serde::{Deserialize, Serialize};

/// Admin storage default bucket schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminStorageDefaultBucket {
    /// Bucket id field on admin storage default bucket.
    #[serde(rename = "bucketId")]
    pub bucket_id: String,

    /// Bucket name field on admin storage default bucket.
    #[serde(rename = "bucketName")]
    pub bucket_name: String,

    /// Id field on admin storage default bucket.
    pub id: String,

    /// Logical scope field on admin storage default bucket.
    #[serde(rename = "logicalScope")]
    pub logical_scope: String,

    /// Provider code field on admin storage default bucket.
    #[serde(rename = "providerCode")]
    pub provider_code: String,

    /// Provider id field on admin storage default bucket.
    #[serde(rename = "providerId")]
    pub provider_id: String,

    /// Provider type field on admin storage default bucket.
    #[serde(rename = "providerType")]
    pub provider_type: String,

    /// Reason field on admin storage default bucket.
    pub reason: String,

    /// Region field on admin storage default bucket.
    pub region: String,

    /// Status field on admin storage default bucket.
    pub status: String,

    /// Updated at field on admin storage default bucket.
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
}
