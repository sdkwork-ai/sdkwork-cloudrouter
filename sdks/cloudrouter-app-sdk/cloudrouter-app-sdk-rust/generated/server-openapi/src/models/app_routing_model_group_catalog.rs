use serde::{Deserialize, Serialize};

use crate::models::{AppRoutingModelGroupCatalogModality};

/// App routing model group catalog schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingModelGroupCatalog {
    /// Modalities field on app routing model group catalog.
    pub modalities: Vec<AppRoutingModelGroupCatalogModality>,
}
