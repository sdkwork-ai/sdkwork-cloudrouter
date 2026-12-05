use std::future::Future;
use std::pin::Pin;

use serde::Serialize;

use crate::domain::DomainResult;

pub type AppRoutingReadFuture<'a, T> = Pin<Box<dyn Future<Output = DomainResult<T>> + Send + 'a>>;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct AppRoutingSubject {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub user_id: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppRoutingListQuery {
    pub page_no: i64,
    pub page_size: i64,
    pub offset: i64,
    pub q: Option<String>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct AppRoutingAccountGroupListPage {
    pub items: Vec<AppRoutingAccountGroupItem>,
    pub total: i64,
    pub page_no: i64,
    pub page_size: i64,
}

#[derive(Debug, Clone, PartialEq)]
pub struct AppRoutingApiKeyListPage {
    pub items: Vec<AppRoutingApiKeyItem>,
    pub total: i64,
    pub page_no: i64,
    pub page_size: i64,
}

/// Opaque keyset cursor for routing request trace pagination. The cursor
/// captures the `(started_at_micros, id)` sort key of the last item on a page
/// so the next page seeks strictly older rows at the authoritative store
/// (`PAGINATION_SPEC.md` §6 keyset/seek pagination). Clients receive the
/// base64url-encoded form via `pageInfo.nextCursor` and `MUST NOT` construct it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppRoutingRequestTraceCursor {
    pub started_at_micros: i64,
    pub id: i64,
}

/// Cursor-mode list input for routing request traces (`PAGINATION_SPEC.md` §3
/// cursor mode). `cursor` is `None` for the first page; subsequent pages pass
/// the opaque `nextCursor` from the prior response.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppRoutingTraceQuery {
    pub cursor: Option<AppRoutingRequestTraceCursor>,
    pub page_size: i64,
    pub q: Option<String>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct AppRoutingRequestTraceListPage {
    pub items: Vec<AppRoutingRequestTraceItem>,
    pub next_cursor: Option<AppRoutingRequestTraceCursor>,
    pub has_more: bool,
    pub page_size: i64,
}

#[derive(Debug, Clone, Default, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppRoutingItems<T> {
    pub items: Vec<T>,
}

impl<T> AppRoutingItems<T> {
    pub fn new(items: Vec<T>) -> Self {
        Self { items }
    }
}

#[derive(Debug, Clone, Default, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppRoutingAccountGroupItem {
    pub id: String,
    pub group_code: String,
    pub group_name: String,
    pub description: String,
    pub routing_strategy: String,
    pub fallback_mode: String,
    pub sale_multiplier: String,
    pub vendor_code: Option<String>,
    pub modalities: Vec<String>,
    pub tags: Vec<String>,
    pub status: String,
    pub authorized: bool,
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub member_account_count: i64,
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub available_account_count: i64,
    pub resource_codes: Vec<String>,
    pub resource_group_codes: Vec<String>,
    /// Vendor codes the group declares it serves (`supported_vendors`).
    /// Empty means the group declares no vendor restriction.
    pub supported_vendors: Vec<String>,
    /// Per-vendor model support declaration (`supported_models`). An entry
    /// with empty `models` means the group serves every model of that vendor.
    pub supported_models: Vec<AppRoutingSupportedModelEntry>,
}

/// One vendor's supported model list, as the pricing page consumes it.
///
/// Mirrors `domain::SupportedModelEntry`: the model spellings are the catalog
/// key (`vendor/model`) and/or the bare model id, and an empty list means the
/// whole vendor is served.
#[derive(Debug, Clone, Default, Serialize, PartialEq, Eq, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppRoutingSupportedModelEntry {
    pub vendor_code: String,
    pub models: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppRoutingApiKeyItem {
    pub id: String,
    pub name: String,
    pub display_key: String,
    pub status: String,
    pub total_usage: String,
    pub created_at: String,
    pub account_groups: Vec<AppRoutingApiKeyAccountGroupItem>,
}

#[derive(Debug, Clone, Default, Serialize, PartialEq, Eq, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppRoutingApiKeyAccountGroupItem {
    pub id: String,
    pub code: String,
    pub name: String,
}

#[derive(Debug, Clone, Default, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppRoutingRequestTraceItem {
    pub id: String,
    pub time: String,
    pub model: String,
    pub upstream_account_id: String,
    pub upstream_account_code: String,
    pub upstream_account_name: String,
    pub upstream_account_group_id: String,
    pub upstream_account_group_code: String,
    pub upstream_account_group_name: String,
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub status: i64,
    pub duration: String,
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub tokens: i64,
    pub trace_id: String,
    pub request_id: String,
    pub request_path: String,
    pub http_method: String,
    pub request_payload_hash: String,
    pub response_payload_hash: String,
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub request_bytes: i64,
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub response_bytes: i64,
    pub provider_error_code: String,
    pub error_type: String,
    pub error_message_masked: String,
    pub started_at: String,
    pub ended_at: String,
    pub streaming: bool,
}

#[derive(Debug, Clone, Default, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppRoutingUsageData {
    pub time: String,
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub requests: i64,
    #[serde(with = "sdkwork_utils_rust::serde_int64")]
    pub latency: i64,
}

#[derive(Debug, Clone, Default, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppRoutingModelStats {
    pub m: String,
    pub req: String,
    pub sr: String,
    pub tok: String,
    pub lat: String,
}

#[derive(Debug, Clone, Default, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppRoutingUsageSnapshot {
    pub chart_data: Vec<AppRoutingUsageData>,
    pub model_stats: Vec<AppRoutingModelStats>,
}

pub trait AppRoutingReadStore {
    fn load_routing_account_groups<'a>(
        &'a self,
        subject: Option<AppRoutingSubject>,
        query: AppRoutingListQuery,
        locale: Option<&'a str>,
    ) -> AppRoutingReadFuture<'a, AppRoutingAccountGroupListPage>;

    fn load_routing_api_keys<'a>(
        &'a self,
        subject: Option<AppRoutingSubject>,
        query: AppRoutingListQuery,
        locale: Option<&'a str>,
    ) -> AppRoutingReadFuture<'a, AppRoutingApiKeyListPage>;

    fn load_routing_request_traces<'a>(
        &'a self,
        subject: Option<AppRoutingSubject>,
        query: AppRoutingTraceQuery,
        locale: Option<&'a str>,
    ) -> AppRoutingReadFuture<'a, AppRoutingRequestTraceListPage>;

    fn load_routing_usage<'a>(
        &'a self,
        subject: Option<AppRoutingSubject>,
    ) -> AppRoutingReadFuture<'a, AppRoutingUsageSnapshot>;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn request_trace_int64_fields_serialize_as_strings() {
        let item = AppRoutingRequestTraceItem {
            status: 200,
            tokens: 9_007_199_254_740_993,
            request_bytes: 1024,
            response_bytes: 2048,
            ..AppRoutingRequestTraceItem::default()
        };

        let value = serde_json::to_value(&item).expect("request trace must serialize");

        assert_eq!(serde_json::json!("200"), value["status"]);
        assert_eq!(
            serde_json::json!("9007199254740993"),
            value["tokens"],
            "int64 trace values must stay strings above the JavaScript safe-integer range"
        );
        assert_eq!(serde_json::json!("1024"), value["requestBytes"]);
        assert_eq!(serde_json::json!("2048"), value["responseBytes"]);
    }

    #[test]
    fn account_group_and_usage_int64_fields_serialize_as_strings() {
        let group = AppRoutingAccountGroupItem {
            member_account_count: 12,
            available_account_count: 7,
            ..AppRoutingAccountGroupItem::default()
        };
        let group_value = serde_json::to_value(&group).expect("account group must serialize");
        assert_eq!(serde_json::json!("12"), group_value["memberAccountCount"]);
        assert_eq!(serde_json::json!("7"), group_value["availableAccountCount"]);

        let usage = AppRoutingUsageData {
            requests: 42,
            latency: 350,
            ..AppRoutingUsageData::default()
        };
        let usage_value = serde_json::to_value(&usage).expect("usage data must serialize");
        assert_eq!(serde_json::json!("42"), usage_value["requests"]);
        assert_eq!(serde_json::json!("350"), usage_value["latency"]);
    }
}
