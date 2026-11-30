use serde::{Deserialize, Serialize};

/// App invite policy response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppInvitePolicyResponse {
    /// Login required field on app invite policy response.
    #[serde(rename = "loginRequired")]
    pub login_required: bool,

    /// Register required field on app invite policy response.
    #[serde(rename = "registerRequired")]
    pub register_required: bool,
}
