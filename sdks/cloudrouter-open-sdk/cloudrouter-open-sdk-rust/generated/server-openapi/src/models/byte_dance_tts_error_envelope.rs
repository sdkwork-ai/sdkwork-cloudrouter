use serde::{Deserialize, Serialize};

/// Error body defined by the ByteDance OpenSpeech TTS API.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ByteDanceTtsErrorEnvelope {
    /// ByteDance OpenSpeech business error code.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub code: Option<i64>,

    /// ByteDance OpenSpeech error message.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,

    /// ByteDance OpenSpeech request identifier.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reqid: Option<String>,
}
