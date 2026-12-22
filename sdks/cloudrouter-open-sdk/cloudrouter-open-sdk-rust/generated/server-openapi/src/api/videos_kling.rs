use std::sync::Arc;

use crate::http::{SdkworkError, SdkworkHttpClient};
use crate::models::{KlingMotionControlRequest, KlingVideoGenerationTask};

#[derive(Clone)]
pub struct VideosKlingApi {
    client: Arc<SdkworkHttpClient>,
}

impl VideosKlingApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Kling create motion control video
    pub async fn create_kling_2(&self, body: &KlingMotionControlRequest) -> Result<KlingVideoGenerationTask, SdkworkError> {
        let path = "/motion-control/kling-2.6".to_string();
        self.client.post(&path, Some(body), None, None, Some("application/json")).await
    }

}
