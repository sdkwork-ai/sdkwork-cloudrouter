use serde::{Deserialize, Serialize};

/// App invite validate response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppInviteValidateResponse {
    /// Message field on app invite validate response.
    pub message: String,

    /// Valid field on app invite validate response.
    pub valid: bool,
}
