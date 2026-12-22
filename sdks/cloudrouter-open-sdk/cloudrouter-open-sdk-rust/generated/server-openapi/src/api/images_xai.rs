use std::sync::Arc;

use crate::http::{SdkworkError, SdkworkHttpClient};
use crate::models::{XaiImageEditRequest, XaiImageGenerationRequest, XaiImageGenerationResponse};

#[derive(Clone)]
pub struct ImagesXaiApi {
    client: Arc<SdkworkHttpClient>,
}

impl ImagesXaiApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// xAI Grok Imagine image edit
    pub async fn create_v1_images_edit(&self, body: &XaiImageEditRequest) -> Result<XaiImageGenerationResponse, SdkworkError> {
        let path = "/xai/v1/images/edits".to_string();
        self.client.post(&path, Some(body), None, None, Some("application/json")).await
    }

    /// xAI Grok Imagine image generation
    pub async fn create_v1_images_generation(&self, body: &XaiImageGenerationRequest) -> Result<XaiImageGenerationResponse, SdkworkError> {
        let path = "/xai/v1/images/generations".to_string();
        self.client.post(&path, Some(body), None, None, Some("application/json")).await
    }

}
