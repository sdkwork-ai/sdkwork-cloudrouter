use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminAuthInviteCodePolicy {
    /// loginRequired field on AdminAuthInviteCodePolicy.
    #[serde(rename = "loginRequired")]
    pub login_required: bool,

    /// registerRequired field on AdminAuthInviteCodePolicy.
    #[serde(rename = "registerRequired")]
    pub register_required: bool,
}
