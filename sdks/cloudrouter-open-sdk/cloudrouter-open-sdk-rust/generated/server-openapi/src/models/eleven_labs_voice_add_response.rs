use serde::{Deserialize, Serialize};

/// ElevenLabs instant voice cloning response.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ElevenLabsVoiceAddResponse {
    /// Whether the vendor still requires verification before the voice can be used.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub requires_verification: Option<bool>,

    /// Identifier of the cloned voice; use it as the `voice_id` path parameter on text-to-speech.
    pub voice_id: String,
}
