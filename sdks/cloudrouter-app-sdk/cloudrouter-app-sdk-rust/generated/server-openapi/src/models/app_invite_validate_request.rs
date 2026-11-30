use serde::{Deserialize, Serialize};

/// App invite validate request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppInviteValidateRequest {
    /// Invite code field on app invite validate request.
    #[serde(rename = "inviteCode")]
    pub invite_code: String,
}
