use serde::{Deserialize, Serialize};

use crate::models::{AppRoutingModelGroupOption};

/// App routing model group catalog model schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingModelGroupCatalogModel {
    /// Catalog key field on app routing model group catalog model.
    #[serde(rename = "catalogKey")]
    pub catalog_key: String,

    /// Default group codes field on app routing model group catalog model.
    #[serde(rename = "defaultGroupCodes")]
    pub default_group_codes: Vec<String>,

    /// Default source field on app routing model group catalog model.
    #[serde(rename = "defaultSource")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub default_source: Option<String>,

    /// Display name field on app routing model group catalog model.
    #[serde(rename = "displayName")]
    pub display_name: String,

    /// Groups field on app routing model group catalog model.
    pub groups: Vec<AppRoutingModelGroupOption>,

    /// Modalities field on app routing model group catalog model.
    pub modalities: Vec<String>,

    /// Model field on app routing model group catalog model.
    pub model: String,

    /// Vendor code field on app routing model group catalog model.
    #[serde(rename = "vendorCode")]
    pub vendor_code: String,
}
