use std::sync::Arc;

use reqwest::Method;

use crate::api::paths::ai_path;
use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{OpenAiRealtimeCallActionRequest, OpenAiRealtimeCallCreateRequest, OpenAiRealtimeCallReferRequest, OpenAiRealtimeCallRejectRequest, OpenAiRealtimeClientSecretCreateRequest, OpenAiRealtimeSessionCreateRequest, OpenAiRealtimeTranscriptionSessionCreateRequest, OpenAiRealtimeTranslationSessionCreateRequest};

#[derive(Clone)]
pub struct RealtimeApi {
    client: Arc<SdkworkHttpClient>,
}

impl RealtimeApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Create realtime call
    pub async fn create_call(&self, body: &OpenAiRealtimeCallCreateRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&"/realtime/calls".to_string());
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_call_stream(&self, body: &OpenAiRealtimeCallCreateRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&"/realtime/calls".to_string());
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Accept realtime call
    pub async fn create_calls_accept(&self, call_id: &str, body: &OpenAiRealtimeCallActionRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&format!("/realtime/calls/{}/accept", serialize_path_parameter(call_id, PathParameterSpec::new("call_id", "simple", false))));
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_calls_accept_stream(&self, call_id: &str, body: &OpenAiRealtimeCallActionRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&format!("/realtime/calls/{}/accept", serialize_path_parameter(call_id, PathParameterSpec::new("call_id", "simple", false))));
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Hang up realtime call
    pub async fn create_calls_hangup(&self, call_id: &str) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&format!("/realtime/calls/{}/hangup", serialize_path_parameter(call_id, PathParameterSpec::new("call_id", "simple", false))));
        self.client.request_bytes(Method::POST, &path, Option::<&serde_json::Value>::None, None, None, None, false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_calls_hangup_stream(&self, call_id: &str) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&format!("/realtime/calls/{}/hangup", serialize_path_parameter(call_id, PathParameterSpec::new("call_id", "simple", false))));
        self.client.request_bytes_stream(Method::POST, &path, Option::<&serde_json::Value>::None, None, None, None, false, false).await
    }

    /// Refer realtime call
    pub async fn create_calls_refer(&self, call_id: &str, body: &OpenAiRealtimeCallReferRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&format!("/realtime/calls/{}/refer", serialize_path_parameter(call_id, PathParameterSpec::new("call_id", "simple", false))));
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_calls_refer_stream(&self, call_id: &str, body: &OpenAiRealtimeCallReferRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&format!("/realtime/calls/{}/refer", serialize_path_parameter(call_id, PathParameterSpec::new("call_id", "simple", false))));
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Reject realtime call
    pub async fn create_calls_reject(&self, call_id: &str, body: &OpenAiRealtimeCallRejectRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&format!("/realtime/calls/{}/reject", serialize_path_parameter(call_id, PathParameterSpec::new("call_id", "simple", false))));
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_calls_reject_stream(&self, call_id: &str, body: &OpenAiRealtimeCallRejectRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&format!("/realtime/calls/{}/reject", serialize_path_parameter(call_id, PathParameterSpec::new("call_id", "simple", false))));
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Create realtime client secret
    pub async fn create_client_secret(&self, body: &OpenAiRealtimeClientSecretCreateRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&"/realtime/client_secrets".to_string());
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_client_secret_stream(&self, body: &OpenAiRealtimeClientSecretCreateRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&"/realtime/client_secrets".to_string());
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Create realtime session
    pub async fn create_session(&self, body: &OpenAiRealtimeSessionCreateRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&"/realtime/sessions".to_string());
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_session_stream(&self, body: &OpenAiRealtimeSessionCreateRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&"/realtime/sessions".to_string());
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Create realtime transcription session
    pub async fn create_transcription_session(&self, body: &OpenAiRealtimeTranscriptionSessionCreateRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&"/realtime/transcription_sessions".to_string());
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_transcription_session_stream(&self, body: &OpenAiRealtimeTranscriptionSessionCreateRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&"/realtime/transcription_sessions".to_string());
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Create realtime translation session
    pub async fn create_translation(&self, body: &OpenAiRealtimeTranslationSessionCreateRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&"/realtime/translations".to_string());
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_translation_stream(&self, body: &OpenAiRealtimeTranslationSessionCreateRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&"/realtime/translations".to_string());
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}

struct PathParameterSpec<'a> {
    name: &'a str,
    style: &'a str,
    explode: bool,
}

impl<'a> PathParameterSpec<'a> {
    fn new(name: &'a str, style: &'a str, explode: bool) -> Self {
        Self { name, style, explode }
    }
}

fn serialize_path_parameter<T: serde::Serialize>(value: T, spec: PathParameterSpec<'_>) -> String {
    let value = serde_json::to_value(value).unwrap_or(serde_json::Value::Null);
    if value.is_null() {
        return String::new();
    }
    let style = if spec.style.is_empty() { "simple" } else { spec.style };
    match value {
        serde_json::Value::Array(values) => serialize_path_array(spec.name, &values, style, spec.explode),
        serde_json::Value::Object(values) => serialize_path_object(spec.name, &values, style, spec.explode),
        value => format!("{}{}", path_primitive_prefix(spec.name, style), percent_encode(&primitive_to_string(&value))),
    }
}

fn serialize_path_array(name: &str, values: &[serde_json::Value], style: &str, explode: bool) -> String {
    let serialized = values
        .iter()
        .filter(|value| !value.is_null())
        .map(|value| percent_encode(&primitive_to_string(value)))
        .collect::<Vec<_>>();
    if serialized.is_empty() {
        return path_prefix(name, style);
    }
    if style == "matrix" {
        if explode {
            return serialized.iter().map(|item| format!(";{}={}", name, item)).collect::<Vec<_>>().join("");
        }
        return format!(";{}={}", name, serialized.join(","));
    }
    let separator = if explode { "." } else { "," };
    format!("{}{}", path_prefix(name, style), serialized.join(separator))
}

fn serialize_path_object(
    name: &str,
    values: &serde_json::Map<String, serde_json::Value>,
    style: &str,
    explode: bool,
) -> String {
    let mut entries = Vec::new();
    let mut exploded = Vec::new();
    for (key, value) in values {
        if value.is_null() {
            continue;
        }
        let escaped_key = percent_encode(key);
        let escaped_value = percent_encode(&primitive_to_string(value));
        if explode {
            if style == "matrix" {
                exploded.push(format!(";{}={}", escaped_key, escaped_value));
            } else {
                exploded.push(format!("{}={}", escaped_key, escaped_value));
            }
        } else {
            entries.push(escaped_key);
            entries.push(escaped_value);
        }
    }
    if style == "matrix" {
        if explode {
            return exploded.join("");
        }
        return format!(";{}={}", name, entries.join(","));
    }
    if explode {
        let separator = if style == "label" { "." } else { "," };
        return format!("{}{}", path_prefix(name, style), exploded.join(separator));
    }
    format!("{}{}", path_prefix(name, style), entries.join(","))
}

fn path_prefix(name: &str, style: &str) -> String {
    match style {
        "label" => ".".to_string(),
        "matrix" => format!(";{}", name),
        _ => String::new(),
    }
}

fn path_primitive_prefix(name: &str, style: &str) -> String {
    if style == "matrix" {
        format!(";{}=", name)
    } else {
        path_prefix(name, style)
    }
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
