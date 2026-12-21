use std::sync::Arc;

use reqwest::Method;

use crate::api::paths::ai_path;
use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{OpenAiEmbeddingsRequest};

#[derive(Clone)]
pub struct EmbeddingsApi {
    client: Arc<SdkworkHttpClient>,
}

impl EmbeddingsApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Create embeddings
    pub async fn create(&self, body: &OpenAiEmbeddingsRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&"/embeddings".to_string());
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_stream(&self, body: &OpenAiEmbeddingsRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&"/embeddings".to_string());
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
