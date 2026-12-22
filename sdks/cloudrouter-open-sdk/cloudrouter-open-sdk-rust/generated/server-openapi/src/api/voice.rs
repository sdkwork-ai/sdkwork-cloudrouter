use std::sync::Arc;

use crate::api::paths::ai_path;
use crate::http::{SdkworkError, SdkworkHttpClient};
use crate::models::{ElevenLabsVoiceAddRequest, ElevenLabsVoiceAddResponse};

#[derive(Clone)]
pub struct VoiceApi {
    client: Arc<SdkworkHttpClient>,
}

impl VoiceApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Create an instant voice clone
    pub async fn create_add(&self, body: &ElevenLabsVoiceAddRequest) -> Result<ElevenLabsVoiceAddResponse, SdkworkError> {
        let path = ai_path(&"/voices/add".to_string());
        self.client.post(&path, Some(body), None, None, Some("multipart/form-data")).await
    }

}
