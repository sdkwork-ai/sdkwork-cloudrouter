use serde::{Deserialize, Serialize};

/// Admin referral stat schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminReferralStat {
    /// Bonus awarded field on admin referral stat.
    #[serde(rename = "bonusAwarded")]
    pub bonus_awarded: String,

    /// Id field on admin referral stat.
    pub id: String,

    /// Inviter field on admin referral stat.
    pub inviter: String,

    /// Link field on admin referral stat.
    pub link: String,

    /// Total invited field on admin referral stat.
    #[serde(rename = "totalInvited")]
    pub total_invited: String,

    /// Total revenue field on admin referral stat.
    #[serde(rename = "totalRevenue")]
    pub total_revenue: String,
}
