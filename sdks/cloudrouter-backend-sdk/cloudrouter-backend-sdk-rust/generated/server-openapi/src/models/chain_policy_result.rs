use serde::{Deserialize, Serialize};

/// Chain policy result schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ChainPolicyResult {
    /// Item field on chain policy result.
    pub item: serde_json::Value,
}
