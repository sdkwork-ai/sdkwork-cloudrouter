use std::sync::Arc;

use reqwest::Method;

use crate::api::paths::ai_path;
use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{OpenAiImageEditRequest, OpenAiImageGenerationRequest, OpenAiImageVariationRequest};

#[derive(Clone)]
pub struct ImagesApi {
    client: Arc<SdkworkHttpClient>,
}

impl ImagesApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Create image edit
    pub async fn create_edit(&self, body: &OpenAiImageEditRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&"/images/edits".to_string());
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_edit_stream(&self, body: &OpenAiImageEditRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&"/images/edits".to_string());
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Create image
    pub async fn create_generation(&self, body: &OpenAiImageGenerationRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&"/images/generations".to_string());
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_generation_stream(&self, body: &OpenAiImageGenerationRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&"/images/generations".to_string());
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Create image variation
    pub async fn create_variation(&self, body: &OpenAiImageVariationRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&"/images/variations".to_string());
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_variation_stream(&self, body: &OpenAiImageVariationRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&"/images/variations".to_string());
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
