use serde::{Deserialize, Serialize};

/// Admin recharge record schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRechargeRecord {
    /// Amount field on admin recharge record.
    pub amount: String,

    /// Id field on admin recharge record.
    pub id: String,

    /// Method field on admin recharge record.
    pub method: String,

    /// Status field on admin recharge record.
    pub status: String,

    /// Time field on admin recharge record.
    pub time: String,

    /// Trade no field on admin recharge record.
    #[serde(rename = "tradeNo")]
    pub trade_no: String,

    /// Usd credited field on admin recharge record.
    #[serde(rename = "usdCredited")]
    pub usd_credited: String,

    /// User field on admin recharge record.
    pub user: String,

    /// User id field on admin recharge record.
    #[serde(rename = "userId")]
    pub user_id: String,
}
