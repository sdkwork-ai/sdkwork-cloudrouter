use serde::{Deserialize, Serialize};

/// Error envelope defined by the Volcengine Ark Runtime API.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ArkErrorEnvelope {
    /// Error field on the ark error envelope schema.
    pub error: std::collections::HashMap<String, String>,
}
