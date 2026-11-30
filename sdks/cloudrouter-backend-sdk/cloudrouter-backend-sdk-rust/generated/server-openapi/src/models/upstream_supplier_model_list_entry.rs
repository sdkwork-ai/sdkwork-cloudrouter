use serde::{Deserialize, Serialize};

/// Upstream supplier model list entry schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierModelListEntry {
    /// Models field on upstream supplier model list entry.
    pub models: Vec<String>,

    /// Vendor code field on upstream supplier model list entry.
    #[serde(rename = "vendorCode")]
    pub vendor_code: String,
}
