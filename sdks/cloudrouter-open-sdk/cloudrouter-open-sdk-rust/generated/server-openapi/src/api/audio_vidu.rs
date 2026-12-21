use std::sync::Arc;

use reqwest::Method;

use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{ViduTextToAudioRequest, ViduTimingToAudioRequest};

#[derive(Clone)]
pub struct AudioViduApi {
    client: Arc<SdkworkHttpClient>,
}

impl AudioViduApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Vidu text to audio
    pub async fn create_ent_v2_text2audio(&self, body: &ViduTextToAudioRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = "/vidu/ent/v2/text2audio".to_string();
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_ent_v2_text2audio_stream(&self, body: &ViduTextToAudioRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = "/vidu/ent/v2/text2audio".to_string();
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Vidu timing to audio
    pub async fn create_ent_v2_timing2audio(&self, body: &ViduTimingToAudioRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = "/vidu/ent/v2/timing2audio".to_string();
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_ent_v2_timing2audio_stream(&self, body: &ViduTimingToAudioRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = "/vidu/ent/v2/timing2audio".to_string();
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
