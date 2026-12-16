use serde::{Deserialize, Serialize};

/// App routing supported model entry schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingSupportedModelEntry {
    /// Model spellings this vendor entry serves (catalog key and/or bare model id). Empty means every model of the vendor is served.
    pub models: Vec<String>,

    /// Vendor code field on app routing supported model entry.
    #[serde(rename = "vendorCode")]
    pub vendor_code: String,
}
