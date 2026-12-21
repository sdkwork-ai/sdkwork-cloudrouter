use std::sync::Arc;

use reqwest::Method;

use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{VolcengineImageGenerationRequest};

#[derive(Clone)]
pub struct ImagesVolcengineApi {
    client: Arc<SdkworkHttpClient>,
}

impl ImagesVolcengineApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Volcengine Ark image generation
    pub async fn create_api_v3_images_generation(&self, body: &VolcengineImageGenerationRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = "/volcengine/api/v3/images/generations".to_string();
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_api_v3_images_generation_stream(&self, body: &VolcengineImageGenerationRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = "/volcengine/api/v3/images/generations".to_string();
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
