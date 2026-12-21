use std::sync::Arc;

use reqwest::Method;

use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{MiniMaxMusicGenerationRequest};

#[derive(Clone)]
pub struct MusicMinimaxApi {
    client: Arc<SdkworkHttpClient>,
}

impl MusicMinimaxApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Minimax create music generation
    pub async fn create_v1_music_generation(&self, body: &MiniMaxMusicGenerationRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = "/minimax/v1/music_generation".to_string();
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_v1_music_generation_stream(&self, body: &MiniMaxMusicGenerationRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = "/minimax/v1/music_generation".to_string();
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
