use serde::{Deserialize, Serialize};

/// Admin referral strategy mutation request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminReferralStrategyMutationRequest {
    /// Description field on admin referral strategy mutation request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Ends at field on admin referral strategy mutation request.
    #[serde(rename = "endsAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ends_at: Option<String>,

    /// Max rewards per inviter field on admin referral strategy mutation request.
    #[serde(rename = "maxRewardsPerInviter")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub max_rewards_per_inviter: Option<i64>,

    /// Name field on admin referral strategy mutation request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,

    /// Reward target field on admin referral strategy mutation request.
    #[serde(rename = "rewardTarget")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reward_target: Option<String>,

    /// Reward type field on admin referral strategy mutation request.
    #[serde(rename = "rewardType")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reward_type: Option<String>,

    /// Reward value field on admin referral strategy mutation request.
    #[serde(rename = "rewardValue")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reward_value: Option<String>,

    /// Starts at field on admin referral strategy mutation request.
    #[serde(rename = "startsAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub starts_at: Option<String>,

    /// Status field on admin referral strategy mutation request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<String>,

    /// Trigger event field on admin referral strategy mutation request.
    #[serde(rename = "triggerEvent")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub trigger_event: Option<String>,
}
