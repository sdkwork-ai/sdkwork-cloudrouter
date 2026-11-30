use serde::{Deserialize, Serialize};

/// Complete request and consumption totals for one attributed seat.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRecordSummary {
    /// Cache read tokens field on admin record summary.
    #[serde(rename = "cacheReadTokens")]
    pub cache_read_tokens: String,

    /// Costs field on admin record summary.
    pub costs: Vec<serde_json::Value>,

    /// Enterprise order id field on admin record summary.
    #[serde(rename = "enterpriseOrderId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub enterprise_order_id: Option<String>,

    /// First request at field on admin record summary.
    #[serde(rename = "firstRequestAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub first_request_at: Option<String>,

    /// Input tokens field on admin record summary.
    #[serde(rename = "inputTokens")]
    pub input_tokens: String,

    /// Last request at field on admin record summary.
    #[serde(rename = "lastRequestAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub last_request_at: Option<String>,

    /// Output tokens field on admin record summary.
    #[serde(rename = "outputTokens")]
    pub output_tokens: String,

    /// Points field on admin record summary.
    pub points: String,

    /// resolvedSeatRequestCount plus unresolvedSeatRequestCount; token, point, and cost totals remain seat-only.
    #[serde(rename = "requestCount")]
    pub request_count: String,

    /// Requests attributed to this exact seat.
    #[serde(rename = "resolvedSeatRequestCount")]
    pub resolved_seat_request_count: String,

    /// Seat id field on admin record summary.
    #[serde(rename = "seatId")]
    pub seat_id: String,

    /// Total tokens field on admin record summary.
    #[serde(rename = "totalTokens")]
    pub total_tokens: String,

    /// Requests in the same tenant/authorization organization, from the seat's user and enterprise order (when provided), inside the seat's first..last request window whose seat attribution is not resolved.
    #[serde(rename = "unresolvedSeatRequestCount")]
    pub unresolved_seat_request_count: String,
}
