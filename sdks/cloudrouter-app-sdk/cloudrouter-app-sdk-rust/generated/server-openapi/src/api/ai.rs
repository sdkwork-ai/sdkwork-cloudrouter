use std::sync::Arc;

use crate::api::paths::app_path;
use crate::api::paths::append_query_string;
use crate::http::{SdkworkError, SdkworkHttpClient};
use crate::models::{AppRoutingAccountGroupListResponse, AppRoutingApiKeyListResponse, AppRoutingModelGroupCatalog, AppRoutingModelGroupDefaultRequest, AppRoutingModelGroupDefaultSetResponse, AppRoutingModelGroupDefaults, AppRoutingModelGroups, AppRoutingRequestTraceListResponse, AppRoutingUsageSnapshot, DashboardOverviewResponse, GatewayTracesPage, NoData, OfficialPricingCatalogResponse, SettlementsDashboardSnapshot, UsageLogsResponse};

#[derive(Clone)]
pub struct AiApi {
    client: Arc<SdkworkHttpClient>,
}

impl AiApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Resolve console hardware agents
    pub async fn agents_list(&self) -> Result<NoData, SdkworkError> {
        let path = app_path(&"/ai/agents".to_string());
        self.client.get(&path, None, None).await
    }

    /// List dashboard overview
    pub async fn dashboard_overview_retrieve(&self, time_range: Option<&str>, start_time: Option<&str>, end_time: Option<&str>) -> Result<DashboardOverviewResponse, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("time_range", time_range, "form", true, false, None),
            QueryParameterSpec::new("start_time", start_time, "form", true, false, None),
            QueryParameterSpec::new("end_time", end_time, "form", true, false, None),
        ]);
        let path = append_query_string(app_path(&"/ai/dashboard/overview".to_string()), &query);
        self.client.get(&path, None, None).await
    }

    /// List traces
    pub async fn gateway_traces_list(&self, cursor: Option<&str>, page_size: Option<i64>, q: Option<&str>) -> Result<GatewayTracesPage, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("cursor", cursor, "form", true, false, None),
            QueryParameterSpec::new("page_size", page_size, "form", true, false, None),
            QueryParameterSpec::new("q", q, "form", true, false, None),
        ]);
        let path = append_query_string(app_path(&"/ai/gateway/traces".to_string()), &query);
        self.client.get(&path, None, None).await
    }

    /// List official pricing rates
    pub async fn pricing_rates_list(&self, category: Option<&str>, q: Option<&str>, vendor_code: Option<&str>, region_code: Option<&str>, meter_code: Option<&str>, currency_code: Option<&str>, page: Option<i64>, page_size: Option<i64>) -> Result<OfficialPricingCatalogResponse, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("category", category, "form", true, false, None),
            QueryParameterSpec::new("q", q, "form", true, false, None),
            QueryParameterSpec::new("vendor_code", vendor_code, "form", true, false, None),
            QueryParameterSpec::new("region_code", region_code, "form", true, false, None),
            QueryParameterSpec::new("meter_code", meter_code, "form", true, false, None),
            QueryParameterSpec::new("currency_code", currency_code, "form", true, false, None),
            QueryParameterSpec::new("page", page, "form", true, false, None),
            QueryParameterSpec::new("page_size", page_size, "form", true, false, None),
        ]);
        let path = append_query_string(app_path(&"/ai/pricing/rates".to_string()), &query);
        self.client.get(&path, None, None).await
    }

    /// List routing account groups
    pub async fn routing_account_groups_list(&self, page: Option<i64>, page_size: Option<i64>, q: Option<&str>) -> Result<AppRoutingAccountGroupListResponse, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("page", page, "form", true, false, None),
            QueryParameterSpec::new("page_size", page_size, "form", true, false, None),
            QueryParameterSpec::new("q", q, "form", true, false, None),
        ]);
        let path = append_query_string(app_path(&"/ai/routing/account_groups".to_string()), &query);
        self.client.get(&path, None, None).await
    }

    /// List routing API keys
    pub async fn routing_api_keys_list(&self, page: Option<i64>, page_size: Option<i64>, q: Option<&str>) -> Result<AppRoutingApiKeyListResponse, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("page", page, "form", true, false, None),
            QueryParameterSpec::new("page_size", page_size, "form", true, false, None),
            QueryParameterSpec::new("q", q, "form", true, false, None),
        ]);
        let path = append_query_string(app_path(&"/ai/routing/api_keys".to_string()), &query);
        self.client.get(&path, None, None).await
    }

    /// List model group catalog
    pub async fn routing_model_group_catalog_retrieve(&self, modality: Option<&str>, vendor_code: Option<&str>) -> Result<AppRoutingModelGroupCatalog, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("modality", modality, "form", true, false, None),
            QueryParameterSpec::new("vendor_code", vendor_code, "form", true, false, None),
        ]);
        let path = append_query_string(app_path(&"/ai/routing/model_group_catalog".to_string()), &query);
        self.client.get(&path, None, None).await
    }

    /// List model group defaults
    pub async fn routing_model_group_defaults_retrieve(&self) -> Result<AppRoutingModelGroupDefaults, SdkworkError> {
        let path = app_path(&"/ai/routing/model_group_defaults".to_string());
        self.client.get(&path, None, None).await
    }

    /// Set model group default
    pub async fn routing_model_group_defaults_update(&self, body: &AppRoutingModelGroupDefaultRequest) -> Result<AppRoutingModelGroupDefaultSetResponse, SdkworkError> {
        let path = app_path(&"/ai/routing/model_group_defaults".to_string());
        self.client.put(&path, Some(body), None, None, Some("application/json")).await
    }

    /// List model groups
    pub async fn routing_model_groups_retrieve(&self, model: &str) -> Result<AppRoutingModelGroups, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("model", model, "form", true, false, None),
        ]);
        let path = append_query_string(app_path(&"/ai/routing/model_groups".to_string()), &query);
        self.client.get(&path, None, None).await
    }

    /// List routing request traces
    pub async fn routing_request_traces_list(&self, cursor: Option<&str>, page_size: Option<i64>, q: Option<&str>) -> Result<AppRoutingRequestTraceListResponse, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("cursor", cursor, "form", true, false, None),
            QueryParameterSpec::new("page_size", page_size, "form", true, false, None),
            QueryParameterSpec::new("q", q, "form", true, false, None),
        ]);
        let path = append_query_string(app_path(&"/ai/routing/request_traces".to_string()), &query);
        self.client.get(&path, None, None).await
    }

    /// List routing usage
    pub async fn routing_usage_retrieve(&self) -> Result<AppRoutingUsageSnapshot, SdkworkError> {
        let path = app_path(&"/ai/routing/usage".to_string());
        self.client.get(&path, None, None).await
    }

    /// List settlements dashboard
    pub async fn settlements_dashboard_retrieve(&self, year: Option<&str>) -> Result<SettlementsDashboardSnapshot, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("year", year, "form", true, false, None),
        ]);
        let path = append_query_string(app_path(&"/ai/settlements/dashboard".to_string()), &query);
        self.client.get(&path, None, None).await
    }

    /// List logs
    pub async fn usage_logs_list(&self, cursor: Option<&str>, page_size: Option<i64>, q: Option<&str>, status: Option<&str>, start_time: Option<&str>, end_time: Option<&str>) -> Result<UsageLogsResponse, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("cursor", cursor, "form", true, false, None),
            QueryParameterSpec::new("page_size", page_size, "form", true, false, None),
            QueryParameterSpec::new("q", q, "form", true, false, None),
            QueryParameterSpec::new("status", status, "form", true, false, None),
            QueryParameterSpec::new("start_time", start_time, "form", true, false, None),
            QueryParameterSpec::new("end_time", end_time, "form", true, false, None),
        ]);
        let path = append_query_string(app_path(&"/ai/usage/logs".to_string()), &query);
        self.client.get(&path, None, None).await
    }

}



struct QueryParameterSpec<'a> {
    name: &'a str,
    value: serde_json::Value,
    style: &'a str,
    explode: bool,
    allow_reserved: bool,
    content_type: Option<&'a str>,
}

impl<'a> QueryParameterSpec<'a> {
    fn new<T: serde::Serialize>(
        name: &'a str,
        value: T,
        style: &'a str,
        explode: bool,
        allow_reserved: bool,
        content_type: Option<&'a str>,
    ) -> Self {
        Self {
            name,
            value: serde_json::to_value(value).unwrap_or(serde_json::Value::Null),
            style,
            explode,
            allow_reserved,
            content_type,
        }
    }
}

fn build_query_string(parameters: &[QueryParameterSpec<'_>]) -> String {
    let mut pairs = Vec::new();
    for parameter in parameters {
        append_serialized_parameter(&mut pairs, parameter);
    }
    pairs.join("&")
}

fn append_serialized_parameter(pairs: &mut Vec<String>, parameter: &QueryParameterSpec<'_>) {
    if parameter.value.is_null() {
        return;
    }
    if parameter.content_type.is_some() {
        pairs.push(format!(
            "{}={}",
            percent_encode(parameter.name),
            encode_query_value(&parameter.value.to_string(), parameter.allow_reserved)
        ));
        return;
    }

    let style = if parameter.style.is_empty() { "form" } else { parameter.style };
    match &parameter.value {
        serde_json::Value::Array(values) => append_array_parameter(pairs, parameter.name, values, style, parameter.explode, parameter.allow_reserved),
        serde_json::Value::Object(values) if style == "deepObject" => append_deep_object_parameter(pairs, parameter.name, values, parameter.allow_reserved),
        serde_json::Value::Object(values) => append_object_parameter(pairs, parameter.name, values, style, parameter.explode, parameter.allow_reserved),
        value => pairs.push(format!("{}={}", percent_encode(parameter.name), encode_query_value(&primitive_to_string(value), parameter.allow_reserved))),
    }
}

fn append_array_parameter(
    pairs: &mut Vec<String>,
    name: &str,
    values: &[serde_json::Value],
    style: &str,
    explode: bool,
    allow_reserved: bool,
) {
    let serialized = values.iter().filter(|value| !value.is_null()).map(primitive_to_string).collect::<Vec<_>>();
    if serialized.is_empty() {
        return;
    }
    if style == "form" && explode {
        for item in serialized {
            pairs.push(format!("{}={}", percent_encode(name), encode_query_value(&item, allow_reserved)));
        }
        return;
    }
    pairs.push(format!("{}={}", percent_encode(name), encode_query_value(&serialized.join(","), allow_reserved)));
}

fn append_object_parameter(
    pairs: &mut Vec<String>,
    name: &str,
    values: &serde_json::Map<String, serde_json::Value>,
    style: &str,
    explode: bool,
    allow_reserved: bool,
) {
    let mut serialized = Vec::new();
    for (key, value) in values {
        if value.is_null() {
            continue;
        }
        if style == "form" && explode {
            pairs.push(format!("{}={}", percent_encode(key), encode_query_value(&primitive_to_string(value), allow_reserved)));
        } else {
            serialized.push(key.clone());
            serialized.push(primitive_to_string(value));
        }
    }
    if !serialized.is_empty() {
        pairs.push(format!("{}={}", percent_encode(name), encode_query_value(&serialized.join(","), allow_reserved)));
    }
}

fn append_deep_object_parameter(
    pairs: &mut Vec<String>,
    name: &str,
    values: &serde_json::Map<String, serde_json::Value>,
    allow_reserved: bool,
) {
    for (key, value) in values {
        if !value.is_null() {
            pairs.push(format!("{}={}", percent_encode(&format!("{}[{}]", name, key)), encode_query_value(&primitive_to_string(value), allow_reserved)));
        }
    }
}

fn encode_query_value(value: &str, allow_reserved: bool) -> String {
    let mut encoded = percent_encode(value);
    if !allow_reserved {
        return encoded;
    }
    for (escaped, reserved) in [
        ("%3A", ":"), ("%2F", "/"), ("%3F", "?"), ("%23", "#"),
        ("%5B", "["), ("%5D", "]"), ("%40", "@"), ("%21", "!"),
        ("%24", "$"), ("%26", "&"), ("%27", "'"), ("%28", "("),
        ("%29", ")"), ("%2A", "*"), ("%2B", "+"), ("%2C", ","),
        ("%3B", ";"), ("%3D", "="),
    ] {
        encoded = encoded.replace(escaped, reserved);
    }
    encoded
}

fn primitive_to_string(value: &serde_json::Value) -> String {
    match value {
        serde_json::Value::String(value) => value.clone(),
        serde_json::Value::Number(value) => value.to_string(),
        serde_json::Value::Bool(value) => value.to_string(),
        other => other.to_string(),
    }
}

fn percent_encode(value: &str) -> String {
    value
        .bytes()
        .flat_map(|byte| match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                vec![byte as char]
            }
            _ => format!("%{:02X}", byte).chars().collect(),
        })
        .collect()
}
