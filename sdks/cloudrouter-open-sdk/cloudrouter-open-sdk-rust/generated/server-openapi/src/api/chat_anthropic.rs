use std::sync::Arc;

use reqwest::Method;

use crate::api::base::{RequestHeaders};
use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{AnthropicCountMessageTokensRequest, AnthropicMessageCreateRequest};

#[derive(Clone)]
pub struct ChatAnthropicApi {
    client: Arc<SdkworkHttpClient>,
}

impl ChatAnthropicApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Anthropic Claude message
    pub async fn create_v1_message(&self, body: &AnthropicMessageCreateRequest, anthropic_version: &str) -> Result<Vec<u8>, SdkworkError> {
        let path = "/anthropic/v1/messages".to_string();
        let headers = build_request_headers(
            &[
                ("anthropic-version", HeaderParameterSpec::new(anthropic_version, "simple", false, None)),
            ],
            &[],
        );
        self.client.request_bytes(Method::POST, &path, Some(body), None, headers.as_ref(), Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_v1_message_stream(&self, body: &AnthropicMessageCreateRequest, anthropic_version: &str) -> Result<BinaryResponseStream, SdkworkError> {
        let path = "/anthropic/v1/messages".to_string();
        let headers = build_request_headers(
            &[
                ("anthropic-version", HeaderParameterSpec::new(anthropic_version, "simple", false, None)),
            ],
            &[],
        );
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, headers.as_ref(), Some("application/json"), false, false).await
    }

    /// Anthropic count message tokens
    pub async fn create_v1_messages_count_token(&self, body: &AnthropicCountMessageTokensRequest, anthropic_version: &str) -> Result<Vec<u8>, SdkworkError> {
        let path = "/anthropic/v1/messages/count_tokens".to_string();
        let headers = build_request_headers(
            &[
                ("anthropic-version", HeaderParameterSpec::new(anthropic_version, "simple", false, None)),
            ],
            &[],
        );
        self.client.request_bytes(Method::POST, &path, Some(body), None, headers.as_ref(), Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_v1_messages_count_token_stream(&self, body: &AnthropicCountMessageTokensRequest, anthropic_version: &str) -> Result<BinaryResponseStream, SdkworkError> {
        let path = "/anthropic/v1/messages/count_tokens".to_string();
        let headers = build_request_headers(
            &[
                ("anthropic-version", HeaderParameterSpec::new(anthropic_version, "simple", false, None)),
            ],
            &[],
        );
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, headers.as_ref(), Some("application/json"), false, false).await
    }

}


struct HeaderParameterSpec {
    value: serde_json::Value,
    explode: bool,
    content_type: Option<&'static str>,
}

impl HeaderParameterSpec {
    fn new<T: serde::Serialize>(
        value: T,
        _style: &'static str,
        explode: bool,
        content_type: Option<&'static str>,
    ) -> Self {
        Self {
            value: serde_json::to_value(value).unwrap_or(serde_json::Value::Null),
            explode,
            content_type,
        }
    }
}

fn build_request_headers(headers: &[(&str, HeaderParameterSpec)], cookies: &[(&str, HeaderParameterSpec)]) -> Option<RequestHeaders> {
    let mut request_headers = RequestHeaders::new();
    for (name, parameter) in headers {
        if let Some(value) = serialize_header_parameter(parameter) {
            request_headers.insert((*name).to_string(), value);
        }
    }

    let cookie_header = build_cookie_header(cookies);
    if !cookie_header.is_empty() {
        request_headers
            .entry("Cookie".to_string())
            .and_modify(|existing| {
                existing.push_str("; ");
                existing.push_str(&cookie_header);
            })
            .or_insert(cookie_header);
    }

    if request_headers.is_empty() {
        None
    } else {
        Some(request_headers)
    }
}

fn build_cookie_header(cookies: &[(&str, HeaderParameterSpec)]) -> String {
    cookies
        .iter()
        .filter_map(|(name, value)| {
            serialize_header_parameter(value)
                .map(|value| format!("{}={}", percent_encode(name), percent_encode(&value)))
        })
        .collect::<Vec<_>>()
        .join("; ")
}

fn serialize_header_parameter(parameter: &HeaderParameterSpec) -> Option<String> {
    if parameter.value.is_null() {
        return None;
    }
    if parameter.content_type.is_some() {
        return Some(parameter.value.to_string());
    }
    match &parameter.value {
        serde_json::Value::Null => None,
        serde_json::Value::String(value) => Some(value.clone()),
        serde_json::Value::Number(value) => Some(value.to_string()),
        serde_json::Value::Bool(value) => Some(value.to_string()),
        serde_json::Value::Array(values) => {
            let serialized = values
                .iter()
                .filter_map(serialize_json_value)
                .collect::<Vec<_>>();
            if serialized.is_empty() {
                None
            } else {
                Some(serialized.join(","))
            }
        }
        serde_json::Value::Object(values) => {
            let serialized = values
                .iter()
                .filter_map(|(key, value)| {
                    serialize_json_value(value).map(|serialized| {
                        if parameter.explode {
                            format!("{}={}", key, serialized)
                        } else {
                            format!("{},{}", key, serialized)
                        }
                    })
                })
                .collect::<Vec<_>>();
            if serialized.is_empty() {
                None
            } else {
                Some(serialized.join(","))
            }
        }
    }
}

fn serialize_json_value(value: &serde_json::Value) -> Option<String> {
    match value {
        serde_json::Value::Null => None,
        serde_json::Value::String(value) => Some(value.clone()),
        serde_json::Value::Number(value) => Some(value.to_string()),
        serde_json::Value::Bool(value) => Some(value.to_string()),
        other => Some(other.to_string()),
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
