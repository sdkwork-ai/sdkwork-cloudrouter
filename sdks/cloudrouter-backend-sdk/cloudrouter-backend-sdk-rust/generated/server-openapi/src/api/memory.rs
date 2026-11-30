use std::sync::Arc;

use crate::api::paths::backend_path;
use crate::http::{SdkworkError, SdkworkHttpClient};
use crate::models::{NoData};

#[derive(Clone)]
pub struct MemoryApi {
    client: Arc<SdkworkHttpClient>,
}

impl MemoryApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// List memory records
    pub async fn memories_list(&self) -> Result<NoData, SdkworkError> {
        let path = backend_path(&"/memory/memories".to_string());
        self.client.get(&path, None, None).await
    }

    /// List memory categories
    pub async fn spaces_list(&self) -> Result<NoData, SdkworkError> {
        let path = backend_path(&"/memory/spaces".to_string());
        self.client.get(&path, None, None).await
    }

}
