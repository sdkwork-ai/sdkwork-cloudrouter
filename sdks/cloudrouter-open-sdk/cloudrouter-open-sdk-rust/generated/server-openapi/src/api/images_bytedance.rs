use std::sync::Arc;

use reqwest::Method;

use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{BytedanceImageGenerationRequest};

#[derive(Clone)]
pub struct ImagesBytedanceApi {
    client: Arc<SdkworkHttpClient>,
}

impl ImagesBytedanceApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// ByteDance Seedream image generation
    pub async fn create_api_v3_images_generation(&self, body: &BytedanceImageGenerationRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = "/bytedance/api/v3/images/generations".to_string();
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_api_v3_images_generation_stream(&self, body: &BytedanceImageGenerationRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = "/bytedance/api/v3/images/generations".to_string();
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
