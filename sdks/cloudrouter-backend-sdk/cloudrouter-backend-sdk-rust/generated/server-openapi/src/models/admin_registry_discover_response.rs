use serde::{Deserialize, Serialize};

/// Discovery preview.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRegistryDiscoverResponse {
    /// Service.
    #[serde(rename = "serviceName")]
    pub service_name: String,

    /// Targets.
    pub targets: Vec<serde_json::Value>,
}
