use serde::{Deserialize, Serialize};

/// OpenAI-compatible open ai recharge order create request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OpenAiRechargeOrderCreateRequest {
    /// Custom amount in major units; mutually exclusive with `packageId`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub amount: Option<String>,

    /// Caller-side idempotency key scoped to the API key owner.
    #[serde(rename = "idempotencyKey")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub idempotency_key: Option<String>,

    /// Fixed package id; mutually exclusive with `amount`.
    #[serde(rename = "packageId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub package_id: Option<String>,

    /// Relay payment method key; omit to let the relay choose its default.
    #[serde(rename = "paymentMethod")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub payment_method: Option<String>,
}
