use serde::{Deserialize, Serialize};

/// Error envelope returned by the Anthropic Messages API.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AnthropicErrorEnvelope {
    /// Anthropic Messages error details.
    pub error: std::collections::HashMap<String, String>,

    /// Gateway request identifier.
    pub request_id: String,

    /// Anthropic error event type.
    pub r#type: String,
}
