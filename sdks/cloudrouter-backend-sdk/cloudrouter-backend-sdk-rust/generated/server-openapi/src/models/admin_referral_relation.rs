use serde::{Deserialize, Serialize};

/// Admin referral relation schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminReferralRelation {
    /// Claimed at field on admin referral relation.
    #[serde(rename = "claimedAt")]
    pub claimed_at: String,

    /// Id field on admin referral relation.
    pub id: String,

    /// Invite code field on admin referral relation.
    #[serde(rename = "inviteCode")]
    pub invite_code: String,

    /// Invitee field on admin referral relation.
    pub invitee: String,

    /// Inviter field on admin referral relation.
    pub inviter: String,

    /// Reward status field on admin referral relation.
    #[serde(rename = "rewardStatus")]
    pub reward_status: String,

    /// Source field on admin referral relation.
    pub source: String,
}
