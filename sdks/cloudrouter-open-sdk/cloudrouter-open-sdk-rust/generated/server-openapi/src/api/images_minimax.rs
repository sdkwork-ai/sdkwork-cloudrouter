use std::sync::Arc;

use reqwest::Method;

use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{MinimaxImageGenerationRequest};

#[derive(Clone)]
pub struct ImagesMinimaxApi {
    client: Arc<SdkworkHttpClient>,
}

impl ImagesMinimaxApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// MiniMax image generation
    pub async fn create_v1_image_generation(&self, body: &MinimaxImageGenerationRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = "/minimax/v1/image_generation".to_string();
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_v1_image_generation_stream(&self, body: &MinimaxImageGenerationRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = "/minimax/v1/image_generation".to_string();
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
