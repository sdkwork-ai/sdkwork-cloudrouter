use serde::{Deserialize, Serialize};

use crate::models::{AdminRecordCurrencyAmount};

/// Complete request and consumption totals for one attributed seat.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRecordSummary {
    /// Cache read tokens.
    #[serde(rename = "cacheReadTokens")]
    pub cache_read_tokens: String,

    /// Cost totals separated by currency.
    pub costs: Vec<AdminRecordCurrencyAmount>,

    /// Enterprise authorization order filter.
    #[serde(rename = "enterpriseOrderId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub enterprise_order_id: Option<String>,

    /// First request timestamp.
    #[serde(rename = "firstRequestAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub first_request_at: Option<String>,

    /// Input tokens.
    #[serde(rename = "inputTokens")]
    pub input_tokens: String,

    /// Last request timestamp.
    #[serde(rename = "lastRequestAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub last_request_at: Option<String>,

    /// Output tokens.
    #[serde(rename = "outputTokens")]
    pub output_tokens: String,

    /// Total debited points.
    pub points: String,

    /// Request attempt count.
    #[serde(rename = "requestCount")]
    pub request_count: String,

    /// Request attempts with resolved seat attribution.
    #[serde(rename = "resolvedSeatRequestCount")]
    pub resolved_seat_request_count: String,

    /// Seat id.
    #[serde(rename = "seatId")]
    pub seat_id: String,

    /// Input plus cache-read plus output tokens.
    #[serde(rename = "totalTokens")]
    pub total_tokens: String,

    /// Request attempts without resolved seat attribution.
    #[serde(rename = "unresolvedSeatRequestCount")]
    pub unresolved_seat_request_count: String,
}
