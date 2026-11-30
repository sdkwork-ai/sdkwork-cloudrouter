use serde::{Deserialize, Serialize};

/// App routing model group default set response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingModelGroupDefaultSetResponse {
    /// Accepted field on app routing model group default set response.
    pub accepted: bool,
}
