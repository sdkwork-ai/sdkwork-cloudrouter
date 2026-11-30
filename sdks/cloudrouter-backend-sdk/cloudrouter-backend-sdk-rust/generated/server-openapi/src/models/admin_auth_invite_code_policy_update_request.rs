use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminAuthInviteCodePolicyUpdateRequest {
    /// loginRequired field on AdminAuthInviteCodePolicyUpdateRequest.
    #[serde(rename = "loginRequired")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub login_required: Option<bool>,

    /// registerRequired field on AdminAuthInviteCodePolicyUpdateRequest.
    #[serde(rename = "registerRequired")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub register_required: Option<bool>,
}
