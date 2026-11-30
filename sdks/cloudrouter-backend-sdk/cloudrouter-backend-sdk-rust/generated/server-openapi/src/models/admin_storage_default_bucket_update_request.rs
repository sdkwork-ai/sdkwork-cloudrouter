use serde::{Deserialize, Serialize};

/// Admin storage default bucket update request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminStorageDefaultBucketUpdateRequest {
    /// Bucket id field on admin storage default bucket update request.
    #[serde(rename = "bucketId")]
    pub bucket_id: String,

    /// Reason field on admin storage default bucket update request.
    pub reason: String,
}
