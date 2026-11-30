use serde::{Deserialize, Serialize};

/// Ai collection release schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollectionRelease {
    /// Created at field on ai collection release.
    #[serde(rename = "createdAt")]
    pub created_at: String,

    /// Id field on ai collection release.
    pub id: String,

    /// Item count field on ai collection release.
    #[serde(rename = "itemCount")]
    pub item_count: String,

    /// Name field on ai collection release.
    pub name: String,

    /// Notes field on ai collection release.
    pub notes: String,

    /// Published at field on ai collection release.
    #[serde(rename = "publishedAt")]
    pub published_at: String,

    /// Published by field on ai collection release.
    #[serde(rename = "publishedBy")]
    pub published_by: String,

    /// Release no field on ai collection release.
    #[serde(rename = "releaseNo")]
    pub release_no: i64,

    /// Release status field on ai collection release.
    #[serde(rename = "releaseStatus")]
    pub release_status: String,
}
