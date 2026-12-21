use serde::{Deserialize, Serialize};

/// ElevenLabs instant voice cloning request (`POST /v1/voices/add`); the vendor accepts a multipart/form-data body.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ElevenLabsVoiceAddRequest {
    /// Optional description stored with the cloned voice.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Audio samples used to clone the voice; clean speech without music or second speakers.
    pub files: Vec<Vec<u8>>,

    /// Optional vendor labels attached to the cloned voice.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub labels: Option<std::collections::HashMap<String, String>>,

    /// Display name stored with the cloned voice.
    pub name: String,

    /// Ask the vendor to denoise the samples before cloning.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub remove_background_noise: Option<bool>,
}
