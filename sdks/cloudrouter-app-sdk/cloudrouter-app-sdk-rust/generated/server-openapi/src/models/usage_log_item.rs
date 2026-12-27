use serde::{Deserialize, Serialize};

/// Usage log item schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UsageLogItem {
    /// Base input price field on usage log item.
    #[serde(rename = "baseInputPrice")]
    pub base_input_price: String,

    /// Base output price field on usage log item.
    #[serde(rename = "baseOutputPrice")]
    pub base_output_price: String,

    /// Cache read price field on usage log item.
    #[serde(rename = "cacheReadPrice")]
    pub cache_read_price: String,

    /// Cache read tokens field on usage log item.
    #[serde(rename = "cacheReadTokens")]
    pub cache_read_tokens: String,

    /// Cost field on usage log item.
    pub cost: String,

    /// Currency field on usage log item.
    pub currency: String,

    /// Error code field on usage log item.
    #[serde(rename = "errorCode")]
    pub error_code: String,

    /// Error message field on usage log item.
    #[serde(rename = "errorMessage")]
    pub error_message: String,

    /// Error type field on usage log item.
    #[serde(rename = "errorType")]
    pub error_type: String,

    /// Gateway request id field on usage log item.
    #[serde(rename = "gatewayRequestId")]
    pub gateway_request_id: String,

    /// Group field on usage log item.
    pub group: String,

    /// Http status field on usage log item.
    #[serde(rename = "httpStatus")]
    pub http_status: i64,

    /// Id field on usage log item.
    pub id: String,

    /// Input tokens field on usage log item.
    #[serde(rename = "inputTokens")]
    pub input_tokens: String,

    /// Ip field on usage log item.
    pub ip: String,

    /// Is stream field on usage log item.
    #[serde(rename = "isStream")]
    pub is_stream: bool,

    /// Membership seat assignment id field on usage log item.
    #[serde(rename = "membershipSeatAssignmentId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub membership_seat_assignment_id: Option<String>,

    /// Membership seat no field on usage log item.
    #[serde(rename = "membershipSeatNo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub membership_seat_no: Option<String>,

    /// Membership subscription id field on usage log item.
    #[serde(rename = "membershipSubscriptionId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub membership_subscription_id: Option<String>,

    /// Membership subscription status field on usage log item.
    #[serde(rename = "membershipSubscriptionStatus")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub membership_subscription_status: Option<String>,

    /// Model field on usage log item.
    pub model: String,

    /// Multiplier field on usage log item.
    pub multiplier: String,

    /// Original currency amount field on usage log item.
    #[serde(rename = "originalCurrencyAmount")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub original_currency_amount: Option<String>,

    /// Original currency code field on usage log item.
    #[serde(rename = "originalCurrencyCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub original_currency_code: Option<String>,

    /// Output tokens field on usage log item.
    #[serde(rename = "outputTokens")]
    pub output_tokens: String,

    /// Path field on usage log item.
    pub path: String,

    /// Points field on usage log item.
    pub points: String,

    /// Provider native model field on usage log item.
    #[serde(rename = "providerNativeModel")]
    pub provider_native_model: String,

    /// Reasoning effort field on usage log item.
    #[serde(rename = "reasoningEffort")]
    pub reasoning_effort: String,

    /// Region code field on usage log item.
    #[serde(rename = "regionCode")]
    pub region_code: String,

    /// Requested model catalog key field on usage log item.
    #[serde(rename = "requestedModelCatalogKey")]
    pub requested_model_catalog_key: String,

    /// Status field on usage log item.
    pub status: String,

    /// Time field on usage log item.
    pub time: String,

    /// Token name field on usage log item.
    #[serde(rename = "tokenName")]
    pub token_name: String,

    /// Total time field on usage log item.
    #[serde(rename = "totalTime")]
    pub total_time: String,

    /// Ttft field on usage log item.
    pub ttft: String,

    /// Type field on usage log item.
    pub r#type: String,

    /// Unit size field on usage log item.
    #[serde(rename = "unitSize")]
    pub unit_size: String,

    /// User agent field on usage log item.
    #[serde(rename = "userAgent")]
    pub user_agent: String,
}
