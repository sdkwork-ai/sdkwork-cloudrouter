use std::sync::Arc;

use reqwest::Method;

use crate::api::paths::ai_path;
use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{OpenAiModerationCreateRequest};

#[derive(Clone)]
pub struct ModerationsApi {
    client: Arc<SdkworkHttpClient>,
}

impl ModerationsApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Create moderation
    pub async fn create(&self, body: &OpenAiModerationCreateRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&"/moderations".to_string());
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_stream(&self, body: &OpenAiModerationCreateRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&"/moderations".to_string());
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
