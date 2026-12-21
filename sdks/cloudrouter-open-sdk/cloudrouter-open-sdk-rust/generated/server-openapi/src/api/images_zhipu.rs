use std::sync::Arc;

use reqwest::Method;

use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{ZhipuImageGenerationRequest};

#[derive(Clone)]
pub struct ImagesZhipuApi {
    client: Arc<SdkworkHttpClient>,
}

impl ImagesZhipuApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Zhipu CogView image generation
    pub async fn create_api_paas_v4_images_generation(&self, body: &ZhipuImageGenerationRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = "/zhipu/api/paas/v4/images/generations".to_string();
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_api_paas_v4_images_generation_stream(&self, body: &ZhipuImageGenerationRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = "/zhipu/api/paas/v4/images/generations".to_string();
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
