use serde::{Deserialize, Serialize};

/// Acknowledge notification response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AcknowledgeNotificationResponse {
    /// State field on acknowledge notification response.
    pub state: String,

    /// Updated field on acknowledge notification response.
    pub updated: bool,
}
