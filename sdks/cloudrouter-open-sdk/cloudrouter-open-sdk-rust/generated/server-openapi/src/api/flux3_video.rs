use std::sync::Arc;

use crate::api::paths::ai_path;
use crate::http::{SdkworkError, SdkworkHttpClient};
use crate::models::{BlackForestLabsVideoGenerationRequest, BlackForestLabsVideoGenerationTask};

#[derive(Clone)]
pub struct Flux3VideoApi {
    client: Arc<SdkworkHttpClient>,
}

impl Flux3VideoApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Black Forest Labs FLUX 3 video generation
    pub async fn create_flux_3_video(&self, body: &BlackForestLabsVideoGenerationRequest) -> Result<BlackForestLabsVideoGenerationTask, SdkworkError> {
        let path = ai_path(&"/flux-3-video".to_string());
        self.client.post(&path, Some(body), None, None, Some("application/json")).await
    }

}
