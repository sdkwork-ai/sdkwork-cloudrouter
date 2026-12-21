use std::sync::Arc;

use reqwest::Method;

use crate::api::paths::ai_path;
use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{OpenAiCompletionCreateRequest};

#[derive(Clone)]
pub struct CompletionApi {
    client: Arc<SdkworkHttpClient>,
}

impl CompletionApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Create completion
    pub async fn create(&self, body: &OpenAiCompletionCreateRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&"/completions".to_string());
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_stream(&self, body: &OpenAiCompletionCreateRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&"/completions".to_string());
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
