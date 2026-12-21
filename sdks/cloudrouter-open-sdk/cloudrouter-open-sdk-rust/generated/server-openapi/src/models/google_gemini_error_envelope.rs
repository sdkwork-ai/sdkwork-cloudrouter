use serde::{Deserialize, Serialize};

/// Error envelope returned by the Google Gemini API.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct GoogleGeminiErrorEnvelope {
    /// Google Gemini error details.
    pub error: std::collections::HashMap<String, String>,
}
