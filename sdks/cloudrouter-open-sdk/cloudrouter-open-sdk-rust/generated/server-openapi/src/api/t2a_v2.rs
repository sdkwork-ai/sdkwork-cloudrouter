use std::sync::Arc;

use crate::api::paths::ai_path;
use crate::http::{SdkworkError, SdkworkHttpClient};
use crate::models::{MinimaxTextToSpeechRequest, MinimaxTextToSpeechResponse};

#[derive(Clone)]
pub struct T2aV2Api {
    client: Arc<SdkworkHttpClient>,
}

impl T2aV2Api {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// MiniMax speech synthesis
    pub async fn create_t2a_v(&self, body: &MinimaxTextToSpeechRequest) -> Result<MinimaxTextToSpeechResponse, SdkworkError> {
        let path = ai_path(&"/t2a_v2".to_string());
        self.client.post(&path, Some(body), None, None, Some("application/json")).await
    }

}
