use serde::{Deserialize, Serialize};

/// Create runtime event request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct CreateRuntimeEventRequest {
    /// Event source field on create runtime event request.
    #[serde(rename = "eventSource")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub event_source: Option<String>,

    /// Event type field on create runtime event request.
    #[serde(rename = "eventType")]
    pub event_type: String,

    /// Metadata field on create runtime event request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub metadata: Option<std::collections::HashMap<String, String>>,

    /// Payload json field on create runtime event request.
    #[serde(rename = "payloadJson")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub payload_json: Option<std::collections::HashMap<String, String>>,

    /// Text delta field on create runtime event request.
    #[serde(rename = "textDelta")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub text_delta: Option<String>,
}
