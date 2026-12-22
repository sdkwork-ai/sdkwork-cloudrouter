use std::sync::Arc;

use crate::api::paths::ai_path;
use crate::http::{SdkworkError, SdkworkHttpClient};
use crate::models::{MinimaxVideoGenerationRequest, MinimaxVideoGenerationTask};

#[derive(Clone)]
pub struct VideoGenerationApi {
    client: Arc<SdkworkHttpClient>,
}

impl VideoGenerationApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// MiniMax video generation
    pub async fn create_video_generation(&self, body: &MinimaxVideoGenerationRequest) -> Result<MinimaxVideoGenerationTask, SdkworkError> {
        let path = ai_path(&"/video_generation".to_string());
        self.client.post(&path, Some(body), None, None, Some("application/json")).await
    }

}
