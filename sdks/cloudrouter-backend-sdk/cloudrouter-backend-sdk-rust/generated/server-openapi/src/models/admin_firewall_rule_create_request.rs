use serde::{Deserialize, Serialize};

/// AdminFirewallRuleCreateRequest contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminFirewallRuleCreateRequest {
    /// reason field on AdminFirewallRuleCreateRequest.
    pub reason: String,

    /// type field on AdminFirewallRuleCreateRequest.
    pub r#type: String,

    /// value field on AdminFirewallRuleCreateRequest.
    pub value: String,
}
