use std::sync::Arc;

use crate::http::{SdkworkError, SdkworkHttpClient};
use crate::models::{KlingImageGenerationRequest, KlingImageGenerationTask};

#[derive(Clone)]
pub struct ImagesKlingApi {
    client: Arc<SdkworkHttpClient>,
}

impl ImagesKlingApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Kling image generation
    pub async fn create_v1_images_generation(&self, body: &KlingImageGenerationRequest) -> Result<KlingImageGenerationTask, SdkworkError> {
        let path = "/kling/v1/images/generations".to_string();
        self.client.post(&path, Some(body), None, None, Some("application/json")).await
    }

}
