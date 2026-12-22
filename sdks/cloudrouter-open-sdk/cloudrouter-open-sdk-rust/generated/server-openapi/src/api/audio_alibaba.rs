use std::sync::Arc;

use crate::http::{SdkworkError, SdkworkHttpClient};
use crate::models::{AlibabaSpeechRequest, AlibabaSpeechResponse};

#[derive(Clone)]
pub struct AudioAlibabaApi {
    client: Arc<SdkworkHttpClient>,
}

impl AudioAlibabaApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Alibaba Qwen TTS speech synthesis
    pub async fn create_generation(&self, body: &AlibabaSpeechRequest) -> Result<AlibabaSpeechResponse, SdkworkError> {
        let path = "/api/v1/services/aigc/multimodal-generation/generation".to_string();
        self.client.post(&path, Some(body), None, None, Some("application/json")).await
    }

}
