use serde::{Deserialize, Serialize};

/// App invite claim response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppInviteClaimResponse {
    /// Reward status field on app invite claim response.
    #[serde(rename = "rewardStatus")]
    pub reward_status: String,
}
