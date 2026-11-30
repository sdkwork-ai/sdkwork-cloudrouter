use serde::{Deserialize, Serialize};

/// App invite claim request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppInviteClaimRequest {
    /// Invite code field on app invite claim request.
    #[serde(rename = "inviteCode")]
    pub invite_code: String,
}
