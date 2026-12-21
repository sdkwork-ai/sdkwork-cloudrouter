use serde::{Deserialize, Serialize};

/// OpenAI-compatible open ai recharge balance schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OpenAiRechargeBalance {
    /// Available balance as a decimal string in `unit`.
    pub amount: String,

    /// Time the snapshot was produced (RFC 3339).
    #[serde(rename = "checkedAt")]
    pub checked_at: String,

    /// ISO-4217 presentation currency when known.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Frozen (held) balance as a decimal string in `unit`.
    pub frozen: String,

    /// Balance asset unit label, for example TOKEN_BANK.
    pub unit: String,
}
