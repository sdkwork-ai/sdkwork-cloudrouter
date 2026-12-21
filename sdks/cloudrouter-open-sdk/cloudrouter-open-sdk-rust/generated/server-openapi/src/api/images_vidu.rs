use std::sync::Arc;

use reqwest::Method;

use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{ViduReferenceToImageRequest};

#[derive(Clone)]
pub struct ImagesViduApi {
    client: Arc<SdkworkHttpClient>,
}

impl ImagesViduApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// Vidu reference to image
    pub async fn create_ent_v2_reference2image(&self, body: &ViduReferenceToImageRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = "/vidu/ent/v2/reference2image".to_string();
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_ent_v2_reference2image_stream(&self, body: &ViduReferenceToImageRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = "/vidu/ent/v2/reference2image".to_string();
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
