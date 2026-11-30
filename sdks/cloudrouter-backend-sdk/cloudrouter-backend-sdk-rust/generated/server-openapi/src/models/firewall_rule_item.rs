use serde::{Deserialize, Serialize};

/// FirewallRuleItem contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct FirewallRuleItem {
    /// id field on FirewallRuleItem.
    pub id: String,

    /// reason field on FirewallRuleItem.
    pub reason: String,

    /// time field on FirewallRuleItem.
    pub time: String,

    /// type field on FirewallRuleItem.
    pub r#type: String,

    /// value field on FirewallRuleItem.
    pub value: String,
}
