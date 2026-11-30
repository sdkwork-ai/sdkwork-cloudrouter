use serde::{Deserialize, Serialize};

use crate::models::{AppRoutingModelGroupCatalogVendor};

/// App routing model group catalog modality schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingModelGroupCatalogModality {
    /// Modality field on app routing model group catalog modality.
    pub modality: String,

    /// Vendors field on app routing model group catalog modality.
    pub vendors: Vec<AppRoutingModelGroupCatalogVendor>,
}
