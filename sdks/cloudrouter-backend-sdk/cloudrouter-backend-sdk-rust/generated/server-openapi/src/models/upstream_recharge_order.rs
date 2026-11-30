use serde::{Deserialize, Serialize};

/// Upstream recharge order schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamRechargeOrder {
    /// Amount field on upstream recharge order.
    pub amount: String,

    /// Cashier url field on upstream recharge order.
    #[serde(rename = "cashierUrl")]
    pub cashier_url: String,

    /// Created at field on upstream recharge order.
    #[serde(rename = "createdAt")]
    pub created_at: String,

    /// Currency code field on upstream recharge order.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Expires at field on upstream recharge order.
    #[serde(rename = "expiresAt")]
    pub expires_at: String,

    /// Id field on upstream recharge order.
    pub id: String,

    /// Next action field on upstream recharge order.
    #[serde(rename = "nextAction")]
    pub next_action: String,

    /// Order id field on upstream recharge order.
    #[serde(rename = "orderId")]
    pub order_id: String,

    /// Order no field on upstream recharge order.
    #[serde(rename = "orderNo")]
    pub order_no: String,

    /// Out trade no field on upstream recharge order.
    #[serde(rename = "outTradeNo")]
    pub out_trade_no: String,

    /// Paid at field on upstream recharge order.
    #[serde(rename = "paidAt")]
    pub paid_at: String,

    /// Points field on upstream recharge order.
    pub points: i64,

    /// Qr code payload field on upstream recharge order.
    #[serde(rename = "qrCodePayload")]
    pub qr_code_payload: String,

    /// Status field on upstream recharge order.
    pub status: String,
}
