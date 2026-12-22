use std::sync::Arc;

use crate::api::paths::ai_path;
use crate::http::{SdkworkError, SdkworkHttpClient};
use crate::models::{MiniMaxMusicGenerationRequest, MiniMaxMusicGenerationResponse};

#[derive(Clone)]
pub struct MusicGenerationApi {
    client: Arc<SdkworkHttpClient>,
}

impl MusicGenerationApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Minimax create music generation
    pub async fn create_music_generation(&self, body: &MiniMaxMusicGenerationRequest) -> Result<MiniMaxMusicGenerationResponse, SdkworkError> {
        let path = ai_path(&"/music_generation".to_string());
        self.client.post(&path, Some(body), None, None, Some("application/json")).await
    }

}
