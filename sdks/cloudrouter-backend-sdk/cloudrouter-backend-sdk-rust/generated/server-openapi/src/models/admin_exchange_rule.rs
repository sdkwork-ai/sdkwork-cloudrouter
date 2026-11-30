use serde::{Deserialize, Serialize};

/// Admin exchange rule schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminExchangeRule {
    /// Id field on admin exchange rule.
    pub id: String,

    /// Rate field on admin exchange rule.
    pub rate: String,

    /// Source asset type field on admin exchange rule.
    #[serde(rename = "sourceAssetType")]
    pub source_asset_type: String,

    /// Status field on admin exchange rule.
    pub status: String,

    /// Target asset type field on admin exchange rule.
    #[serde(rename = "targetAssetType")]
    pub target_asset_type: String,
}
