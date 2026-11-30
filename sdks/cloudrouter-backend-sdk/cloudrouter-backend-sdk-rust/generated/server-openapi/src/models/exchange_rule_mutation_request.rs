use serde::{Deserialize, Serialize};

/// Exchange rule mutation request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ExchangeRuleMutationRequest {
    /// Rate field on exchange rule mutation request.
    pub rate: String,

    /// Source asset type field on exchange rule mutation request.
    #[serde(rename = "sourceAssetType")]
    pub source_asset_type: String,

    /// Status field on exchange rule mutation request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<String>,

    /// Target asset type field on exchange rule mutation request.
    #[serde(rename = "targetAssetType")]
    pub target_asset_type: String,
}
