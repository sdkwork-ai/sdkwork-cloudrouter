use serde::{Deserialize, Serialize};

/// Mark notification popup seen response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct MarkNotificationPopupSeenResponse {
    /// State field on mark notification popup seen response.
    pub state: String,

    /// Updated field on mark notification popup seen response.
    pub updated: bool,
}
