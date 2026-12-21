use serde::{Deserialize, Serialize};

/// OpenAI-compatible open ai model group schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OpenAiModelGroup {
    /// Stable account group code.
    pub code: String,

    /// Whether this is the group the model routes through when the caller sends no account-group override.
    #[serde(rename = "defaultForModel")]
    pub default_for_model: bool,

    /// Numeric account group id as a string (wire int64 contract).
    pub id: String,

    /// Display name of the account group.
    pub name: String,

    /// The group's sale multiplier (what a caller on this group pays relative to the catalog price; 1 is list price). Omitted when the catalog carries no group rows.
    #[serde(rename = "saleMultiplier")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sale_multiplier: Option<String>,
}
