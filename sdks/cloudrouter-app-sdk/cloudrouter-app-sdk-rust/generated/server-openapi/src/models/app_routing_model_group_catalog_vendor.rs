use serde::{Deserialize, Serialize};

use crate::models::{AppRoutingModelGroupCatalogModel};

/// App routing model group catalog vendor schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingModelGroupCatalogVendor {
    /// Models field on app routing model group catalog vendor.
    pub models: Vec<AppRoutingModelGroupCatalogModel>,

    /// Vendor code field on app routing model group catalog vendor.
    #[serde(rename = "vendorCode")]
    pub vendor_code: String,

    /// Vendor name field on app routing model group catalog vendor.
    #[serde(rename = "vendorName")]
    pub vendor_name: String,
}
