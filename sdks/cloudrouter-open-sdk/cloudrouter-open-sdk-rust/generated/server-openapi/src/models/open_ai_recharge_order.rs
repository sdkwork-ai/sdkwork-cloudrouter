use serde::{Deserialize, Serialize};

/// OpenAI-compatible open ai recharge order schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OpenAiRechargeOrder {
    /// Payable amount in major units as a decimal string.
    pub amount: String,

    /// Cashier deep link when the relay produced one.
    #[serde(rename = "cashierUrl")]
    pub cashier_url: String,

    /// Order creation time (RFC 3339).
    #[serde(rename = "createdAt")]
    pub created_at: String,

    /// ISO-4217 currency code of `amount`.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Payment expiry (RFC 3339).
    #[serde(rename = "expiresAt")]
    pub expires_at: String,

    /// Next action to render (`scan_qr`, `redirect`, `none`).
    #[serde(rename = "nextAction")]
    pub next_action: String,

    /// Relay order identifier.
    #[serde(rename = "orderId")]
    pub order_id: String,

    /// Relay order number.
    #[serde(rename = "orderNo")]
    pub order_no: String,

    /// Out-trade number used for payment reconciliation.
    #[serde(rename = "outTradeNo")]
    pub out_trade_no: String,

    /// Payment time (RFC 3339); null while unpaid.
    #[serde(rename = "paidAt")]
    pub paid_at: String,

    /// Points granted once paid.
    pub points: i64,

    /// QR payload when the relay produced one.
    #[serde(rename = "qrCodePayload")]
    pub qr_code_payload: String,

    /// Order status (`pending`, `paid`, `failed`, `cancelled`).
    pub status: String,
}
