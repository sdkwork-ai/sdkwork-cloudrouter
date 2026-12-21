use serde::{Deserialize, Serialize};

/// Error response defined by the Luma Dream Machine API.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct LumaErrorEnvelope {
    /// Human-readable Luma Dream Machine API error detail.
    pub detail: String,
}
