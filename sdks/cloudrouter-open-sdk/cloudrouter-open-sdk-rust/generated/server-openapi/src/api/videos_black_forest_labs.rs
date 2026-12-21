use std::sync::Arc;

use reqwest::Method;

use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{BlackForestLabsVideoGenerationRequest};

#[derive(Clone)]
pub struct VideosBlackForestLabsApi {
    client: Arc<SdkworkHttpClient>,
}

impl VideosBlackForestLabsApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Black Forest Labs FLUX 3 video generation
    pub async fn create_flux_3_video(&self, body: &BlackForestLabsVideoGenerationRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = "/black_forest_labs/v1/flux-3-video".to_string();
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_flux_3_video_stream(&self, body: &BlackForestLabsVideoGenerationRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = "/black_forest_labs/v1/flux-3-video".to_string();
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
