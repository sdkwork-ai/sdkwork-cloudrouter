use serde::{Deserialize, Serialize};

use crate::models::{UsageAttributionView};

/// Admin record log item schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRecordLogItem {
    /// Attribution field on admin record log item.
    pub attribution: UsageAttributionView,

    /// Base input price field on admin record log item.
    #[serde(rename = "baseInputPrice")]
    pub base_input_price: String,

    /// Base output price field on admin record log item.
    #[serde(rename = "baseOutputPrice")]
    pub base_output_price: String,

    /// Cache read price field on admin record log item.
    #[serde(rename = "cacheReadPrice")]
    pub cache_read_price: String,

    /// Cache read tokens field on admin record log item.
    #[serde(rename = "cacheReadTokens")]
    pub cache_read_tokens: String,

    /// Cost field on admin record log item.
    pub cost: String,

    /// Currency field on admin record log item.
    pub currency: String,

    /// Error code field on admin record log item.
    #[serde(rename = "errorCode")]
    pub error_code: String,

    /// Error message field on admin record log item.
    #[serde(rename = "errorMessage")]
    pub error_message: String,

    /// Error type field on admin record log item.
    #[serde(rename = "errorType")]
    pub error_type: String,

    /// Gateway request id field on admin record log item.
    #[serde(rename = "gatewayRequestId")]
    pub gateway_request_id: String,

    /// Group field on admin record log item.
    pub group: String,

    /// Http method field on admin record log item.
    #[serde(rename = "httpMethod")]
    pub http_method: String,

    /// Http status field on admin record log item.
    #[serde(rename = "httpStatus")]
    pub http_status: i64,

    /// Id field on admin record log item.
    pub id: String,

    /// Input tokens field on admin record log item.
    #[serde(rename = "inputTokens")]
    pub input_tokens: String,

    /// Ip field on admin record log item.
    pub ip: String,

    /// Is stream field on admin record log item.
    #[serde(rename = "isStream")]
    pub is_stream: bool,

    /// Membership seat assignment id field on admin record log item.
    #[serde(rename = "membershipSeatAssignmentId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub membership_seat_assignment_id: Option<String>,

    /// Membership seat no field on admin record log item.
    #[serde(rename = "membershipSeatNo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub membership_seat_no: Option<String>,

    /// Membership subscription id field on admin record log item.
    #[serde(rename = "membershipSubscriptionId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub membership_subscription_id: Option<String>,

    /// Membership subscription status field on admin record log item.
    #[serde(rename = "membershipSubscriptionStatus")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub membership_subscription_status: Option<String>,

    /// Model field on admin record log item.
    pub model: String,

    /// Multiplier field on admin record log item.
    pub multiplier: String,

    /// Original currency amount field on admin record log item.
    #[serde(rename = "originalCurrencyAmount")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub original_currency_amount: Option<String>,

    /// Original currency code field on admin record log item.
    #[serde(rename = "originalCurrencyCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub original_currency_code: Option<String>,

    /// Output tokens field on admin record log item.
    #[serde(rename = "outputTokens")]
    pub output_tokens: String,

    /// Path field on admin record log item.
    pub path: String,

    /// Points field on admin record log item.
    pub points: String,

    /// Points per unit field on admin record log item.
    #[serde(rename = "pointsPerUnit")]
    pub points_per_unit: String,

    /// Provider native model field on admin record log item.
    #[serde(rename = "providerNativeModel")]
    pub provider_native_model: String,

    /// Reasoning effort field on admin record log item.
    #[serde(rename = "reasoningEffort")]
    pub reasoning_effort: String,

    /// Region code field on admin record log item.
    #[serde(rename = "regionCode")]
    pub region_code: String,

    /// Requested model catalog key field on admin record log item.
    #[serde(rename = "requestedModelCatalogKey")]
    pub requested_model_catalog_key: String,

    /// Status field on admin record log item.
    pub status: String,

    /// Time field on admin record log item.
    pub time: String,

    /// Token name field on admin record log item.
    #[serde(rename = "tokenName")]
    pub token_name: String,

    /// Total time field on admin record log item.
    #[serde(rename = "totalTime")]
    pub total_time: String,

    /// Ttft field on admin record log item.
    pub ttft: String,

    /// Type field on admin record log item.
    pub r#type: String,

    /// Unit size field on admin record log item.
    #[serde(rename = "unitSize")]
    pub unit_size: String,

    /// User field on admin record log item.
    pub user: String,

    /// User agent field on admin record log item.
    #[serde(rename = "userAgent")]
    pub user_agent: String,
}
