use serde::{Deserialize, Serialize};

/// Initialize default upstream accounts request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct InitializeDefaultUpstreamAccountsRequest {
    /// Locale field on initialize default upstream accounts request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub locale: Option<String>,
}
