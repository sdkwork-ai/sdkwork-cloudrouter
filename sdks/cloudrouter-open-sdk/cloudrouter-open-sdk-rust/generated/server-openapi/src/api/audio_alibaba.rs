use std::sync::Arc;

use reqwest::Method;

use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{AlibabaSpeechRequest};

#[derive(Clone)]
pub struct AudioAlibabaApi {
    client: Arc<SdkworkHttpClient>,
}

impl AudioAlibabaApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Alibaba Qwen TTS speech synthesis
    pub async fn create_api_v1_services_audio_tts_speech_synthesizer(&self, body: &AlibabaSpeechRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = "/alibaba/api/v1/services/audio/tts/SpeechSynthesizer".to_string();
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_api_v1_services_audio_tts_speech_synthesizer_stream(&self, body: &AlibabaSpeechRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = "/alibaba/api/v1/services/audio/tts/SpeechSynthesizer".to_string();
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
