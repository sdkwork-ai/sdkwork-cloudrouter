use serde::{Deserialize, Serialize};

/// Platform CORS policy document and its layered effective view.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminCorsSettingsResponse {
    /// Timestamp of the applied document snapshot.
    #[serde(rename = "appliedAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub applied_at: Option<String>,

    /// Per-process cache window before a saved change is re-read.
    #[serde(rename = "cacheTtlSeconds")]
    pub cache_ttl_seconds: i64,

    /// Console-managed defaults applied to every environment.
    pub defaults: serde_json::Value,

    /// Read-only deployment floor merged from configuration.
    pub deployment: serde_json::Value,

    /// Merged policy applied by the edge right now.
    pub effective: serde_json::Value,

    /// Lifecycle environment the effective policy resolves for.
    pub environment: String,

    /// Lifecycle environments the console can target.
    #[serde(rename = "environmentOptions")]
    pub environment_options: Vec<String>,

    /// Override of the selected environment, when one is declared.
    #[serde(rename = "environmentOverride")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub environment_override: Option<serde_json::Value>,

    /// Effective origins with the layer each one came from.
    pub origins: Vec<serde_json::Value>,

    /// Whether the environment applies the production CORS posture.
    #[serde(rename = "productionLike")]
    pub production_like: bool,

    /// Document version (change signal); int64 serialized as a decimal string.
    pub version: String,
}
