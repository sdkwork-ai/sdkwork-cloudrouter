use serde::{Deserialize, Serialize};

use crate::models::{OpenAiRechargeOption};

/// OpenAI-compatible open ai recharge options schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OpenAiRechargeOptions {
    /// Agreement copy the caller must accept before paying.
    pub agreement: String,

    /// Currency shared by `items`.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Whether the relay accepts an arbitrary amount.
    #[serde(rename = "customAmountSupported")]
    pub custom_amount_supported: bool,

    /// Fixed recharge packages in relay display order.
    pub items: Vec<OpenAiRechargeOption>,

    /// Highest accepted custom amount in major units.
    #[serde(rename = "maxAmount")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub max_amount: Option<String>,

    /// Lowest accepted custom amount in major units.
    #[serde(rename = "minAmount")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub min_amount: Option<String>,

    /// Points asset label used by the relay.
    #[serde(rename = "pointsUnit")]
    pub points_unit: String,
}
