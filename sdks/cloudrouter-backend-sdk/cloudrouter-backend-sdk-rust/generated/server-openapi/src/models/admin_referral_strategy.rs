use serde::{Deserialize, Serialize};

/// Admin referral strategy schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminReferralStrategy {
    /// Description field on admin referral strategy.
    pub description: String,

    /// Ends at field on admin referral strategy.
    #[serde(rename = "endsAt")]
    pub ends_at: String,

    /// Id field on admin referral strategy.
    pub id: String,

    /// Max rewards per inviter field on admin referral strategy.
    #[serde(rename = "maxRewardsPerInviter")]
    pub max_rewards_per_inviter: String,

    /// Name field on admin referral strategy.
    pub name: String,

    /// Reward target field on admin referral strategy.
    #[serde(rename = "rewardTarget")]
    pub reward_target: String,

    /// Reward type field on admin referral strategy.
    #[serde(rename = "rewardType")]
    pub reward_type: String,

    /// Reward value field on admin referral strategy.
    #[serde(rename = "rewardValue")]
    pub reward_value: String,

    /// Starts at field on admin referral strategy.
    #[serde(rename = "startsAt")]
    pub starts_at: String,

    /// Status field on admin referral strategy.
    pub status: String,

    /// Trigger event field on admin referral strategy.
    #[serde(rename = "triggerEvent")]
    pub trigger_event: String,

    /// Updated at field on admin referral strategy.
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
}
