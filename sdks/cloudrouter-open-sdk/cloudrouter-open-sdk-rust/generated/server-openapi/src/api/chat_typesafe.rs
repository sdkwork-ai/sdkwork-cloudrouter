use std::sync::Arc;

use reqwest::Method;

use crate::http::{SdkworkError, SdkworkHttpClient, BinaryResponseStream};
use crate::models::{TypeSafeSystemOneRequest};

#[derive(Clone)]
pub struct ChatTypesafeApi {
    client: Arc<SdkworkHttpClient>,
}

impl ChatTypesafeApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// TypeSafe AI System One decision
    pub async fn create_v1_systemone(&self, body: &TypeSafeSystemOneRequest) -> Result<Vec<u8>, SdkworkError> {
        let path = "/typesafe/v1/systemone".to_string();
        self.client.request_bytes(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

    /// Streaming variant of the same operation: yields the binary body in
    /// bounded chunks without materializing the whole payload in memory.
    pub async fn create_v1_systemone_stream(&self, body: &TypeSafeSystemOneRequest) -> Result<BinaryResponseStream, SdkworkError> {
        let path = "/typesafe/v1/systemone".to_string();
        self.client.request_bytes_stream(Method::POST, &path, Some(body), None, None, Some("application/json"), false, false).await
    }

}
