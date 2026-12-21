use std::sync::Arc;

use reqwest::Method;

use crate::api::paths::ai_path;
use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{OpenAiDeepSeekWebFetchRequest, OpenAiDeepSeekWebSearchRequest};

#[derive(Clone)]
pub struct ToolApi {
    client: Arc<SdkworkHttpClient>,
}

impl ToolApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Fetch a web page
    pub async fn create_fetch(&self, body: &OpenAiDeepSeekWebFetchRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&"/tools/fetch".to_string());
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_fetch_stream(&self, body: &OpenAiDeepSeekWebFetchRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&"/tools/fetch".to_string());
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Search the web
    pub async fn search(&self, body: &OpenAiDeepSeekWebSearchRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = ai_path(&"/tools/search".to_string());
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn search_stream(&self, body: &OpenAiDeepSeekWebSearchRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = ai_path(&"/tools/search".to_string());
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
