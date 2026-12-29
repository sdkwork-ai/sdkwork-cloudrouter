use std::future::Future;
use std::pin::Pin;

use serde::{Deserialize, Serialize};

use crate::domain::DomainResult;
use crate::ports::UsageAttributionView;

pub type AdminRecordReadFuture<'a, T> = Pin<Box<dyn Future<Output = DomainResult<T>> + Send + 'a>>;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct AdminRecordSubject {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub operator_id: i64,
    pub operator_type: i32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct AdminRecordCursor {
    pub started_at_micros: i64,
    pub id: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ListAdminRecordLogsQuery {
    pub subject: AdminRecordSubject,
    pub page_size: i64,
    pub cursor: Option<AdminRecordCursor>,
    pub user: Option<String>,
    pub token: Option<String>,
    pub model: Option<String>,
    pub seat_id: Option<String>,
    pub enterprise_order_id: Option<String>,
    pub membership_seat_assignment_id: Option<String>,
    pub organization_member_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminRecordSummaryQuery {
    pub subject: AdminRecordSubject,
    pub user: Option<String>,
    pub seat_id: Option<String>,
    pub enterprise_order_id: Option<String>,
    pub membership_seat_assignment_id: Option<String>,
    pub organization_member_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminRecordSummaryBatchQuery {
    pub subject: AdminRecordSubject,
    pub enterprise_order_id: Option<String>,
    pub membership_seat_assignment_ids: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminRecordCurrencyAmount {
    pub currency: String,
    pub amount: String,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminRecordSummary {
    pub seat_id: String,
    pub enterprise_order_id: Option<String>,
    /// `resolved_seat_request_count` plus `unresolved_seat_request_count`.
    /// Token, point, and cost totals stay scoped to the seat's own requests.
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub request_count: i64,
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub input_tokens: i64,
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub cache_read_tokens: i64,
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub output_tokens: i64,
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub total_tokens: i64,
    /// Token-Bank points consumed only by requests attributed to this exact seat.
    pub points: String,
    /// Per-currency cash cost consumed only by requests attributed to this exact seat.
    pub costs: Vec<AdminRecordCurrencyAmount>,
    /// First request timestamp inside the seat's own request window.
    pub first_request_at: Option<String>,
    /// Last request timestamp inside the seat's own request window.
    pub last_request_at: Option<String>,
    /// Requests attributed to this exact seat.
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub resolved_seat_request_count: i64,
    /// Requests in the same tenant/authorization organization, from the seat's
    /// user and enterprise order (when provided), inside the seat's
    /// first..last request window whose seat attribution is not resolved.
    /// The database forbids a seat id on a non-resolved attribution, so this
    /// count cannot be derived from a seat-id predicate.
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub unresolved_seat_request_count: i64,
}

#[derive(Debug, Clone, Default, PartialEq)]
pub struct AdminRecordListPage {
    pub items: Vec<AdminRecordLogItem>,
    pub page_size: i64,
    pub has_more: bool,
    pub next_cursor: Option<AdminRecordCursor>,
}

#[derive(Debug, Clone, Default, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AdminRecordLogItem {
    pub id: String,
    pub user: String,
    /// Gateway request id recorded by the upstream request trace. It is a
    /// domain identifier, not the SDKWork envelope correlation id (`traceId`),
    /// so the wire field follows the domain-source naming rule (API_SPEC §15,
    /// SDK_SPEC §546).
    #[serde(rename = "gatewayRequestId")]
    pub gateway_request_id: String,
    pub time: String,
    pub token_name: String,
    pub group: String,
    #[serde(rename = "type")]
    pub log_type: String,
    pub model: String,
    pub provider_native_model: String,
    pub requested_model_catalog_key: String,
    pub region_code: String,
    pub status: String,
    pub http_status: i64,
    pub http_method: String,
    pub error_code: String,
    pub error_type: String,
    pub error_message: String,
    pub total_time: String,
    pub ttft: String,
    pub is_stream: bool,
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub input_tokens: i64,
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub cache_read_tokens: i64,
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub output_tokens: i64,
    pub cost: String,
    pub currency: String,
    pub points: String,
    pub original_currency_amount: String,
    pub original_currency_code: String,
    pub multiplier: String,
    pub base_input_price: String,
    pub base_output_price: String,
    pub cache_read_price: String,
    pub unit_size: String,
    /// Configured Token Bank points per major unit of the record's currency,
    /// resolved from the recharge exchange settings (cash→points × currency→CNY).
    pub points_per_unit: String,
    pub path: String,
    pub reasoning_effort: String,
    pub ip: String,
    pub user_agent: String,
    pub membership_subscription_id: Option<String>,
    pub membership_seat_assignment_id: Option<String>,
    pub membership_seat_no: Option<String>,
    pub membership_subscription_status: Option<String>,
    pub organization_member_id: Option<String>,
    pub attribution: UsageAttributionView,
}

pub trait AdminRecordStore {
    fn list_logs<'a>(
        &'a self,
        query: ListAdminRecordLogsQuery,
    ) -> AdminRecordReadFuture<'a, AdminRecordListPage>;

    fn summarize_logs<'a>(
        &'a self,
        query: AdminRecordSummaryQuery,
    ) -> AdminRecordReadFuture<'a, AdminRecordSummary>;

    fn summarize_membership_seats<'a>(
        &'a self,
        query: AdminRecordSummaryBatchQuery,
    ) -> AdminRecordReadFuture<'a, Vec<AdminRecordSummary>>;
}
