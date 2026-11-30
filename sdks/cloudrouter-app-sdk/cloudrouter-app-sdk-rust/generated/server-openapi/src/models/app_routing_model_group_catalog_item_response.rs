use serde::{Deserialize, Serialize};

use crate::models::{AppRoutingModelGroupCatalog};

/// App routing model group catalog item response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingModelGroupCatalogItemResponse {
    /// Item field on app routing model group catalog item response.
    pub item: AppRoutingModelGroupCatalog,
}
