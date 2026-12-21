use std::sync::Arc;

use reqwest::Method;

use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{MinimaxTextToSpeechRequest};

#[derive(Clone)]
pub struct AudioMinimaxApi {
    client: Arc<SdkworkHttpClient>,
}

impl AudioMinimaxApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// MiniMax speech synthesis
    pub async fn create_v1_t2a_v(&self, body: &MinimaxTextToSpeechRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = "/minimax/v1/t2a_v2".to_string();
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_v1_t2a_v_stream(&self, body: &MinimaxTextToSpeechRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = "/minimax/v1/t2a_v2".to_string();
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
