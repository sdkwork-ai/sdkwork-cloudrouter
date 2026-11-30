use serde::{Deserialize, Serialize};

/// Ai collection status update request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollectionStatusUpdateRequest {
    /// Notes field on ai collection status update request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub notes: Option<String>,

    /// Publish status field on ai collection status update request.
    #[serde(rename = "publishStatus")]
    pub publish_status: String,
}
