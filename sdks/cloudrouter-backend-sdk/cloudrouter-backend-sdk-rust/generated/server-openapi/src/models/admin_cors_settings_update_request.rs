use serde::{Deserialize, Serialize};

/// Replaces the defaults and the selected environment override.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminCorsSettingsUpdateRequest {
    /// Removes the selected environment override (inherits the defaults).
    #[serde(rename = "clearEnvironmentOverride")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub clear_environment_override: Option<bool>,

    /// Defaults applied to every environment; omitted flags inherit the deployment posture.
    pub defaults: serde_json::Value,

    /// Environment override to edit; defaults to the running environment.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub environment: Option<String>,

    /// Override of the selected environment; omitted flags inherit the defaults.
    #[serde(rename = "environmentOverride")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub environment_override: Option<serde_json::Value>,

    /// Optimistic-concurrency guard; a stale value is rejected with 409.
    #[serde(rename = "expectedVersion")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub expected_version: Option<String>,
}
