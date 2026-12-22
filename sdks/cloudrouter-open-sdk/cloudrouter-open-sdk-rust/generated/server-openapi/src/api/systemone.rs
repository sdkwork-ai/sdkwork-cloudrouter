use std::sync::Arc;

use crate::api::paths::ai_path;
use crate::http::{SdkworkError, SdkworkHttpClient};
use crate::models::{TypeSafeSystemOneRequest, TypeSafeSystemOneResponse};

#[derive(Clone)]
pub struct SystemoneApi {
    client: Arc<SdkworkHttpClient>,
}

impl SystemoneApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// TypeSafe AI System One decision
    pub async fn create(&self, body: &TypeSafeSystemOneRequest) -> Result<TypeSafeSystemOneResponse, SdkworkError> {
        let path = ai_path(&"/systemone".to_string());
        self.client.post(&path, Some(body), None, None, Some("application/json")).await
    }

}
